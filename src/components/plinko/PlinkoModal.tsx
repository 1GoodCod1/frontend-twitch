import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { hudSound } from '../../utils/hudSound';
import { getAvatar, requestAvatars, useAvatarsVersion } from '../../utils/twitchAvatars';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { WinnerStack } from '../WinnerReveal';
import { DrawCount, DrawHead, DrawIcon, DrawResult } from '../draw/DrawResult';
import { useResultDelay } from '../draw/useResultDelay';

/**
 * Plinko:
 *  1) «Начать» — сервер честно выбирает победителей;
 *  2) лента участников (как открытие кейса) по очереди останавливается на 5 финалистах — они падают в ячейки;
 *  3) стример бросает шарики в пирамиде; каждый шарик падает в ячейку очередного победителя.
 * Доска — показ результата сервера. Общий для панели стримера и публичного отбора.
 */

/* ---------- Пирамида ---------- */
const ROWS = 9;
const BINS = 5;
const W = 660;
const GAP = W / 12;
const TOP = 60;
const GAP_Y = 33;
const LAST_ROW_Y = TOP + (ROWS - 1) * GAP_Y;
const BIN_TOP = LAST_ROW_Y + 26;
const BIN_H = 84;
const H = BIN_TOP + BIN_H + 8;
const BALL_R = 9;
const TRAIL = 6;

/* ---------- Лента ---------- */
const CARD_W = 128;
const CARD_STEP = CARD_W + 6;
const REEL_LEN = 40;
const REEL_STOP = 33;
const REEL_MS = [2300, 1650, 1350, 1150, 1000];

type Phase = 'ready' | 'waiting' | 'reel' | 'armed' | 'dropping' | 'done';
type Pt = { x: number; y: number };

function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Штырёк c (0..r+2) в ряду r. */
function peg(r: number, c: number): Pt {
  return { x: W / 2 + (c - (r + 2) / 2) * GAP, y: TOP + r * GAP_Y };
}

function binCenter(k: number) {
  return W / 2 + (2 * k - 4) * GAP;
}

/** Путь в ячейку k: итоговая позиция 2k или 2k+1 из ROWS отскоков. */
function buildPath(k: number) {
  const end = 2 * k + randomInt(2);
  const moves = shuffle([...Array(end).fill(1), ...Array(ROWS - end).fill(0)]);
  const pts: Pt[] = [{ x: W / 2, y: TOP - 30 }];
  const pegs: Pt[] = [];
  const keys: string[] = [];
  let pos = 0;
  for (let r = 0; r < ROWS; r++) {
    const p = peg(r, pos + 1);
    pegs.push(p);
    keys.push(`${r}-${pos + 1}`);
    pts.push({ x: p.x, y: p.y - BALL_R - 3 });
    pos += moves[r];
  }
  const xEnd = W / 2 + (pos - 4.5) * GAP;
  pts.push({ x: xEnd, y: BIN_TOP + BIN_H - BALL_R - 6 });
  return { pts, pegs, keys };
}

function avatarOf(name: string, size: 50 | 70 | 150 = 70) {
  const url = getAvatar(name);
  return url ? getTwitchAvatarUrl(url, size) || url : undefined;
}

/** Искры при попадании в ячейку победителя */
const SPARKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  const d = 30 + (i % 3) * 10;
  return { dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.8, r: 2 + (i % 2) };
});

function easeOutBounce(u: number) {
  const n = 7.5625;
  const d = 2.75;
  if (u < 1 / d) return n * u * u;
  if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75;
  if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375;
  return n * (u -= 2.625 / d) * u + 0.984375;
}

function short(name: string, max = 12) {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name;
}

export function PlinkoModal({
  title,
  winnerNicks,
  names,
  loadNames,
  total,
  timerRunning = false,
  doneLabel,
  onDrop,
  onDone,
  onClose,
}: {
  title?: string;
  /** Ники победителей от сервера (по порядку); null — ещё не выбраны */
  winnerNicks: string[] | null;
  /** Ники участников, если уже есть (публичный отбор отдаёт их вместе с итогом) */
  names?: string[] | null;
  /** Или загрузить ники при открытии (панель стримера) */
  loadNames?: () => Promise<string[]>;
  /** Всего участников — для подписи */
  total?: number;
  /** Таймер ещё идёт — перед стартом спросим подтверждение */
  timerRunning?: boolean;
  doneLabel: string;
  /** Запросить выбор у сервера; false — не вышло */
  onDrop: () => Promise<boolean>;
  onDone: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [phase, setPhase] = useState<Phase>('ready');
  const [loaded, setLoaded] = useState<string[]>([]);
  /** Финалисты в порядке выпадения = ячейки слева направо */
  const [finalists, setFinalists] = useState<string[]>([]);
  const [filledBins, setFilledBins] = useState(0);
  /** Ячейки победителей в порядке победителей */
  const [winBins, setWinBins] = useState<number[]>([]);
  const [landed, setLanded] = useState(0);
  const [flashBin, setFlashBin] = useState<number | null>(null);
  const [reelItems, setReelItems] = useState<string[]>([]);
  const [reelPick, setReelPick] = useState(0);
  const [reelWin, setReelWin] = useState(false);
  const [confirmEarly, setConfirmEarly] = useState(false);

  const reelBoxRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<SVGCircleElement>(null);
  const trailRefs = useRef<(SVGCircleElement | null)[]>([]);
  const rippleRef = useRef<SVGCircleElement>(null);
  const rafRef = useRef(0);
  const timers = useRef<number[]>([]);
  const pegRefs = useRef(new Map<string, SVGCircleElement>());
  useAvatarsVersion();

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

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      timers.current.forEach((id) => window.clearTimeout(id));
    },
    [],
  );

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const start = () => {
    setConfirmEarly(false);
    setPhase('waiting');
    void onDrop().then((ok) => {
      if (!ok) setPhase('ready');
    });
  };

  /* ---------- Победители пришли: собираем финалистов и запускаем ленту ---------- */
  const winnersKey = winnerNicks?.join('|') ?? '';
  useEffect(() => {
    if (phase !== 'waiting' || !winnerNicks || winnerNicks.length === 0) return;
    const winners = winnerNicks.slice(0, BINS);
    const winLower = new Set(winners.map((n) => n.toLowerCase()));
    const pool = [...new Set([...(names ?? []), ...loaded])].filter((n) => n && !winLower.has(n.toLowerCase()));
    const others = shuffle(pool).slice(0, BINS - winners.length);
    const order = shuffle([...winners, ...others]);
    setFinalists(order);
    setWinBins(winners.map((w) => order.indexOf(w)));
    setFilledBins(0);
    setLanded(0);
    setReelPick(0);
    setPhase('reel');
  }, [phase, winnersKey]);

  /* Ник-пул для ленты: все известные участники + финалисты */
  const reelPool = (() => {
    const base = [...new Set([...(names ?? []), ...loaded, ...finalists])].filter(Boolean);
    return base.length > 0 ? base : ['?'];
  })();

  /* Аватарки для ленты и капсул */
  const avatarKey = [...finalists, ...reelPool.slice(0, 100)].join('|');
  useEffect(() => {
    requestAvatars([...finalists, ...reelPool.slice(0, 100)]);
  }, [avatarKey]);

  /* ---------- Одна остановка ленты ---------- */
  useLayoutEffect(() => {
    if (phase !== 'reel' || reelPick >= finalists.length) return;
    const target = finalists[reelPick];
    const items = Array.from({ length: REEL_LEN }, () => reelPool[randomInt(reelPool.length)]);
    items[REEL_STOP] = target;
    setReelItems(items);
    setReelWin(false);
  }, [phase, reelPick, finalists]);

  useLayoutEffect(() => {
    if (phase !== 'reel' || reelItems.length === 0 || reelPick >= finalists.length) return;
    const strip = stripRef.current;
    const box = reelBoxRef.current;
    if (!strip || !box) return;
    const boxW = box.clientWidth;
    const jitter = (randomInt(1000) / 1000 - 0.5) * (CARD_W - 30);
    const offset = REEL_STOP * CARD_STEP + CARD_W / 2 - boxW / 2 + jitter;
    const dur = REEL_MS[Math.min(reelPick, REEL_MS.length - 1)];

    strip.style.transition = 'none';
    strip.style.transform = 'translateX(0px)';
    void strip.offsetWidth;
    strip.style.transition = `transform ${dur}ms cubic-bezier(0.1, 0.72, 0.12, 1)`;
    strip.style.transform = `translateX(${-offset}px)`;

    // Тик на каждой карточке под маркером
    let lastIdx = -1;
    const t0 = performance.now();
    const loop = () => {
      const m = new DOMMatrix(getComputedStyle(strip).transform);
      const idx = Math.floor((-m.m41 + boxW / 2) / CARD_STEP);
      if (idx !== lastIdx) {
        if (lastIdx !== -1) hudSound.tick(false);
        lastIdx = idx;
      }
      if (performance.now() - t0 < dur) rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    later(() => {
      setReelWin(true);
      setFilledBins(reelPick + 1);
      hudSound.select();
      later(() => {
        if (reelPick + 1 >= finalists.length) {
          setPhase('armed');
        } else {
          setReelPick(reelPick + 1);
        }
      }, 520);
    }, dur + 60);
  }, [reelItems]);

  /* ---------- Шарик ---------- */
  const dropBall = () => {
    if (phase !== 'armed') return;
    const bin = winBins[landed];
    if (bin == null) return;
    const { pts, pegs, keys } = buildPath(bin);
    // Прошлый светящийся путь гаснет — новый шарик рисует свой
    pegRefs.current.forEach((el) => el.classList.remove('is-lit', 'is-hit'));
    setPhase('dropping');
    hudSound.click();

    // Длительности: падение сверху, отскоки всё быстрее (гравитация), финальное падение с отскоком
    const durs = pts.slice(1).map((_, i) => (i === 0 ? 320 : i === pts.length - 2 ? 520 : Math.max(140, 255 - i * 13)));
    const starts: number[] = [];
    durs.reduce((acc, d) => (starts.push(acc), acc + d), 0);
    const totalMs = starts[starts.length - 1] + durs[durs.length - 1];
    const history: Pt[] = [];
    let lastSeg = -1;
    const t0 = performance.now();

    const place = (el: SVGCircleElement | null, p: Pt) => {
      if (!el) return;
      el.setAttribute('cx', p.x.toFixed(1));
      el.setAttribute('cy', p.y.toFixed(1));
    };

    const loop = (now: number) => {
      const el = Math.min(now - t0, totalMs);
      let seg = durs.length - 1;
      for (let i = 0; i < starts.length; i++) {
        if (el < starts[i] + durs[i]) {
          seg = i;
          break;
        }
      }
      const u = Math.min(1, (el - starts[seg]) / durs[seg]);
      const a = pts[seg];
      const b = pts[seg + 1];
      let p: Pt;
      if (seg === 0) {
        p = { x: a.x, y: a.y + (b.y - a.y) * u * u };
      } else if (seg === durs.length - 1) {
        p = { x: a.x + (b.x - a.x) * Math.min(1, u * 1.6), y: a.y + (b.y - a.y) * easeOutBounce(u) };
      } else {
        const bounce = Math.max(6, 16 - seg);
        p = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u * u - bounce * 4 * u * (1 - u) };
      }
      place(ballRef.current, p);
      history.unshift(p);
      if (history.length > TRAIL * 2 + 2) history.pop();
      trailRefs.current.forEach((tr, i) => {
        const hp = history[(i + 1) * 2];
        if (tr && hp) {
          place(tr, hp);
          tr.setAttribute('opacity', (0.35 - i * 0.055).toFixed(2));
        }
      });

      // Удар о штырёк: кольцо + тик
      if (seg !== lastSeg) {
        if (seg >= 1 && seg <= ROWS) {
          const hit = pegs[seg - 1];
          const pegEl = pegRefs.current.get(keys[seg - 1]);
          if (pegEl) {
            pegEl.classList.remove('is-hit');
            void pegEl.getBoundingClientRect();
            pegEl.classList.add('is-hit', 'is-lit');
          }
          const ring = rippleRef.current;
          if (ring) {
            place(ring, hit);
            ring.classList.remove('plinko-ripple');
            void ring.getBoundingClientRect();
            ring.classList.add('plinko-ripple');
          }
          hudSound.tick(false);
        }
        lastSeg = seg;
      }

      if (el < totalMs) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      trailRefs.current.forEach((tr) => tr?.setAttribute('opacity', '0'));
      const next = landed + 1;
      setLanded(next);
      setFlashBin(bin);
      if (next >= winBins.length) {
        setPhase('done');
        hudSound.win();
      } else {
        setPhase('armed');
        hudSound.select();
      }
    };
    rafRef.current = requestAnimationFrame(loop);
  };

  /* Шарик в исходной точке, когда можно бросать */
  useEffect(() => {
    if (phase === 'armed' || phase === 'ready' || phase === 'waiting' || phase === 'reel') {
      ballRef.current?.setAttribute('cx', String(W / 2));
      ballRef.current?.setAttribute('cy', String(TOP - 30));
    }
  }, [phase]);

  const busy = phase === 'waiting' || phase === 'reel' || phase === 'dropping';
  const won = (winnerNicks ?? []).slice(0, landed);
  const ballsTotal = winBins.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const fmt = new Intl.NumberFormat(i18n.language);
  const showTotal = typeof total === 'number' && total > 0;
  const [resultOpen, setResultOpen] = useResultDelay(phase === 'done', 1100);

  const leftRail = `M ${peg(0, 0).x - GAP * 0.75} ${TOP - 16} L ${peg(ROWS - 1, 0).x - GAP * 0.75} ${LAST_ROW_Y + 12}`;
  const rightRail = `M ${peg(0, 2).x + GAP * 0.75} ${TOP - 16} L ${peg(ROWS - 1, ROWS + 1).x + GAP * 0.75} ${LAST_ROW_Y + 12}`;
  const armed = phase === 'armed';

  return createPortal(
    <div className="hud-backdrop z-[90] !p-0 sm:!p-6" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Plinko"
        className="pk-screen hud-modal relative flex h-full w-full max-w-[740px] flex-col overflow-hidden sm:h-auto sm:max-h-[96vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <DrawHead
          mode="Plinko"
          icon={<DrawIcon kind="plinko" />}
          title={title}
          busy={busy}
          onClose={onClose}
          right={
            showTotal ? (
              <DrawCount live={phase === 'ready'} value={fmt.format(total)} label={phase === 'ready' ? t('hud.caseLive') : t('hud.caseLocked')} />
            ) : undefined
          }
        />

        {/* Лента отбора финалистов */}
        <div ref={reelBoxRef} className={`pk-reel ${phase === 'reel' ? 'is-live' : ''}`}>
          <div ref={stripRef} className="absolute inset-y-0 left-0 flex items-center gap-[6px] will-change-transform">
            {(reelItems.length ? reelItems : reelPool.slice(0, 12)).map((n, i) => {
              const av = avatarOf(n, 50);
              return (
                <div
                  key={i}
                  style={{ width: CARD_W }}
                  className={`pk-chip ${reelWin && i === REEL_STOP ? 'plinko-card-win' : ''}`}
                >
                  {av ? <img src={av} alt="" draggable={false} /> : <i>{n.charAt(0).toUpperCase()}</i>}
                  <span className="truncate">{n}</span>
                </div>
              );
            })}
          </div>
          <div className="pk-reel-fade pk-reel-fade-l" />
          <div className="pk-reel-fade pk-reel-fade-r" />
          <div className="pk-reel-marker" />
        </div>

        {/* Автомат */}
        <div className="pk-board min-h-0">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto max-h-[56vh] w-full">
            <defs>
              <radialGradient id="pk-ball" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#fff" />
                <stop offset="35%" stopColor="var(--color-kick)" />
                <stop offset="100%" stopColor="var(--stv-accent-deep, var(--color-kick))" />
              </radialGradient>
              <linearGradient id="pk-rail" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-kick)" stopOpacity="0" />
                <stop offset="30%" stopColor="var(--color-kick)" stopOpacity="0.9" />
                <stop offset="100%" stopColor="var(--color-kick)" stopOpacity="0.15" />
              </linearGradient>
              <linearGradient id="pk-pod" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(255,255,255,0.07)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.01)" />
              </linearGradient>
              <filter id="pk-glow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="3" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              {Array.from({ length: BINS }, (_, k) => (
                <clipPath key={k} id={`pk-clip-${k}`}>
                  <circle cx={binCenter(k)} cy={BIN_TOP + 30} r={18} />
                </clipPath>
              ))}
            </defs>

            {/* Неоновые борта и пусковая воронка */}
            <path d={leftRail} className="pk-rail" />
            <path d={rightRail} className="pk-rail" />
            <path
              d={`M ${W / 2 - 40} 4 L ${W / 2 - 14} ${TOP - 18} M ${W / 2 + 40} 4 L ${W / 2 + 14} ${TOP - 18}`}
              className={`pk-chute ${armed ? 'is-armed' : ''}`}
            />

            {Array.from({ length: ROWS }, (_, r) =>
              Array.from({ length: r + 3 }, (_, c) => {
                const p = peg(r, c);
                return (
                  <circle
                    key={`${r}-${c}`}
                    ref={(el) => {
                      if (el) pegRefs.current.set(`${r}-${c}`, el);
                      else pegRefs.current.delete(`${r}-${c}`);
                    }}
                    cx={p.x}
                    cy={p.y}
                    r={3.6}
                    className="pk-peg"
                  />
                );
              }),
            )}
            <circle ref={rippleRef} r={4} fill="none" stroke="var(--color-kick)" strokeWidth={2} opacity={0} />

            {/* Капсулы финалистов */}
            {Array.from({ length: BINS }, (_, k) => {
              const cx = binCenter(k);
              const name = finalists[k];
              const shown = k < filledBins && !!name;
              const order = winBins.indexOf(k);
              const isWon = order >= 0 && order < landed;
              const av = shown ? avatarOf(name) : undefined;
              const podW = GAP * 2 - 10;
              return (
                <g
                  key={`${k}-${shown ? name : ''}-${isWon}`}
                  className={`pk-pod ${shown ? 'is-shown' : ''} ${isWon ? 'is-won' : ''} ${flashBin === k && isWon ? 'plinko-bin-flash' : ''}`}
                >
                  <rect x={cx - podW / 2} y={BIN_TOP} width={podW} height={BIN_H} rx={14} className="pk-pod-shell" />
                  <g className={shown ? 'plinko-drop-in' : ''}>
                    {av ? (
                      <image
                        href={av}
                        x={cx - 18}
                        y={BIN_TOP + 12}
                        width={36}
                        height={36}
                        clipPath={`url(#pk-clip-${k})`}
                        preserveAspectRatio="xMidYMid slice"
                      />
                    ) : (
                      <text
                        x={cx}
                        y={BIN_TOP + 30}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="pk-pod-letter"
                      >
                        {shown ? name.charAt(0).toUpperCase() : '?'}
                      </text>
                    )}
                    <circle cx={cx} cy={BIN_TOP + 30} r={18} className="pk-pod-ring" />
                    {shown && (
                      <text x={cx} y={BIN_TOP + 67} textAnchor="middle" dominantBaseline="central" className="pk-pod-name">
                        {short(name, 11)}
                      </text>
                    )}
                  </g>
                  {isWon && (
                    <g>
                      <rect x={cx - 22} y={BIN_TOP - 10} width={44} height={20} rx={10} className="pk-badge" />
                      <text x={cx} y={BIN_TOP} textAnchor="middle" dominantBaseline="central" className="pk-badge-text">
                        ★ {order + 1}
                      </text>
                    </g>
                  )}
                  {flashBin === k && isWon && (
                    <g key={`burst-${landed}`}>
                      {SPARKS.map((sp, i) => (
                        <circle
                          key={i}
                          cx={cx}
                          cy={BIN_TOP + 30}
                          r={sp.r}
                          className="pk-spark"
                          style={{ ['--dx' as string]: `${sp.dx}px`, ['--dy' as string]: `${sp.dy}px` }}
                        />
                      ))}
                    </g>
                  )}
                </g>
              );
            })}

            {Array.from({ length: TRAIL }, (_, i) => (
              <circle
                key={i}
                ref={(el) => {
                  trailRefs.current[i] = el;
                }}
                r={BALL_R - 1 - i}
                fill="var(--color-kick)"
                opacity={0}
                filter="url(#pk-glow)"
              />
            ))}
            {phase !== 'done' && (
              <circle
                ref={ballRef}
                cx={W / 2}
                cy={TOP - 30}
                r={BALL_R}
                fill="url(#pk-ball)"
                className={`pk-ball ${armed ? 'is-armed' : ''}`}
                opacity={armed || phase === 'dropping' ? 1 : 0.45}
              />
            )}
          </svg>
        </div>

        {/* Управление */}
        <div className="pk-foot">
          {phase === 'done' ? (
            <div className="hud-in dr-foot">
              <div className="pk-won min-w-0 flex-1">
                <WinnerStack names={won} avatarOf={(n) => avatarOf(n)} />
                <div className="pk-won-names">{won.join(' · ')}</div>
              </div>
              <button type="button" onClick={() => setResultOpen(true)} className="hud-btn hud-btn-ghost h-12 shrink-0 px-5 text-[15px]">
                {t('hud.resultShow')}
              </button>
              <button type="button" onClick={onDone} className="hud-btn h-12 shrink-0 px-6 text-[16px]">
                {doneLabel}
              </button>
            </div>
          ) : confirmEarly ? (
            <div className="hud-in flex items-center gap-3">
              <p className="min-w-0 flex-1 text-[14px] text-haze">{t('hud.plinkoEarly')}</p>
              <button type="button" onClick={() => setConfirmEarly(false)} className="hud-btn hud-btn-ghost h-12 px-4 text-[15px]">
                {t('common.cancel')}
              </button>
              <button type="button" onClick={start} className="hud-btn h-12 px-5 text-[15px]">
                {t('hud.plinkoStart')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {won.length > 0 && (
                <div className="pk-won min-w-0 flex-1">
                  <WinnerStack names={won} avatarOf={(n) => avatarOf(n)} />
                  <div className="pk-won-names">{won.join(' · ')}</div>
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (phase === 'armed') {
                    dropBall();
                    return;
                  }
                  hudSound.click();
                  if (timerRunning) setConfirmEarly(true);
                  else start();
                }}
                className={`hud-btn h-14 text-[20px] ${won.length > 0 ? 'shrink-0 px-8' : 'w-full'}`}
              >
                {phase === 'ready'
                  ? t('hud.plinkoStart')
                  : phase === 'waiting'
                    ? t('hud.plinkoPicking')
                    : phase === 'reel'
                      ? t('hud.plinkoReel', { n: Math.min(reelPick + 1, finalists.length), total: finalists.length })
                      : phase === 'dropping'
                        ? t('hud.plinkoFalling')
                        : ballsTotal > 1
                          ? t('hud.plinkoDropN', { n: landed + 1, total: ballsTotal })
                          : t('hud.plinkoDrop')}
              </button>
            </div>
          )}
        </div>

        {resultOpen && (
          <DrawResult
            mode="Plinko"
            icon={<DrawIcon kind="plinko" />}
            winners={won.map((n) => ({ name: n, avatar: avatarOf(n, 150) }))}
            extra={showTotal ? t('hud.resultAmong', { n: fmt.format(total) }) : undefined}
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
