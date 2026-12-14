/**
 * Баланс удачи LUCK-BALANCE-V1 — точная копия серверной формулы (api-twitch/src/fairness/luck-balance.util.ts).
 * Только целые числа: браузер получает тот же вес до билета, что и сервер.
 */

export type LuckMode = 'off' | 'soft' | 'standard' | 'strict';

export interface LuckConfig {
  mode: Exclude<LuckMode, 'off'>;
  windowHours: number;
  penaltyPermille: number;
  bonusPermille: number;
  minPermille: number;
  maxPermille: number;
  ticketUnit: number;
}

export const LUCK_PRESETS: Record<Exclude<LuckMode, 'off'>, LuckConfig> = {
  soft: { mode: 'soft', windowHours: 168, penaltyPermille: 500, bonusPermille: 250, minPermille: 300, maxPermille: 1250, ticketUnit: 100 },
  standard: { mode: 'standard', windowHours: 336, penaltyPermille: 1000, bonusPermille: 500, minPermille: 150, maxPermille: 1500, ticketUnit: 100 },
  strict: { mode: 'strict', windowHours: 720, penaltyPermille: 2000, bonusPermille: 500, minPermille: 100, maxPermille: 1500, ticketUnit: 100 },
};

export const LUCK_MODE_LABEL: Record<LuckMode, string> = {
  off: 'Выкл',
  soft: 'Мягкий',
  standard: 'Стандарт',
  strict: 'Строгий',
};

/** Для форм стримера: что режим делает с недавними победителями — простыми словами */
export const LUCK_MODE_SIMPLE: Record<LuckMode, { label: string; hint: string }> = {
  off: { label: 'Как у всех', hint: 'Все с равными шансами, даже кто выиграл только что.' },
  soft: { label: 'Чуть меньше', hint: 'Кто выиграл на этой неделе — шансов немного меньше. Участвуют все.' },
  standard: {
    label: 'Вдвое меньше',
    hint: 'Кто выиграл недавно — примерно вдвое меньше шансов. Через 2 недели снова как у всех. Участвуют все.',
  },
  strict: { label: 'Втрое меньше', hint: 'Кто выиграл за последний месяц — примерно втрое меньше шансов. Участвуют все.' },
};

export const LUCK_MODE_HINT: Record<LuckMode, string> = {
  off: 'Чистый рандом: веса не меняются',
  soft: 'Память 7 дней, победа срезает шанс до ~×0.67',
  standard: 'Память 14 дней, свежая победа — ~×0.5 шанса',
  strict: 'Память 30 дней, свежая победа — ~×0.33 шанса',
};

export interface LuckEvent {
  g: string;
  t: number;
  c: number;
  w: 0 | 1;
}

const PPM = 1_000_000;

function idiv(a: number, b: number): number {
  return (a - (a % b)) / b;
}

export function decayPpm(ageHours: number, windowHours: number): number {
  if (ageHours >= windowHours) return 0;
  return idiv((windowHours - Math.max(0, ageHours)) * PPM, windowHours);
}

export interface LuckTerm {
  event: LuckEvent;
  ageHours: number;
  decayPpm: number;
  /** Вклад в счёт удачи L (в «победах», до округления суммы) */
  contribution: number;
}

export function computeLuck(
  asOf: number,
  events: readonly LuckEvent[],
  baseWeight: number,
  cfg: LuckConfig,
): { scoreMilli: number; factorPermille: number; weight: number; terms: LuckTerm[] } {
  let sum = 0;
  const terms: LuckTerm[] = [];
  for (const e of events) {
    const ageHours = idiv(Math.max(0, asOf - e.t), 3600);
    const d = decayPpm(ageHours, cfg.windowHours);
    if (d === 0) continue;
    const c = Math.min(PPM, Math.max(0, Math.floor(e.c)));
    const delta = (e.w === 1 ? PPM : 0) - c;
    sum += d * delta;
    terms.push({ event: e, ageHours, decayPpm: d, contribution: (d * delta) / 1e12 });
  }
  const scoreMilli = idiv(sum, 1_000_000_000);
  let factor =
    scoreMilli >= 0
      ? idiv(PPM, 1000 + idiv(cfg.penaltyPermille * scoreMilli, 1000))
      : 1000 + idiv(cfg.bonusPermille * -scoreMilli, 1000);
  factor = Math.min(cfg.maxPermille, Math.max(cfg.minPermille, factor));
  const base = Math.max(1, Math.floor(baseWeight) || 1);
  return { scoreMilli, factorPermille: factor, weight: Math.max(1, idiv(base * cfg.ticketUnit * factor, 1000)), terms };
}

/** Множитель для «одной победы N часов назад» — для кривой на странице */
export function factorAfterWin(hoursAgo: number, chance: number, cfg: LuckConfig): number {
  return computeLuck(hoursAgo * 3600, [{ g: 'x', t: 0, c: Math.round(chance * PPM), w: 1 }], 1, cfg)
    .factorPermille;
}

export const fmtFactor = (permille: number) => `×${(permille / 1000).toFixed(2)}`;

/* ---------- Симулятор ---------- */

/** Детерминированный генератор, чтобы оба режима видели одних и тех же зрителей */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SimResult {
  wins: number[];
  maxWins: number;
  /** Повторных побед одного зрителя в пределах суток */
  repeats24h: number;
  /** Доля всех побед у самого удачливого зрителя */
  topShare: number;
  spread: number;
}

/**
 * Прогоняет одинаковую историю дважды: чистый рандом и с балансом.
 * viewers — сколько зрителей, draws — розыгрышей (по 3 в день), активность зрителей разная.
 */
export function simulate(
  viewers: number,
  draws: number,
  cfg: LuckConfig | null,
  seed: number,
): SimResult {
  const rndPool = mulberry32(seed);
  const rndPick = mulberry32(seed ^ 0x9e3779b9);
  const activity = Array.from({ length: viewers }, () => 0.25 + rndPool() * 0.7);
  const history: LuckEvent[][] = Array.from({ length: viewers }, () => []);
  const wins = new Array<number>(viewers).fill(0);
  const lastWinAt = new Array<number>(viewers).fill(-Infinity);
  let repeats24h = 0;
  const stepSec = 8 * 3600;

  for (let d = 0; d < draws; d++) {
    const now = d * stepSec;
    const pool: number[] = [];
    for (let v = 0; v < viewers; v++) if (rndPool() < activity[v]) pool.push(v);
    if (pool.length === 0) continue;
    const weights = pool.map((v) => (cfg ? computeLuck(now, history[v], 1, cfg).weight : 100));
    const total = weights.reduce((s, w) => s + w, 0);
    let x = rndPick() * total;
    let winnerIdx = 0;
    for (; winnerIdx < pool.length - 1; winnerIdx++) {
      x -= weights[winnerIdx];
      if (x < 0) break;
    }
    const winner = pool[winnerIdx];
    pool.forEach((v, i) => {
      const c = Math.floor((weights[i] * PPM) / total);
      history[v].unshift({ g: String(d), t: now, c, w: v === winner ? 1 : 0 });
      if (history[v].length > 60) history[v].pop();
    });
    wins[winner] += 1;
    if (now - lastWinAt[winner] <= 24 * 3600) repeats24h += 1;
    lastWinAt[winner] = now;
  }

  const total = wins.reduce((s, w) => s + w, 0) || 1;
  const mean = total / viewers;
  const spread = Math.sqrt(wins.reduce((s, w) => s + (w - mean) ** 2, 0) / viewers);
  const maxWins = Math.max(...wins);
  return { wins, maxWins, repeats24h, topShare: maxWins / total, spread };
}
