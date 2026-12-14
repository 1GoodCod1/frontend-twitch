import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { hudSound } from '../../utils/hudSound';
import { SpinSecondsField } from '../SpinSecondsField';
import { getAvatar, requestAvatars, useAvatarsVersion } from '../../utils/twitchAvatars';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import type { TicketRoll } from '../ticket/TicketDrawModal';
import { WinnerReveal } from '../WinnerReveal';
import { DrawCount, DrawHead, DrawIcon, DrawResult } from '../draw/DrawResult';
import { useResultDelay } from '../draw/useResultDelay';
import { boardForRoll, resolveRoll, type Board } from '../draw/ticketPool';
import { useTwitchChatTap, type ChatAuthor } from '../../hooks/useTwitchChatTap';
import {
  CX,
  CY,
  BALL_R,
  DIGIT_COLORS,
  EXIT_X,
  EXIT_Y,
  LottoRenderer,
  S,
  R,
  MIX_END,
  STAR,
  makeBall,
  makeBalls,
  pickBall,
  returnBalls,
  stepPhysics,
  type Ball,
  type DrawState,
} from './lottoScene';

/**
 * Лототрон. Победителя, как и везде, выбирает сервер (random.org + HMAC).
 * Здесь номер выпавшего билета вытягивается шарами — цифра за цифрой, и после
 * каждого шара видно, сколько билетов ещё «в игре». Чат канала разгоняет барабан:
 * каждый зритель считается один раз, на результат это не влияет.
 */

const SPIN_KEY = 'strogo-lotto-sec';
const CANDIDATES_MAX = 12;
const LIVE_MS = 45_000;
/** Столько разных зрителей должны написать, чтобы шар вытянулся сам */
const PULL_TARGET = 5;
/** Светлые шары — цифра тёмная (как в машине) */
const LIGHT_BALLS = new Set([2, 9, 10]);
const PULL_KEY = 'strogo-lotto-chat-pull';

/** Боты и сервисы чата — не зрители */
const BOTS = new Set([
  'nightbot',
  'streamelements',
  'moobot',
  'fossabot',
  'wizebot',
  'streamlabs',
  'soundalerts',
  'sery_bot',
  'commanderroot',
  'streamstickers',
  'kofistreambot',
  'botrixoficial',
  'pokemoncommunitygame',
]);

type Phase = 'ready' | 'waiting' | 'armed' | 'drawing' | 'revealed' | 'done';
type Turn = {
  board: Board | null;
  target: number;
  total: number;
  places: number;
  digits: string;
  numbered: boolean;
  winner: string;
};
type Result = { name: string; ticket: number; total: number; numbered: boolean };

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function avatarOf(name: string) {
  const url = getAvatar(name);
  return url ? getTwitchAvatarUrl(url, 150) || url : undefined;
}

/**
 * Шары тянутся с последней цифры: у каждого шара 10 вариантов, и пул делится
 * примерно на 10 за шаг (283 → 28 → 3 → 1). Билеты «в игре» — те, чей номер
 * заканчивается на уже вытянутые цифры: first, first + step, … ≤ total.
 */
function suffixMatch(total: number, suffix: string): { first: number; step: number; count: number } {
  if (!suffix) return { first: 1, step: 1, count: total };
  const step = 10 ** suffix.length;
  const value = Number(suffix);
  const first = value === 0 ? step : value;
  const count = first > total ? 0 : Math.floor((total - first) / step) + 1;
  return { first, step, count };
}

export function LottoModal({
  title,
  giveawayId,
  channel,
  winnerNicks,
  rolls,
  names,
  loadNames,
  total: liveTotalProp,
  timerRunning = false,
  doneLabel,
  onDrop,
  onDone,
  onClose,
}: {
  title?: string;
  giveawayId?: string;
  /** Логин канала — чат разгоняет лототрон */
  channel?: string | null;
  winnerNicks: string[] | null;
  rolls?: TicketRoll[] | null;
  names?: string[] | null;
  loadNames?: () => Promise<string[]>;
  total?: number;
  timerRunning?: boolean;
  doneLabel: string;
  onDrop: () => Promise<boolean>;
  onDone: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  useAvatarsVersion();
  const [phase, setPhase] = useState<Phase>('ready');
  const [loaded, setLoaded] = useState<string[]>([]);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [drawn, setDrawn] = useState(0);
  const [results, setResults] = useState<Result[]>([]);
  const [frozen, setFrozen] = useState(0);
  const [confirmEarly, setConfirmEarly] = useState(false);
  const [spinSec, setSpinSec] = useState(5);
  const [, setTick] = useState(0);
  const [pullOn, setPullOn] = useState(() => {
    try {
      return localStorage.getItem(PULL_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  const [pullCount, setPullCount] = useState(0);
  const pullOnRef = useRef(pullOn);
  pullOnRef.current = pullOn;

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ballsRef = useRef<Ball[]>(makeBalls());
  const drawRef = useRef<DrawState | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pullSet = useRef(new Set<string>());
  const pullFired = useRef(false);
  const drawBallRef = useRef<() => void>(() => {});
  const slotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const flyRef = useRef<(d: number) => void>(() => {});
  const phaseRef = useRef<Phase>('ready');
  const finishRef = useRef<() => void>(() => {});
  const aliveRef = useRef(true);
  const launchedRef = useRef(false);
  const startedAtRef = useRef(0);
  const indexRef = useRef(0);
  const rollsRef = useRef(rolls);
  const winnersRef = useRef(winnerNicks);
  const chatSeen = useRef(new Map<string, number>());
  rollsRef.current = rolls;
  winnersRef.current = winnerNicks;
  phaseRef.current = phase;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancel = false;
    if (loadNames) {
      void loadNames()
        .then((list) => !cancel && setLoaded(list.filter(Boolean)))
        .catch(() => {});
    }
    return () => {
      cancel = true;
    };
  }, [loadNames]);

  /* ---------- Чат: тянет шар и подсвечивает претендентов, которые сейчас пишут ---------- */
  const room = (channel ?? '').toLowerCase();
  const onAuthor = ({ login }: ChatAuthor) => {
    if (BOTS.has(login) || login === room) return;
    const now = Date.now();
    const last = chatSeen.current.get(login);
    // Один зритель — не чаще раза в 1.5 с: спам ничего не даёт
    if (last && now - last < 1500) return;
    chatSeen.current.set(login, now);
    // Чат тянет шар: нужно PULL_TARGET разных зрителей за этот шар
    if (phaseRef.current === 'armed' && pullOnRef.current && !pullFired.current && !pullSet.current.has(login)) {
      pullSet.current.add(login);
      if (pullSet.current.size >= PULL_TARGET) {
        pullFired.current = true;
        window.setTimeout(() => aliveRef.current && drawBallRef.current(), 350);
      }
    }
  };
  const chat = useTwitchChatTap(channel, onAuthor);

  // Счётчики чата в интерфейс — 5 раз в секунду, не на каждое сообщение
  useEffect(() => {
    const id = window.setInterval(() => {
      setPullCount(pullSet.current.size);
      setTick((n) => (n + 1) % 1_000_000);
    }, 200);
    return () => window.clearInterval(id);
  }, []);

  /* ---------- Физика и отрисовка ---------- */
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--stv-accent-rgb').trim() || '255, 138, 51';
    const scene = new LottoRenderer(canvas, accent);
    scene.resize(wrap.clientWidth);
    const ro = new ResizeObserver(() => scene.resize(wrap.clientWidth));
    ro.observe(wrap);
    void document.fonts?.ready.then(() => scene.build());

    let wind = 0.05;
    let raf = 0;
    let prev = performance.now();
    let lastTick = 0;

    // Поддув: в покое шары лежат, при ожидании и тираже — летают
    const windTarget = (now: number) => {
      switch (phaseRef.current) {
        case 'waiting':
          return 0.8;
        case 'armed':
          return 0.32;
        case 'drawing': {
          const dr = drawRef.current;
          if (!dr) return 0.3;
          return (now - dr.t0) / dr.dur < MIX_END ? 1.05 : 0.3;
        }
        default:
          return 0.02;
      }
    };

    const loop = (now: number) => {
      const dt = Math.min(1 / 30, (now - prev) / 1000);
      prev = now;
      wind += (windTarget(now) - wind) * Math.min(1, dt * 2.4);

      const dr = drawRef.current;
      if (dr && !dr.chosen && now - dr.t0 >= dr.dur * MIX_END) {
        // Шар нужной цифры — тот, что ближе к горловине
        dr.chosen = pickBall(ballsRef.current, dr.d);
        stageRef.current?.classList.add('is-suck');
      }

      const half = dt / 2;
      const hits = stepPhysics(ballsRef.current, half, now, wind, dr) + stepPhysics(ballsRef.current, half, now, wind, dr);
      if (hits > 0 && wind > 0.55 && now - lastTick > 70) {
        hudSound.tick(false);
        lastTick = now;
      }

      if (dr && now - dr.t0 >= dr.dur) {
        if (dr.chosen) dr.chosen.hidden = true;
        const d = dr.d;
        drawRef.current = null;
        const st = stageRef.current;
        if (st) {
          st.classList.remove('is-suck', 'is-flash');
          void st.offsetWidth;
          st.classList.add('is-flash');
        }
        flyRef.current(d);
      }

      scene.render(ballsRef.current, drawRef.current, now, dt, wind, 0, phaseRef.current === 'armed');
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  /* ---------- Тираж ---------- */
  const nameList = [...new Set([...loaded, ...(names ?? [])].filter(Boolean))];
  const liveTotal = Math.max(liveTotalProp ?? 0, 0) || nameList.length;

  const prepare = async (i: number): Promise<Turn> => {
    const nick = winnersRef.current?.[i] ?? '';
    try {
      const roll = await resolveRoll(giveawayId, rollsRef.current?.[i], nick, startedAtRef.current);
      if (roll && roll.winningTicket >= 1) {
        const board = await boardForRoll(giveawayId, roll);
        const places = String(board.total).length;
        return {
          board,
          target: roll.winningTicket,
          total: board.total,
          places,
          digits: String(roll.winningTicket).padStart(places, '0'),
          numbered: true,
          winner: board.at(roll.winningTicket) ?? roll.winnerUsername,
        };
      }
    } catch {
      /* ниже — показ без номера */
    }
    return { board: null, target: 0, total: 0, places: 1, digits: '★', numbered: false, winner: nick };
  };

  const launch = (index: number) => {
    indexRef.current = index;
    setPhase('waiting');
    setDrawn(0);
    setTurn(null);
    ballsRef.current = returnBalls(ballsRef.current);
    const pause = new Promise((r) => window.setTimeout(r, reducedMotion() ? 200 : 1400));
    void Promise.all([prepare(index), pause]).then(([next]) => {
      if (!aliveRef.current) return;
      if (!next.numbered) {
        const star = makeBall(STAR, CX, CY - R + 30);
        star.vy = 260;
        ballsRef.current.push(star);
      }
      setTurn(next);
      setPhase('armed');
      hudSound.select();
    });
  };

  const start = () => {
    setConfirmEarly(false);
    setFrozen(liveTotal);
    startedAtRef.current = Date.now();
    launchedRef.current = false;
    setResults([]);
    setPhase('waiting');
    hudSound.launch();
    void onDrop().then((ok) => {
      if (!ok && aliveRef.current) setPhase('ready');
    });
  };

  // Сервер выбрал — готовим первый тираж
  const winnersKey = winnerNicks?.join('|') ?? '';
  useEffect(() => {
    if (phase !== 'waiting' || !winnerNicks?.length || launchedRef.current) return;
    launchedRef.current = true;
    launch(0);
  }, [phase, winnersKey]);

  const drawBall = () => {
    if (phaseRef.current !== 'armed' || !turn || drawRef.current) return;
    const ch = turn.digits[turn.digits.length - 1 - drawn];
    drawRef.current = {
      t0: performance.now(),
      dur: reducedMotion() ? 900 : Math.max(2, spinSec) * 1000,
      d: turn.numbered ? Number(ch) : STAR,
      chosen: null,
      slot: drawn,
      slots: turn.digits.length,
    };
    setPhase('drawing');
    hudSound.click();
  };

  drawBallRef.current = drawBall;

  /**
   * Шар вылетает из жёлоба и по дуге с вращением летит в свою ячейку.
   * Цифра встаёт в номер только когда он приземлился.
   */
  flyRef.current = (d: number) => {
    const canvas = canvasRef.current;
    const slot = slotRefs.current[(turn?.digits.length ?? 1) - 1 - drawn];
    if (!canvas || !slot || reducedMotion()) {
      finishRef.current();
      return;
    }
    const c = canvas.getBoundingClientRect();
    const k = c.width / S;
    const x0 = c.left + EXIT_X * k;
    const y0 = c.top + EXIT_Y * k;
    const t = slot.getBoundingClientRect();
    const x1 = t.left + t.width / 2;
    const y1 = t.top + t.height / 2;
    const size = t.width;
    const s0 = (BALL_R * 2 * k) / size;
    const el = document.createElement('span');
    el.className = `lt-ball lt-flyball ${LIGHT_BALLS.has(d) ? 'is-light' : ''}`;
    el.style.setProperty('--c', DIGIT_COLORS[d]);
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.left = `${x0 - size / 2}px`;
    el.style.top = `${y0 - size / 2}px`;
    const b = document.createElement('b');
    b.textContent = d === STAR ? '★' : String(d);
    if (d === 6 || d === 9) b.className = 'is-under';
    el.appendChild(b);
    document.body.appendChild(el);
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lift = Math.min(160, 60 + Math.abs(dx) * 0.25);
    const anim = el.animate(
      [
        { transform: `translate(0px, 0px) scale(${s0}) rotate(-200deg)` },
        { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - lift}px) scale(${Math.max(s0, 1) * 1.25}) rotate(-60deg)`, offset: 0.5 },
        { transform: `translate(${dx}px, ${dy}px) scale(1) rotate(0deg)` },
      ],
      { duration: 720, easing: 'cubic-bezier(0.33, 0.7, 0.3, 1)', fill: 'forwards' },
    );
    const done = () => {
      el.remove();
      if (aliveRef.current) finishRef.current();
    };
    anim.onfinish = done;
    anim.oncancel = done;
  };

  // Каждый шар чат тянет заново
  useEffect(() => {
    if (phase !== 'armed') return;
    pullSet.current = new Set();
    pullFired.current = false;
    setPullCount(0);
  }, [phase, drawn]);

  finishRef.current = () => {
    if (!turn || !aliveRef.current) return;
    const next = drawn + 1;
    setDrawn(next);
    hudSound.select();
    if (next < turn.digits.length) {
      setPhase('armed');
      return;
    }
    window.setTimeout(() => {
      if (!aliveRef.current) return;
      setResults((prev) => [...prev, { name: turn.winner, ticket: turn.target, total: turn.total, numbered: turn.numbered }]);
      setPhase(indexRef.current + 1 >= (winnersRef.current?.length ?? 1) ? 'done' : 'revealed');
      hudSound.win();
    }, reducedMotion() ? 0 : 700);
  };

  const busy = phase === 'waiting' || phase === 'drawing';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  /* ---------- Табло ---------- */
  const fmt = new Intl.NumberFormat(i18n.language);
  const isLive = phase === 'ready';
  const shownCount = isLive ? liveTotal : turn?.numbered ? turn.total : frozen;
  const places = turn ? turn.digits.length : String(Math.max(1, shownCount)).length;
  const suffix = turn?.numbered && drawn > 0 ? turn.digits.slice(turn.digits.length - drawn) : '';
  const match = turn?.numbered ? suffixMatch(turn.total, suffix) : null;
  const inGame = match ? match.count : shownCount;
  /** Маска номера: «#••9», «#•19» */
  const mask = turn?.numbered && drawn > 0 ? `#${'•'.repeat(turn.digits.length - drawn)}${suffix}` : '';
  const last = results[results.length - 1];
  const showReveal = !!last && (phase === 'revealed' || phase === 'done');
  const totalWinners = winnerNicks?.length ?? 0;
  const [resultOpen, setResultOpen] = useResultDelay(phase === 'done', 1000);
  const metaOf = (r: Result) =>
    r.numbered ? t('hud.caseTicketOf', { n: fmt.format(r.ticket), total: fmt.format(r.total) }) : undefined;

  // Претенденты видны, когда их мало и все ники точно известны (ничего не выдаём раньше времени)
  const candidates = (() => {
    if (!match || !turn?.board || inGame > CANDIDATES_MAX || showReveal) return null;
    const list: { name: string; ticket: number }[] = [];
    for (let n = match.first; n <= turn.total; n += match.step) {
      const name = turn.board.at(n);
      if (!name) return null;
      if (!list.some((c) => c.name === name)) list.push({ name, ticket: n });
    }
    return list;
  })();
  const candKey = candidates?.map((c) => c.name).join('|') ?? '';
  useEffect(() => {
    if (candKey) requestAvatars(candKey.split('|'));
  }, [candKey]);
  useEffect(() => {
    if (last?.name) requestAvatars([last.name]);
  }, [last?.name]);

  const now = Date.now();
  // Слоты заполняются справа налево — как тянутся шары
  const slots = Array.from({ length: places }, (_, i) => {
    const ch = turn?.digits[i];
    if (ch != null && i >= places - drawn) {
      const d = ch === '★' ? STAR : Number(ch);
      return (
        <span
          key={i}
          ref={(el) => {
            slotRefs.current[i] = el;
          }}
          className={`lt-ball is-landed ${LIGHT_BALLS.has(d) ? 'is-light' : ''}`}
          style={{ ['--c' as string]: DIGIT_COLORS[d] }}
        >
          <b className={d === 6 || d === 9 ? 'is-under' : undefined}>{ch}</b>
        </span>
      );
    }
    return (
      <span
        key={i}
        ref={(el) => {
          slotRefs.current[i] = el;
        }}
        className={`lt-slot ${phase === 'drawing' && i === places - 1 - drawn ? 'is-next' : ''}`}
      />
    );
  });

  return createPortal(
    <div className="hud-backdrop z-[90] !p-0 sm:!p-6" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('hud.lottoTitle')}
        className="lt-screen hud-modal relative flex h-full w-full max-w-[1120px] flex-col overflow-hidden sm:h-auto sm:max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <DrawHead
          mode={t('hud.lottoTitle')}
          icon={<DrawIcon kind="lotto" />}
          title={title}
          busy={busy}
          onClose={onClose}
          right={
            <DrawCount live={isLive} value={fmt.format(shownCount)} label={isLive ? t('hud.caseLive') : t('hud.caseLocked')} />
          }
        />

        <div className="lt-body vl-scroll min-h-0 overflow-y-auto">
          <div ref={stageRef} className={`lt-stage ${busy ? 'is-spinning' : ''} ${phase === 'drawing' ? 'is-drawing' : ''}`}>
            <span className="lt-beam lt-beam-l" aria-hidden />
            <span className="lt-beam lt-beam-r" aria-hidden />
            <div ref={wrapRef} className="lt-canvas">
              <canvas ref={canvasRef} className="block h-full w-full" aria-hidden />
            </div>
          </div>

          <div className="lt-panel">
            {showReveal && last ? (
              <div key={results.length} className="lt-reveal">
                <WinnerReveal
                  name={last.name}
                  avatar={avatarOf(last.name)}
                  meta={metaOf(last)}
                  place={totalWinners > 1 ? t('hud.resultPlace', { n: results.length, total: totalWinners }) : undefined}
                />
              </div>
            ) : (
              <>
                <div>
                  <div className="hud-label">{t('hud.ticketCounter')}</div>
                  <div className="lt-slots">{slots}</div>
                </div>
                <div className="lt-ingame">
                  <span className="hud-label">{t('hud.lottoInGame')}</span>
                  <span key={inGame} className="lt-ingame-num hud-num">
                    {fmt.format(inGame)}
                  </span>
                  {mask && <span className="lt-range">{mask}</span>}
                </div>
                {candidates && candidates.length > 0 && (
                  <div className="lt-cands">
                    {candidates.map((c) => {
                      const av = avatarOf(c.name);
                      const seen = chatSeen.current.get(c.name.toLowerCase());
                      const live = !!seen && now - seen < LIVE_MS;
                      return (
                        <span key={c.name} className={`lt-cand ${live ? 'is-live' : ''}`} title={live ? t('hud.lottoInChat') : undefined}>
                          <span className="lt-cand-pic">{av ? <img src={av} alt="" /> : c.name.charAt(0).toUpperCase()}</span>
                          <span className="min-w-0 truncate">{c.name}</span>
                          <span className="lt-cand-num">#{c.ticket}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            {results.length > 1 && (
              <div className="flex flex-wrap justify-center gap-1.5">
                {results.slice(0, -1).map((r, i) => (
                  <span key={`${r.name}-${i}`} className="cs-chip">
                    {i + 1}. {r.name}
                    {r.numbered ? ` · #${r.ticket}` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <footer className="lt-foot">
          {chat.enabled && (
            <>
              {phase === 'armed' && pullOn && (
                <div className="lt-chat is-pull" title={t('hud.lottoPullHint', { n: PULL_TARGET })}>
                  <span className={`lt-chat-dot ${chat.connected ? 'is-on' : ''}`} />
                  <span className="hud-label">{t('hud.lottoPull')}</span>
                  <span className="lt-chat-num hud-num">
                    {Math.min(pullCount, PULL_TARGET)}/{PULL_TARGET}
                  </span>
                  <span className="lt-energy">
                    <i style={{ width: `${Math.round((Math.min(pullCount, PULL_TARGET) / PULL_TARGET) * 100)}%` }} />
                  </span>
                </div>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={pullOn}
                title={t('hud.lottoPullHint', { n: PULL_TARGET })}
                onClick={() => {
                  hudSound.click();
                  setPullOn((on) => {
                    const next = !on;
                    try {
                      localStorage.setItem(PULL_KEY, next ? 'on' : 'off');
                    } catch {
                      /* ignore */
                    }
                    return next;
                  });
                }}
                className={`lt-toggle ${pullOn ? 'is-on' : ''}`}
              >
                <i />
                {t('hud.lottoPull')}
              </button>
            </>
          )}
          <span className="flex-1" />
          {(phase === 'ready' || phase === 'armed' || phase === 'revealed') && (
            <SpinSecondsField storageKey={SPIN_KEY} fallback={5} label={t('hud.lottoBallTime')} disabled={busy} onChange={setSpinSec} />
          )}
          {phase === 'done' ? (
            <div className="lt-foot-actions">
              <button type="button" onClick={() => setResultOpen(true)} className="hud-btn hud-btn-ghost h-14 px-6 text-[16px]">
                {t('hud.resultShow')}
              </button>
              <button type="button" onClick={onDone} className="hud-btn h-14 px-10 text-[20px]">
                {doneLabel}
              </button>
            </div>
          ) : phase === 'revealed' ? (
            <button
              type="button"
              onClick={() => {
                hudSound.click();
                launch(indexRef.current + 1);
              }}
              className="hud-btn h-14 px-8 text-[18px]"
            >
              {t('hud.lottoNextWinner', { n: indexRef.current + 2, total: totalWinners })}
            </button>
          ) : phase === 'armed' || phase === 'drawing' ? (
            <button type="button" disabled={phase === 'drawing'} onClick={drawBall} className="hud-btn h-14 px-10 text-[20px]">
              {phase === 'drawing' ? t('hud.lottoSpinning') : t('hud.lottoDraw', { n: drawn + 1, total: turn?.digits.length ?? 1 })}
            </button>
          ) : confirmEarly ? (
            <>
              <p className="max-w-[260px] text-[13px] text-haze">{t('hud.plinkoEarly')}</p>
              <button type="button" onClick={() => setConfirmEarly(false)} className="hud-btn hud-btn-ghost h-12 px-4 text-[15px]">
                {t('common.cancel')}
              </button>
              <button type="button" onClick={start} className="hud-btn h-12 px-6 text-[16px]">
                {t('hud.lottoStart')}
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy || liveTotal === 0}
              onClick={() => {
                hudSound.click();
                if (timerRunning) setConfirmEarly(true);
                else start();
              }}
              className="hud-btn h-14 px-10 text-[20px]"
            >
              {phase === 'waiting' ? t('hud.lottoWarmup') : t('hud.lottoStart')}
            </button>
          )}
        </footer>

        {resultOpen && (
          <DrawResult
            mode={t('hud.lottoTitle')}
            icon={<DrawIcon kind="lotto" />}
            winners={results.map((r) => ({ name: r.name, avatar: avatarOf(r.name), meta: metaOf(r) }))}
            extra={frozen > 0 ? t('hud.resultAmong', { n: fmt.format(frozen) }) : undefined}
            doneLabel={doneLabel}
            onDone={onDone}
            onBack={() => setResultOpen(false)}
            onClose={onClose}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
