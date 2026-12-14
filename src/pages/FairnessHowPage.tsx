import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fairnessApi, type FairnessCalibration, type ViewerLuck } from '../api/fairness.api';
import { MyTicketsCard } from '../components/fairness/MyTicketsCard';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import {
  LUCK_MODE_HINT,
  LUCK_MODE_LABEL,
  LUCK_PRESETS,
  computeLuck,
  simulate,
  type LuckEvent,
  type LuckMode,
} from '../utils/luckBalance';

/* Цвета графиков проверены валидатором (тёмный фон #1C1D21): различимы и при дальтонизме */
const C_FACT = '#4B7BFF';
const C_EXPECT = '#C48A26';

const DRAND_GENESIS = 1692803367;
const DRAND_PERIOD = 3;
const STD = LUCK_PRESETS.standard;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const drandRoundNow = () => Math.floor((Date.now() / 1000 - DRAND_GENESIS) / DRAND_PERIOD) + 1;

/** Пример списка участников для анимаций */
const DEMO_POOL = [
  { name: 'nyako', w: 100 },
  { name: 'pashtet', w: 52 },
  { name: 'rin_ok', w: 132 },
  { name: 'zerg', w: 100 },
  { name: 'molly', w: 71 },
  { name: 'kotya', w: 100 },
  { name: 'dimas', w: 36 },
  { name: 'lowkey', w: 118 },
];
const DEMO_TOTAL = DEMO_POOL.reduce((s, p) => s + p.w, 0);
const DEMO_RANGES = (() => {
  let cursor = 1;
  return DEMO_POOL.map((p) => {
    const from = cursor;
    cursor += p.w;
    return { ...p, from, to: cursor - 1 };
  });
})();
const ownerOf = (ticket: number) => DEMO_RANGES.findIndex((r) => ticket >= r.from && ticket <= r.to);
const randomTicket = () => 1 + Math.floor(Math.random() * DEMO_TOTAL);

function randomHex(len: number) {
  const bytes = new Uint8Array(Math.ceil(len / 2));
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, len);
}

/* ---------- Иконки ---------- */

const Icon = ({ d, className = 'h-5 w-5' }: { d: string; className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.9} viewBox="0 0 24 24" aria-hidden>
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);
const I_DICE = 'M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1zm3.5 4.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01';
const I_SCALE = 'M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 006 0L5 7zm14 0l-3 7a3 3 0 006 0l-3-7z';
const I_CHECK = 'M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3zm-3 9l2 2 4-4';
const I_USERS = 'M16 19a4 4 0 00-8 0M12 11a3 3 0 100-6 3 3 0 000 6zm7 8a3 3 0 00-3-3m1-4a2.5 2.5 0 000-5M5 19a3 3 0 013-3m-1-4a2.5 2.5 0 010-5';
const I_LOCK = 'M7 11V8a5 5 0 0110 0v3M6 11h12v9H6z';
const I_SPARK = 'M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1M5.6 18.4l2.1-2.1m8.6-8.6l2.1-2.1';

/* ---------- Каркас ---------- */

function Section({
  title,
  lead,
  children,
  aside,
}: {
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="fh-rise rounded-2xl bg-[var(--hud-bg-solid)] p-5 sm:p-6">
      <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
        <h2 className="min-w-0 text-lg font-bold tracking-tight text-mist sm:text-xl">{title}</h2>
        {aside && <span className="ml-auto max-w-full">{aside}</span>}
      </div>
      {lead && <p className="mb-4 max-w-2xl text-[15px] leading-relaxed text-haze">{lead}</p>}
      {children}
    </section>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
            value === o.id ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-3">
      <div className="text-xs font-medium text-shade">{label}</div>
      <div
        className={`mt-0.5 font-num text-xl font-extrabold tracking-tight ${
          tone === 'good' ? 'text-mint' : tone === 'bad' ? 'text-rose' : 'text-mist'
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 text-xs text-haze">{sub}</div>}
    </div>
  );
}

/* ---------- Полоса билетов ---------- */

function TicketStrip({
  active,
  showLabels,
  dim,
}: {
  active: number | null;
  showLabels?: boolean;
  dim?: boolean;
}) {
  return (
    <div>
      <div className={`flex h-12 w-full gap-[2px] overflow-hidden rounded-xl transition-opacity duration-500 ${dim ? 'opacity-60' : ''}`}>
        {DEMO_RANGES.map((r, i) => {
          const on = active === i;
          return (
            <div
              key={r.name}
              title={`${r.name}: ${r.w} билетов`}
              className={`relative flex min-w-0 items-center justify-center transition-all duration-500 ${
                on ? 'bg-kick' : 'bg-[var(--hud-bg-3)]'
              }`}
              style={{ flexGrow: r.w, flexBasis: 0 }}
            >
              <span className={`truncate px-1 text-[11px] font-semibold ${on ? 'text-[var(--stv-on-accent)]' : 'text-haze'}`}>
                {r.name}
              </span>
            </div>
          );
        })}
      </div>
      {showLabels && (
        <div className="mt-1.5 flex w-full gap-[2px]">
          {DEMO_RANGES.map((r) => (
            <div key={r.name} className="min-w-0 text-center" style={{ flexGrow: r.w, flexBasis: 0 }}>
              <div className="truncate font-num text-[11px] font-bold text-mist">{r.w}</div>
              <div className="truncate font-num text-[10px] text-shade">
                {r.from}–{r.to}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Шапка ---------- */

function Hero() {
  const [round, setRound] = useState(drandRoundNow);
  useEffect(() => {
    const id = window.setInterval(() => setRound(drandRoundNow()), DRAND_PERIOD * 1000);
    return () => window.clearInterval(id);
  }, []);

  const promises = [
    { icon: I_DICE, title: 'Решает случай', text: 'Победителя определяет случайное число. Заранее его не знает никто: ни мы, ни стример.' },
    { icon: I_SCALE, title: 'Без вечных везунчиков', text: 'Кто недавно выиграл, получает чуть меньше шансов. Кто давно ждёт — чуть больше.' },
    { icon: I_CHECK, title: 'Можно проверить', text: 'У каждого розыгрыша есть открытая страница, где всё пересчитывается заново.' },
  ];

  return (
    <section className="fh-rise rounded-2xl bg-[var(--hud-bg-solid)] p-5 sm:p-7">
      <span className="inline-flex items-center gap-1.5 rounded-lg bg-mint-soft px-2.5 py-1 text-xs font-semibold text-mint">
        <span className="fh-pulse h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
        Случайное число № <span className="font-num">{round.toLocaleString('ru-RU')}</span> — новое каждые 3 секунды
      </span>
      <h1 className="mt-4 text-[26px] font-extrabold uppercase leading-[1.05] tracking-tight text-mist sm:text-4xl">
        Как выбирается победитель
      </h1>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-haze">
        Коротко и без сложных слов: что происходит, когда вы участвуете в розыгрыше, и почему на результат
        невозможно повлиять.
      </p>
      <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
        {promises.map((p) => (
          <div key={p.title} className="rounded-xl bg-[var(--hud-bg-3)] p-4">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-kick-soft text-peach">
              <Icon d={p.icon} />
            </span>
            <div className="mt-3 text-[15px] font-bold text-mist">{p.title}</div>
            <p className="mt-1 text-sm leading-relaxed text-haze">{p.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------- Как проходит розыгрыш: 3 шага с анимацией ---------- */

const STEPS = [
  {
    icon: I_USERS,
    title: 'Собираем участников',
    text: 'Все, кто вошёл в розыгрыш, попадают в общий список. У каждого свои билеты — обычно 100.',
  },
  {
    icon: I_LOCK,
    title: 'Закрываем список',
    text: 'Список запечатывается. После этого в нём ничего нельзя поменять: ни добавить, ни убрать.',
  },
  {
    icon: I_SPARK,
    title: 'Тянем случайный билет',
    text: 'Случайное число приходит от drand — общего генератора случайности, его поддерживают университеты и компании по всему миру.',
  },
];

function HowSteps() {
  // 0 — список, 1 — запечатан, 2 — пришло число, 3 — победитель
  const [phase, setPhase] = useState(3);
  const [ticket, setTicket] = useState(randomTicket);
  useEffect(() => {
    if (reducedMotion()) return;
    setPhase(0);
    const id = window.setInterval(() => {
      setPhase((p) => {
        const next = (p + 1) % 4;
        if (next === 2) setTicket(randomTicket());
        return next;
      });
    }, 1700);
    return () => window.clearInterval(id);
  }, []);
  const owner = ownerOf(ticket);
  const activeStep = phase === 3 ? 2 : phase;
  const pos = ((ticket - 0.5) / DEMO_TOTAL) * 100;

  return (
    <Section title="Как проходит розыгрыш">
      <div className="grid gap-2.5 sm:grid-cols-3">
        {STEPS.map((s, i) => {
          const on = activeStep === i;
          return (
            <div
              key={s.title}
              className={`rounded-xl p-4 transition-colors duration-300 ${on ? 'bg-kick-soft' : 'bg-[var(--hud-bg-3)]'}`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg font-num text-sm font-bold transition-colors duration-300 ${
                    on ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-solid)] text-shade'
                  }`}
                >
                  {i + 1}
                </span>
                <span className="text-[15px] font-bold text-mist">{s.title}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-haze">{s.text}</p>
            </div>
          );
        })}
      </div>

      {/* Сцена: та же история картинкой */}
      <div className="mt-4 rounded-xl bg-[var(--hud-bg-3)] p-4">
        <div className="relative h-7">
          <div
            className={`absolute top-0 flex -translate-x-1/2 flex-col items-center transition-all duration-700 ease-out ${
              phase >= 2 ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ left: `${pos}%` }}
          >
            <span className="rounded-md bg-kick px-1.5 py-0.5 font-num text-[11px] font-bold text-[var(--stv-on-accent)]">
              билет №{ticket}
            </span>
            <span className="h-0 w-0 border-x-4 border-t-4 border-x-transparent border-t-[var(--color-kick)]" />
          </div>
        </div>
        <div className="relative">
          <TicketStrip active={phase === 3 ? owner : null} dim={phase === 1} />
          <div
            className={`pointer-events-none absolute inset-0 grid place-items-center transition-opacity duration-300 ${
              phase === 1 ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hud-bg-solid)] px-3 py-1.5 text-xs font-bold text-mist shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)]">
              <Icon d={I_LOCK} className="h-4 w-4 text-peach" /> Список запечатан
            </span>
          </div>
        </div>
        <div className="mt-2.5 min-h-[20px] text-sm text-haze">
          {phase === 0 && 'Участники собраны: чем шире полоса, тем больше билетов.'}
          {phase === 1 && 'Список закрыт — теперь его никто не может изменить.'}
          {phase === 2 && (
            <>
              Пришло случайное число → это билет <span className="font-num font-semibold text-mist">№{ticket}</span>…
            </>
          )}
          {phase === 3 && (
            <>
              Билет №{ticket} у <span className="font-semibold text-peach">{DEMO_RANGES[owner]?.name}</span> — победитель!
            </>
          )}
        </div>
      </div>
    </Section>
  );
}

/* ---------- Почему один человек не выигрывает постоянно ---------- */

const H = 3600;
const NOW = 40 * 24 * H;
const FAIR_CASES: { id: string; label: string; events: LuckEvent[] }[] = [
  { id: 'new', label: 'Новичок', events: [] },
  {
    id: 'yesterday',
    label: 'Выиграл вчера',
    events: [{ g: 'a', t: NOW - 24 * H, c: 20_000, w: 1 }],
  },
  {
    id: 'week',
    label: 'Выиграл неделю назад',
    events: [{ g: 'a', t: NOW - 7 * 24 * H, c: 20_000, w: 1 }],
  },
  {
    id: 'twice',
    label: '2 победы за неделю',
    events: [
      { g: 'a', t: NOW - 24 * H, c: 20_000, w: 1 },
      { g: 'b', t: NOW - 5 * 24 * H, c: 20_000, w: 1 },
    ],
  },
  {
    id: 'unlucky',
    label: 'Давно не везёт',
    events: Array.from({ length: 24 }, (_, i) => ({ g: `l${i}`, t: NOW - (6 + i * 12) * H, c: 50_000, w: 0 as const })),
  },
];

function FairShare() {
  const [caseId, setCaseId] = useState('yesterday');
  const current = FAIR_CASES.find((c) => c.id === caseId) ?? FAIR_CASES[0];
  const r = computeLuck(NOW, current.events, 1, STD);
  // Та же карточка, что у зрителя в кабинете: события примера переносим на «сейчас»
  const shift = Date.now() / 1000 - NOW;
  const wins = current.events.filter((e) => e.w === 1);
  const lastWin = wins.reduce((m, e) => Math.max(m, e.t), 0);
  const demoLuck: ViewerLuck = {
    mode: 'standard',
    final: false,
    baseWeight: 1,
    normalWeight: 100,
    weight: r.weight,
    factorPermille: r.factorPermille,
    recentWins: wins.length,
    lastWinAt: lastWin ? new Date((lastWin + shift) * 1000).toISOString() : null,
    normalAt:
      r.factorPermille < 1000 && lastWin ? new Date((lastWin + shift + STD.windowHours * 3600) * 1000).toISOString() : null,
    windowDays: STD.windowHours / 24,
  };

  return (
    <Section
      title="Почему один и тот же человек не выигрывает постоянно"
      lead={
        <>
          Раньше был кулдаун: выиграл — и какое-то время вообще не участвуешь. Теперь участвуют все, а шансы просто
          немного выравниваются. Выберите ситуацию:
        </>
      }
    >
      <div className="flex flex-wrap gap-1.5">
        {FAIR_CASES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCaseId(c.id)}
            className={`h-10 rounded-xl px-4 text-sm font-semibold transition-colors ${
              c.id === caseId ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-3)] text-haze hover:text-mist'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <MyTicketsCard luck={demoLuck} />
        <p className="mt-1.5 text-xs text-shade">Такая карточка есть у каждого зрителя в личном кабинете и на странице раздачи.</p>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          'Шанс никогда не становится нулевым',
          'Через 2 недели после победы всё забывается',
          'Стример не может поменять шансы конкретному человеку',
        ].map((t) => (
          <div key={t} className="flex items-center gap-2.5 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-3 text-sm text-haze">
            <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-mint-soft text-[11px] font-bold text-mint">✓</span>
            {t}
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ---------- Сравнение: обычный рандом и с балансом ---------- */

function WinsBars({ wins, yMax, color }: { wins: number[]; yMax: number; color: string }) {
  const sorted = useMemo(() => [...wins].sort((a, b) => b - a), [wins]);
  const [hover, setHover] = useState<number | null>(null);
  const W = 300;
  const Hh = 110;
  const gap = 2;
  const bw = (W - gap * (sorted.length - 1)) / sorted.length;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" preserveAspectRatio="none" role="img" aria-label="Сколько раз выиграл каждый зритель">
        {sorted.map((w, i) => {
          const h = yMax > 0 ? (w / yMax) * (Hh - 2) : 0;
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={i * (bw + gap)} y={0} width={bw + gap} height={Hh} fill="transparent" />
              <rect
                x={i * (bw + gap)}
                y={Hh - h}
                width={bw}
                height={Math.max(h, w > 0 ? 1 : 0)}
                rx={Math.min(2, bw / 2)}
                fill={color}
                opacity={hover === null || hover === i ? 1 : 0.45}
              />
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-[var(--hud-bg-solid)] px-2 py-1 text-xs text-mist shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)]"
          style={{ left: `${((hover + 0.5) / sorted.length) * 100}%` }}
        >
          выиграл <span className="font-num font-bold">{sorted[hover]}</span> раз
        </div>
      )}
    </div>
  );
}

function Comparison() {
  const [seed, setSeed] = useState(() => (Math.random() * 2 ** 31) | 0);
  const pure = useMemo(() => simulate(60, 300, null, seed), [seed]);
  const bal = useMemo(() => simulate(60, 300, STD, seed), [seed]);
  const yMax = Math.max(pure.maxWins, bal.maxWins, 1);

  const panel = (title: string, r: typeof pure, other: typeof pure) => (
    <div className="rounded-xl bg-[var(--hud-bg-3)] p-4">
      <div className="mb-3 text-[15px] font-bold text-mist">{title}</div>
      <WinsBars wins={r.wins} yMax={yMax} color={C_FACT} />
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        <Tile label="Рекорд одного зрителя" value={`${r.maxWins} побед`} tone={r.maxWins < other.maxWins ? 'good' : undefined} />
        <Tile
          label="Выиграл 2 раза за сутки"
          value={`${r.repeats24h} раз`}
          tone={r.repeats24h < other.repeats24h ? 'good' : undefined}
        />
      </div>
    </div>
  );

  return (
    <Section
      title="Сравните сами"
      lead="Представим 60 зрителей и 300 розыгрышей. Каждый столбик — сколько раз выиграл один зритель. Слева обычный рандом, справа с балансом: везунчиков меньше, но победитель всё равно случайный."
      aside={
        <span className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-xs font-semibold text-haze">пример, не реальные данные</span>
      }
    >
      <div className="grid gap-3 md:grid-cols-2">
        {panel('Обычный рандом', pure, bal)}
        {panel('С балансом', bal, pure)}
      </div>
      <button
        type="button"
        onClick={() => setSeed((Math.random() * 2 ** 31) | 0)}
        className="mt-3 h-11 rounded-xl bg-kick px-5 text-sm font-bold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90"
      >
        ↻ Прогнать ещё раз
      </button>
    </Section>
  );
}

/* ---------- На реальных розыгрышах ---------- */

function roundTop(x: number, y: number, w: number, h: number) {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

function Histogram({ data }: { data: FairnessCalibration['histogram'] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const Hh = 190;
  const pad = { l: 8, r: 8, t: 18, b: 26 };
  // Корень: иначе столбик «0 побед» (сотни человек) задавит редкие серии
  const max = Math.max(1, ...data.flatMap((d) => [d.actual, d.expected]));
  const scale = (v: number) => (Math.sqrt(v) / Math.sqrt(max)) * (Hh - pad.t - pad.b);
  const groupW = (W - pad.l - pad.r) / data.length;
  const bw = Math.min(46, groupW / 2 - 8);
  const label = (k: number) => (k === 4 ? '4 и больше' : k === 0 ? 'ни разу' : k === 1 ? '1 раз' : `${k} раза`);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img" aria-label="Сколько зрителей выиграли k раз: на самом деле и по шансам">
        <line x1={pad.l} x2={W - pad.r} y1={Hh - pad.b} y2={Hh - pad.b} stroke="rgba(255,255,255,0.12)" />
        {data.map((d, i) => {
          const cx = pad.l + groupW * i + groupW / 2;
          const base = Hh - pad.b;
          return (
            <g key={d.k} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} opacity={hover === null || hover === i ? 1 : 0.5}>
              <rect x={cx - groupW / 2} y={0} width={groupW} height={Hh} fill="transparent" />
              <path d={roundTop(cx - bw - 1, base - scale(d.expected), bw, scale(d.expected))} fill={C_EXPECT} />
              <path d={roundTop(cx + 1, base - scale(d.actual), bw, scale(d.actual))} fill={C_FACT} />
              <text x={cx} y={Hh - 8} textAnchor="middle" fontSize="12" fill="var(--color-haze)">
                {label(d.k)}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[var(--hud-bg-solid)] px-2.5 py-1.5 text-xs text-mist shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)]"
          style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}
        >
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: C_FACT }} /> на самом деле:{' '}
            <span className="font-num font-bold">{data[hover].actual}</span> чел.
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-sm" style={{ background: C_EXPECT }} /> по шансам:{' '}
            <span className="font-num font-bold">{data[hover].expected.toFixed(1)}</span> чел.
          </div>
        </div>
      )}
    </div>
  );
}

function rarity(p: number) {
  if (p >= 0.05) return 'нормально';
  return `редко: 1 из ${Math.round(1 / Math.max(p, 1e-9)).toLocaleString('ru-RU')}`;
}

function RealData() {
  const [channels, setChannels] = useState<string[]>([]);
  const [channel, setChannel] = useState('');
  const [data, setData] = useState<FairnessCalibration | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fairnessApi
      .listRecent({ signal: ctrl.signal })
      .then((r) => setChannels(r.channels))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fairnessApi
      .getCalibration({ channel: channel || undefined, days: 30, signal: ctrl.signal })
      .then(setData)
      .catch((err: unknown) => {
        if ((err as Error)?.name === 'AbortError') return;
        setError('Не удалось загрузить статистику');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [channel]);

  const empty = data && data.sessions === 0;

  return (
    <Section
      title="А как на самом деле?"
      lead="Мы считаем, сколько раз каждый зритель должен был выиграть по своим шансам, и сравниваем с тем, сколько он выиграл на самом деле. Если всё честно — столбики почти одинаковые."
      aside={
        <select
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          aria-label="Канал"
          className="h-10 rounded-xl bg-[var(--hud-bg-3)] px-3 text-sm font-medium text-mist outline-none [color-scheme:dark]"
        >
          <option value="">Все каналы</option>
          {channels.map((c) => (
            <option key={c} value={c}>
              @{c}
            </option>
          ))}
        </select>
      }
    >
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-kick" />
        </div>
      )}
      {error && <p className="py-10 text-center text-sm text-rose">{error}</p>}
      {!loading && !error && empty && (
        <div className="rounded-xl bg-[var(--hud-bg-3)] py-10 text-center text-sm text-haze">
          За последние 30 дней здесь ещё не было розыгрышей.
        </div>
      )}
      {!loading && !error && data && !empty && (
        <>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <Tile label="Розыгрышей за 30 дней" value={data.sessions} />
            <Tile
              label="Побед: на самом деле / по шансам"
              value={`${data.wins} / ${data.expectedWins.toFixed(1)}`}
              sub="должно быть почти поровну"
            />
            <Tile
              label="Подозрительных серий"
              value={data.anomalies}
              tone={data.anomalies === 0 ? 'good' : 'bad'}
              sub={data.anomalies === 0 ? 'никому не везёт сверх нормы' : 'кому-то везёт сверх нормы'}
            />
          </div>

          <div className="mt-3 rounded-xl bg-[var(--hud-bg-3)] p-3 sm:p-4">
            <div className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold text-mist">Сколько человек выиграли…</span>
              <span className="ml-auto flex items-center gap-1.5 text-xs text-haze">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_FACT }} /> на самом деле
              </span>
              <span className="flex items-center gap-1.5 text-xs text-haze">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_EXPECT }} /> по шансам
              </span>
            </div>
            <Histogram data={data.histogram} />
          </div>

          {data.topWinners.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-xl bg-[var(--hud-bg-3)]">
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-4 px-4 py-2.5 text-xs font-medium text-shade">
                <span>Чаще всех выигрывали</span>
                <span className="text-right">побед</span>
                <span className="text-right">по шансам</span>
                <span className="w-28 text-right">итог</span>
              </div>
              {data.topWinners.slice(0, 8).map((v) => (
                <div
                  key={v.twitchUserId}
                  className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-4 border-t border-white/[0.04] px-4 py-2 text-sm"
                >
                  <Link to={`/user/${encodeURIComponent(v.username)}/history`} className="truncate font-semibold text-mist hover:text-peach">
                    {v.username}
                  </Link>
                  <span className="text-right font-num font-bold text-mist">{v.wins}</span>
                  <span className="text-right font-num text-haze">{v.expected.toFixed(1)}</span>
                  <span className={`w-28 text-right text-xs ${v.anomaly ? 'font-bold text-rose' : 'text-shade'}`}>
                    {rarity(v.pValue)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Section>
  );
}

/* ---------- Техническая часть (свёрнута) ---------- */

const MODES: Exclude<LuckMode, 'off'>[] = ['soft', 'standard', 'strict'];

function FactorChart({ mode, days, onDays }: { mode: Exclude<LuckMode, 'off'>; days: number; onDays: (d: number) => void }) {
  const cfg = LUCK_PRESETS[mode];
  const W = 560;
  const Hh = 180;
  const pad = { l: 34, r: 10, t: 12, b: 24 };
  const maxDays = 30;
  const yMax = 1.5;
  const x = (d: number) => pad.l + (d / maxDays) * (W - pad.l - pad.r);
  const y = (f: number) => pad.t + (1 - f / yMax) * (Hh - pad.t - pad.b);
  const win = (h: number) => computeLuck(h * 3600, [{ g: 'w', t: 0, c: 20_000, w: 1 }], 1, cfg).factorPermille / 1000;
  const pts = useMemo(() => {
    const out: [number, number][] = [];
    for (let h = 0; h <= maxDays * 24; h += 6) out.push([h / 24, win(h)]);
    return out;
  }, [cfg]);
  const cur = win(Math.round(days * 24));
  const svgRef = useRef<SVGSVGElement>(null);
  const pick = (clientX: number) => {
    const el = svgRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const d = ((((clientX - rect.left) / rect.width) * W - pad.l) / (W - pad.l - pad.r)) * maxDays;
    onDays(Math.max(0, Math.min(maxDays, Math.round(d * 2) / 2)));
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${Hh}`}
      className="w-full cursor-crosshair touch-none select-none"
      role="img"
      aria-label={`Множитель шанса после одной победы, режим ${LUCK_MODE_LABEL[mode]}`}
      onPointerDown={(e) => {
        (e.target as Element).setPointerCapture?.(e.pointerId);
        pick(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.buttons) pick(e.clientX);
      }}
    >
      {[0, 0.5, 1, 1.5].map((f) => (
        <g key={f}>
          <line x1={pad.l} x2={W - pad.r} y1={y(f)} y2={y(f)} stroke="rgba(255,255,255,0.06)" />
          <text x={pad.l - 6} y={y(f) + 3.5} textAnchor="end" fontSize="10" fill="var(--color-shade)">
            ×{f.toFixed(1)}
          </text>
        </g>
      ))}
      {[0, 7, 14, 21, 30].map((d) => (
        <text key={d} x={x(d)} y={Hh - 6} textAnchor="middle" fontSize="10" fill="var(--color-shade)">
          {d === 0 ? 'сегодня' : `${d} дн`}
        </text>
      ))}
      <polyline points={pts.map(([d, f]) => `${x(d)},${y(f)}`).join(' ')} fill="none" stroke={C_FACT} strokeWidth="2" strokeLinejoin="round" />
      <line x1={x(days)} x2={x(days)} y1={pad.t} y2={Hh - pad.b} stroke="rgba(255,255,255,0.22)" />
      <circle cx={x(days)} cy={y(cur)} r="6" fill={C_FACT} stroke="var(--hud-bg-solid)" strokeWidth="2" />
      <text
        x={Math.min(W - pad.r - 4, Math.max(pad.l + 40, x(days)))}
        y={Math.max(pad.t + 10, y(cur) - 12)}
        textAnchor="middle"
        fontSize="11"
        fontWeight="700"
        fill="var(--color-mist)"
      >
        ×{cur.toFixed(2)}
      </text>
    </svg>
  );
}

function TechBalance() {
  const [mode, setMode] = useState<Exclude<LuckMode, 'off'>>('standard');
  const [days, setDays] = useState(1);
  const cfg = LUCK_PRESETS[mode];
  return (
    <div className="rounded-xl bg-[var(--hud-bg-3)] p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-[15px] font-bold text-mist">Баланс удачи: точная формула</span>
        <span className="ml-auto">
          <Segmented label="Режим" value={mode} onChange={setMode} options={MODES.map((m) => ({ id: m, label: LUCK_MODE_LABEL[m] }))} />
        </span>
      </div>
      <p className="mb-2 text-sm text-haze">
        Шанс после одной победы в розыгрыше на 50 человек. Тяните по графику. {LUCK_MODE_HINT[mode]}.
      </p>
      <div className="rounded-lg bg-[var(--hud-bg-solid)] p-2">
        <FactorChart mode={mode} days={days} onDays={setDays} />
      </div>
      <pre className="mt-3 overflow-x-auto whitespace-pre rounded-lg bg-[var(--hud-bg-solid)] p-3 font-mono text-[12px] leading-relaxed text-haze">
{`для каждого прошлого розыгрыша на канале за ${cfg.windowHours / 24} дн.:
  затухание = (окно − возраст) / окно          (1 → 0 по прямой)
  вклад     = затухание × (выиграл ? 1 : 0 − шанс)
L = Σ вкладов                                   («лишние» победы)
L ≥ 0 → множитель = 1 / (1 + ${cfg.penaltyPermille / 1000} × L)
L < 0 → множитель = 1 + ${cfg.bonusPermille / 1000} × |L|
множитель в пределах ×${cfg.minPermille / 1000} … ×${cfg.maxPermille / 1000}
билеты = 100 × множитель`}
      </pre>
      <p className="mt-2 text-xs leading-relaxed text-shade">
        Считается только целыми числами, поэтому сервер и браузер получают одинаковый результат. Учитываются розыгрыши
        и раздачи только этого канала. Переброшенная победа не считается. Режим фиксируется в розыгрыше и потом не
        меняется.
      </p>
    </div>
  );
}

const SEAL_STEPS = [
  { t: 'Пул запечатан', d: 'SHA-256 всех билетов', v: () => `${randomHex(10)}…` },
  { t: 'Метка времени', d: 'RFC 3161: DigiCert, Sectigo', v: () => new Date().toLocaleTimeString('ru-RU') },
  { t: 'Раунд drand', d: 'выходит после метки', v: () => `#${drandRoundNow() + 1}` },
  { t: 'Билет', d: 'HMAC(сид, пул + раунд)', v: () => `#${randomTicket()}` },
];

function TechSeal() {
  const [step, setStep] = useState(3);
  const [vals, setVals] = useState<string[]>(() => SEAL_STEPS.map((s) => s.v()));
  useEffect(() => {
    if (reducedMotion()) return;
    setStep(0);
    const id = window.setInterval(() => {
      setStep((s) => {
        const next = (s + 1) % 5;
        if (next === 0) setVals(SEAL_STEPS.map((x) => x.v()));
        return next;
      });
    }, 1300);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="rounded-xl bg-[var(--hud-bg-3)] p-4">
      <div className="text-[15px] font-bold text-mist">Почему сервер не может подыграть</div>
      <p className="mb-4 mt-1 text-sm text-haze">
        Список билетов запечатывается хешем, на него ставится независимая метка времени, и только после неё выходит раунд
        drand. Сервер не может узнать число заранее и подобрать под него список. Сорванные броски тоже показываются в
        сертификате.
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SEAL_STEPS.map((s, i) => {
          const lit = step > i || step === 4 || step === i;
          return (
            <div key={s.t} className="flex flex-col items-center text-center">
              <span
                className={`grid h-10 w-10 place-items-center rounded-xl font-num text-sm font-bold transition-colors duration-300 ${
                  lit ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-solid)] text-shade'
                } ${step === i ? 'fh-ping' : ''}`}
              >
                {step > i || step === 4 ? '✓' : i + 1}
              </span>
              <div className="mt-2 text-[13px] font-semibold text-mist">{s.t}</div>
              <div className="text-[11px] text-shade">{s.d}</div>
              <div className={`mt-1.5 rounded-md bg-[var(--hud-bg-solid)] px-2 py-0.5 font-mono text-[11px] text-haze transition-opacity ${lit ? 'opacity-100' : 'opacity-0'}`}>
                {vals[i]}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TechRoll() {
  const [hex] = useState(() => randomHex(64));
  const slice = hex.slice(0, 13);
  const x = parseInt(slice, 16);
  const ticket = (x % DEMO_TOTAL) + 1;
  const owner = ownerOf(ticket);
  return (
    <div className="rounded-xl bg-[var(--hud-bg-3)] p-4">
      <div className="text-[15px] font-bold text-mist">Как число превращается в билет</div>
      <p className="mb-3 mt-1 text-sm text-haze">
        Из подписи drand и секрета сервера получается HMAC-SHA256. Первые 52 бита дают число, остаток от деления на
        количество билетов — номер билета. Слишком большие числа отбрасываются, чтобы у всех билетов был ровно одинаковый
        шанс.
      </p>
      <div className="break-all rounded-lg bg-[var(--hud-bg-solid)] p-3 font-mono text-[12px] leading-relaxed text-haze">
        <span className="rounded bg-kick px-0.5 text-[var(--stv-on-accent)]">{slice}</span>
        {hex.slice(13)}
      </div>
      <div className="mt-2 font-num text-sm text-haze">
        {x.toLocaleString('ru-RU')} mod {DEMO_TOTAL} + 1 = <span className="font-bold text-mist">билет №{ticket}</span> →{' '}
        <span className="font-semibold text-peach">{DEMO_RANGES[owner]?.name}</span>
      </div>
      <div className="mt-3">
        <TicketStrip active={owner} showLabels />
      </div>
    </div>
  );
}

/* ---------- Страница ---------- */

export default function FairnessHowPage() {
  useEffect(() => {
    document.title = 'Как выбирается победитель — STROGO TV';
  }, []);

  return (
    <PublicPage>
      <style>{FH_CSS}</style>
      <PublicNav width="xl" logoSize="sm">
        <Link to="/fairness" className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm">
          ← Журнал розыгрышей
        </Link>
        <PublicNavAuth />
      </PublicNav>
      <main className="flex-1">
        <Container width="xl" className="py-7 sm:py-10">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 font-sans">
            <Hero />
            <HowSteps />
            <FairShare />
            <Comparison />
            <RealData />

            <section className="fh-rise flex flex-wrap items-center gap-4 rounded-2xl bg-[var(--hud-bg-solid)] p-5 sm:p-6">
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-bold tracking-tight text-mist">Проверьте любой розыгрыш</h2>
                <p className="mt-1 text-[15px] text-haze">
                  Откройте розыгрыш в журнале и нажмите «Проверить» — ваш браузер сам пересчитает, кто должен был
                  победить.
                </p>
              </div>
              <Link
                to="/fairness"
                className="flex h-11 items-center rounded-xl bg-kick px-5 text-sm font-bold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90"
              >
                Журнал розыгрышей →
              </Link>
            </section>

            <details className="group fh-rise rounded-2xl bg-[var(--hud-bg-solid)]">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-5 sm:p-6">
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold tracking-tight text-mist">Для тех, кто хочет разобраться в технике</span>
                  <span className="block text-sm text-haze">Формулы, хеши, метки времени и как число становится билетом</span>
                </span>
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--hud-bg-3)] text-haze transition-transform group-open:rotate-180">
                  ▾
                </span>
              </summary>
              <div className="flex flex-col gap-3 px-5 pb-5 sm:px-6 sm:pb-6">
                <TechSeal />
                <TechRoll />
                <TechBalance />
              </div>
            </details>
          </div>
        </Container>
      </main>
      <PublicFooter width="xl">
        <span className="text-xs text-shade">© 2026 1MP Studio</span>
      </PublicFooter>
    </PublicPage>
  );
}

const FH_CSS = `
@keyframes fh-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.fh-rise { animation: fh-rise .5s cubic-bezier(.2,.7,.2,1) both; }
@keyframes fh-pulse { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.7); } }
.fh-pulse { animation: fh-pulse 3s ease-in-out infinite; }
@keyframes fh-ping { 0% { box-shadow: 0 0 0 0 rgba(75,123,255,.45); } 100% { box-shadow: 0 0 0 12px transparent; } }
.fh-ping { animation: fh-ping 1.1s ease-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .fh-rise, .fh-pulse, .fh-ping { animation: none !important; }
}
`;
