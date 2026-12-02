import { memo, useEffect, useRef, type ReactNode } from 'react';

/*
 * Барабан-«галактика»: участники — звёзды на трёх спиральных рукавах,
 * связанные линиями-созвездиями (в духе фона сайта).
 *
 * Набор: звезда влетает с обода по спирали со шлейфом, приземляется со
 * вспышкой и искрами; луч-сканер подсвечивает звёзды; поток входов качает
 * «энергию» ядра и обода.
 * Розыгрыш: галактику затягивает к центру, вихрь со шлейфами, ударные волны,
 * разлёт с отскоком и «избранная» звезда под указателем с лучом и салютом.
 *
 * Производительность: один <canvas>, ≤ MAX_STARS звёзд и ≤ MAX_SPARKS искр,
 * однотипные фигуры рисуются одним path. React не перерисовывается на
 * каждого участника — данные уходят в цикл анимации через ref.
 */

const MAX_STARS = 160;
const MAX_SPARKS = 360;
const ARMS = 3;
const R_MIN = 0.53;
const R_MAX = 0.88;
const R_ENTRY = 0.93;
const TWIST = 4.6;
const LINK_DIST = 0.2;
const ARRIVE_MS = 950;
const FLARE_MS = 650;
const WINNER_HOLD_MS = 4500;

/** Длительность вращения барабана перед показом победителя. */
export const DRUM_SPIN_MS = 3600;

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Детерминированный шум 0..1 — звёзды стоят на своих местах между кадрами. */
const noise = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

const easeOut3 = (k: number) => 1 - Math.pow(1 - k, 3);
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

interface Star {
  rFrac: number;
  base: number;
  size: number;
  tone: 0 | 1 | 2; // 0 — акцент, 1 — светлая, 2 — мятная
  phase: number;
}

const STARS: Star[] = Array.from({ length: MAX_STARS }, (_, i) => {
  const arm = i % ARMS;
  const rFrac = R_MIN + (R_MAX - R_MIN) * Math.sqrt(noise(i));
  return {
    rFrac,
    base: (arm * Math.PI * 2) / ARMS + (rFrac - R_MIN) * TWIST + (noise(i + 500) - 0.5) * 0.55,
    size: 1.1 + noise(i + 1000) * 2.2,
    tone: i % 7 === 3 ? 1 : i % 11 === 5 ? 2 : 0,
    phase: noise(i + 2000) * Math.PI * 2,
  };
});

/** Соседняя звезда того же рукава — для линий созвездия. */
const LINK_TO = STARS.map((_, i) => (i >= ARMS ? i - ARMS : -1));

/** Скорость вращения при розыгрыше: быстрый разгон, долгое торможение. */
function spinBoost(t: number): number {
  if (t <= 0 || t >= 1) return 1;
  if (t < 0.12) return 1 + 18 * easeOut3(t / 0.12);
  return 1 + 18 * Math.pow(1 - (t - 0.12) / 0.88, 2.4);
}

/** Сжатие к центру при розыгрыше (0 — норма, 1 — максимум) + отскок в конце. */
function spinRadius(t: number): number {
  if (t <= 0 || t >= 1) return 1;
  if (t < 0.15) return 1 - 0.26 * easeInOut(t / 0.15);
  if (t < 0.78) return 0.74;
  const k = (t - 0.78) / 0.22;
  return 0.74 + 0.26 * easeOut3(k) + 0.07 * Math.sin(k * Math.PI);
}

function readColors() {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => s.getPropertyValue(name).trim() || fallback;
  return {
    kick: v('--color-kick', '#ff8a33'),
    mist: v('--color-mist', '#f4f6f8'),
    mint: v('--color-mint', '#22c55e'),
    canvas: v('--color-canvas', '#1b1b1b'),
  };
}

/* ── Неподвижная разметка поверх холста ───────────────────────────────── */

const Scale = memo(function Scale() {
  return (
    <>
      <circle cx={300} cy={300} r={296} fill="none" stroke="var(--color-line)" strokeWidth={1} />
      {Array.from({ length: 72 }, (_, i) => (
        <rect
          key={i}
          x={i % 6 === 0 ? 298.75 : 299.4}
          y={4}
          width={i % 6 === 0 ? 2.5 : 1.2}
          height={i % 6 === 0 ? 12 : 6}
          fill={i % 6 === 0 ? 'var(--color-shade)' : 'var(--color-line)'}
          transform={`rotate(${i * 5} 300 300)`}
        />
      ))}
    </>
  );
});

interface DrumWheelProps {
  /** Сколько участников вошло. */
  count: number;
  /** Угол барабана (оставлен для совместимости — вращение считает сам холст). */
  rotation: number;
  spinning: boolean;
  /** Доля оставшегося времени набора 0..1; null — без таймера. */
  timerFraction: number | null;
  /** Регистраций в секунду — чуть ускоряет вращение при потоке. */
  perSec?: number;
  /** Превью на экране настроек. */
  preview?: boolean;
  className?: string;
  children?: ReactNode;
}

const RIM_R = 282;
const TIMER_R = 150;
const TIMER_LEN = 2 * Math.PI * TIMER_R;

export function DrumWheel({
  count,
  spinning,
  timerFraction,
  perSec = 0,
  preview = false,
  className = '',
  children,
}: DrumWheelProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ count, spinning, perSec, preview });
  live.current = { count, spinning, perSec, preview };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = prefersReducedMotion();
    let colors = readColors();
    let colorsAt = performance.now();
    let size = 0;
    let dpr = 1;

    const resize = () => {
      size = wrap.clientWidth;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // ── Состояние ─────────────────────────────────────────────────────
    let theta = 0;
    let last = performance.now();
    let spinStart = -1;
    let wasSpinning = false;
    let shown = 0;
    let lastCount = live.current.count;
    let energy = 0;
    let winnerIdx = -1;
    let winnerAt = -1e9;
    let nextWave = 0;
    const waves: number[] = [];

    const born = new Float64Array(MAX_STARS).fill(-1e9);
    const flare = new Float64Array(MAX_STARS).fill(-1e9);
    const landed = new Uint8Array(MAX_STARS);
    const px = new Float32Array(MAX_STARS);
    const py = new Float32Array(MAX_STARS);
    const pa = new Float32Array(MAX_STARS);

    const sx = new Float32Array(MAX_SPARKS);
    const sy = new Float32Array(MAX_SPARKS);
    const svx = new Float32Array(MAX_SPARKS);
    const svy = new Float32Array(MAX_SPARKS);
    const slife = new Float32Array(MAX_SPARKS);
    const stone = new Uint8Array(MAX_SPARKS);
    let sparkHead = 0;

    const spawnSparks = (x: number, y: number, n: number, speed: number, tone: number) => {
      for (let k = 0; k < n; k++) {
        const i = sparkHead;
        sparkHead = (sparkHead + 1) % MAX_SPARKS;
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.6);
        sx[i] = x;
        sy[i] = y;
        svx[i] = Math.cos(a) * v;
        svy[i] = Math.sin(a) * v;
        slife[i] = 0.5 + Math.random() * 0.5;
        stone[i] = tone;
      }
    };

    let raf = 0;

    const frame = (now: number) => {
      const st = live.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (now - colorsAt > 2000) {
        colors = readColors();
        colorsAt = now;
      }

      const W = size * dpr;
      const cx = W / 2;
      const R = W / 2;
      const unit = (size / 600) * dpr;

      // ── Приход участников ───────────────────────────────────────────
      const target = st.preview ? 36 : Math.min(MAX_STARS, Math.max(0, st.count));
      if (target < shown) {
        for (let i = target; i < shown; i++) landed[i] = 0;
        shown = target;
      }
      if (target > shown) {
        const batch = target - shown;
        const step = batch > 1 ? Math.min(45, 1400 / batch) : 0; // волна при загрузке
        for (let k = 0; shown < target; k++) {
          born[shown] = now + k * step;
          landed[shown] = 0;
          shown++;
        }
        energy = Math.min(1, energy + 0.07 * Math.min(batch, 6));
      }
      if (!st.preview && st.count > lastCount && st.count > MAX_STARS) {
        const extra = Math.min(4, st.count - lastCount);
        for (let k = 0; k < extra; k++) flare[Math.floor(Math.random() * MAX_STARS)] = now;
        energy = Math.min(1, energy + 0.05 * extra);
      }
      lastCount = st.count;
      energy *= Math.exp(-dt * 1.6);

      // ── Розыгрыш ────────────────────────────────────────────────────
      if (st.spinning && !wasSpinning) {
        spinStart = now;
        winnerIdx = -1;
        nextWave = now;
      }
      const spinT = st.spinning && spinStart >= 0 ? (now - spinStart) / DRUM_SPIN_MS : 1;
      const boost = st.spinning ? spinBoost(spinT) : 1;
      const radScale = st.spinning ? spinRadius(spinT) : 1;

      if (!reduce) theta += dt * 0.16 * (1 + Math.min(st.perSec, 20) / 25) * boost;

      // Позиции
      for (let i = 0; i < shown; i++) {
        const s = STARS[i];
        const age = now - born[i];
        let a = s.base + theta * (0.62 / s.rFrac);
        let r = s.rFrac * radScale;
        if (age < ARRIVE_MS) {
          const e = easeOut3(Math.max(0, age) / ARRIVE_MS);
          r = R_ENTRY + (r - R_ENTRY) * e;
          a -= 1.6 * (1 - e);
        }
        pa[i] = a;
        px[i] = cx + Math.cos(a) * r * R;
        py[i] = cx + Math.sin(a) * r * R;
        if (age >= ARRIVE_MS && !landed[i]) {
          landed[i] = 1;
          flare[i] = now;
          if (batchSafe()) spawnSparks(px[i], py[i], 5, 70 * unit, STARS[i].tone);
        }
      }

      // Конец розыгрыша — «избранная» звезда под указателем
      if (wasSpinning && !st.spinning && shown > 0) {
        let best = 0;
        let bestD = Infinity;
        for (let i = 0; i < shown; i++) {
          let d = Math.abs(((pa[i] + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2));
          if (d > Math.PI) d = Math.PI * 2 - d;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        winnerIdx = best;
        winnerAt = now;
        spawnSparks(px[best], py[best], 60, 260 * unit, 1);
        spawnSparks(px[best], py[best], 40, 180 * unit, 0);
      }
      wasSpinning = st.spinning;

      // Ударные волны во время вихря
      if (st.spinning && !reduce && now >= nextWave) {
        waves.push(now);
        nextWave = now + 520;
      }
      while (waves.length && now - waves[0] > 900) waves.shift();

      // ── Отрисовка ───────────────────────────────────────────────────
      ctx.clearRect(0, 0, W, W);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cx, R * 0.94, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = colors.canvas;
      ctx.fillRect(0, 0, W, W);

      // Ядро: дышит от энергии, ярче при вихре
      const core = ctx.createRadialGradient(cx, cx, R * 0.25, cx, cx, R * 0.94);
      core.addColorStop(0, colors.kick);
      core.addColorStop(1, 'transparent');
      ctx.globalAlpha = st.spinning ? 0.2 : 0.05 + energy * 0.14;
      ctx.fillStyle = core;
      ctx.fillRect(0, 0, W, W);

      // Луч-сканер (не во время вихря)
      const sweep = (now * 0.0009) % (Math.PI * 2);
      if (!st.spinning && !reduce && shown > 0 && 'createConicGradient' in ctx) {
        const g = ctx.createConicGradient(sweep - 0.7, cx, cx);
        g.addColorStop(0, 'transparent');
        g.addColorStop(0.1, colors.kick);
        g.addColorStop(0.1001, 'transparent');
        ctx.globalAlpha = 0.09;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx, cx);
        ctx.arc(cx, cx, R * 0.94, sweep - 0.7, sweep);
        ctx.closePath();
        ctx.fill();
      }

      // Ударные волны
      ctx.strokeStyle = colors.kick;
      for (const w of waves) {
        const k = (now - w) / 900;
        ctx.globalAlpha = 0.45 * (1 - k);
        ctx.lineWidth = (10 - 8 * k) * unit;
        ctx.beginPath();
        ctx.arc(cx, cx, R * (0.45 + 0.5 * easeOut3(k)), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Энергия на ободе
      if (energy > 0.02 || st.spinning) {
        ctx.globalAlpha = st.spinning ? 0.5 : energy * 0.6;
        ctx.lineWidth = 3 * unit;
        ctx.beginPath();
        ctx.arc(cx, cx, R * 0.92, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Шлейфы: при вихре — дуги по орбите, при прилёте — хвост кометы
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1, 1.8 * unit);
      ctx.beginPath();
      let trails = false;
      for (let i = 0; i < shown; i++) {
        const s = STARS[i];
        const age = now - born[i];
        if (age < 0) continue;
        const rr = Math.hypot(px[i] - cx, py[i] - cx);
        if (age < ARRIVE_MS) {
          ctx.moveTo(px[i], py[i]);
          ctx.arc(cx, cx, rr, pa[i], pa[i] - 0.45 * (1 - age / ARRIVE_MS), true);
          trails = true;
        } else if (st.spinning && boost > 2.5) {
          ctx.moveTo(px[i], py[i]);
          ctx.arc(cx, cx, rr, pa[i], pa[i] - Math.min(1.1, 0.06 * boost) * (0.62 / s.rFrac), true);
          trails = true;
        }
      }
      if (trails) {
        ctx.globalAlpha = 0.45;
        ctx.stroke();
      }

      // Линии-созвездия
      if (!st.spinning || boost < 4) {
        const maxD = LINK_DIST * R;
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = Math.max(1, 0.8 * unit);
        ctx.beginPath();
        for (let i = 0; i < shown; i++) {
          const j = LINK_TO[i];
          if (j < 0 || now - born[i] < ARRIVE_MS || now - born[j] < ARRIVE_MS) continue;
          const dx = px[i] - px[j];
          const dy = py[i] - py[j];
          if (dx * dx + dy * dy > maxD * maxD) continue;
          ctx.moveTo(px[i], py[i]);
          ctx.lineTo(px[j], py[j]);
        }
        ctx.stroke();
      }

      // Звёзды
      const tones = [colors.kick, colors.mist, colors.mint];
      ctx.globalAlpha = 1;
      for (let tone = 0; tone < 3; tone++) {
        ctx.fillStyle = st.spinning && tone !== 1 ? colors.kick : tones[tone];
        ctx.beginPath();
        for (let i = 0; i < shown; i++) {
          const s = STARS[i];
          if (s.tone !== tone || now - born[i] < 0) continue;
          const fa = now - flare[i];
          const pop = fa >= 0 && fa < FLARE_MS ? 1 + 1.3 * (1 - fa / FLARE_MS) : 1;
          let d = (((pa[i] - sweep) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          if (d > Math.PI) d = Math.PI * 2 - d;
          const lit = !st.spinning && d < 0.35 ? 1 + 0.6 * (1 - d / 0.35) : 1;
          const twinkle = reduce ? 1 : 0.85 + 0.15 * Math.sin(now * 0.003 + s.phase);
          const r = s.size * unit * 1.6 * pop * lit * twinkle;
          ctx.moveTo(px[i] + r, py[i]);
          ctx.arc(px[i], py[i], r, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // Кольца вспышек (приземление / новый участник при полном барабане)
      ctx.strokeStyle = colors.mist;
      ctx.lineWidth = Math.max(1, unit);
      for (let i = 0; i < shown; i++) {
        const fa = now - flare[i];
        if (fa < 0 || fa > FLARE_MS) continue;
        const k = fa / FLARE_MS;
        ctx.globalAlpha = 0.65 * (1 - k);
        ctx.beginPath();
        ctx.arc(px[i], py[i], (4 + 24 * easeOut3(k)) * unit, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Избранная звезда: луч к указателю + пульсирующее кольцо
      const wAge = now - winnerAt;
      if (winnerIdx >= 0 && winnerIdx < shown && wAge < WINNER_HOLD_MS) {
        const fade = wAge < 3000 ? 1 : 1 - (wAge - 3000) / (WINNER_HOLD_MS - 3000);
        const wx = px[winnerIdx];
        const wy = py[winnerIdx];
        const beam = ctx.createLinearGradient(wx, wy, cx, R * 0.04);
        beam.addColorStop(0, colors.mist);
        beam.addColorStop(1, 'transparent');
        ctx.globalAlpha = 0.75 * fade;
        ctx.strokeStyle = beam;
        ctx.lineWidth = 3 * unit;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(cx, R * 0.04);
        ctx.stroke();
        ctx.strokeStyle = colors.mist;
        ctx.lineWidth = 2 * unit;
        const pulse = (wAge % 900) / 900;
        ctx.globalAlpha = (1 - pulse) * fade;
        ctx.beginPath();
        ctx.arc(wx, wy, (10 + 26 * pulse) * unit, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = fade;
        ctx.fillStyle = colors.mist;
        ctx.beginPath();
        ctx.arc(wx, wy, 7 * unit, 0, Math.PI * 2);
        ctx.fill();
      }

      // Искры
      for (let tone = 0; tone < 3; tone++) {
        ctx.fillStyle = tones[tone];
        for (let i = 0; i < MAX_SPARKS; i++) {
          if (slife[i] <= 0 || stone[i] !== tone) continue;
          sx[i] += svx[i] * dt;
          sy[i] += svy[i] * dt;
          svx[i] *= 0.95;
          svy[i] *= 0.95;
          slife[i] -= dt;
          ctx.globalAlpha = Math.max(0, Math.min(1, slife[i] * 1.6));
          ctx.fillRect(sx[i] - unit, sy[i] - unit, 2.4 * unit, 2.4 * unit);
        }
      }

      ctx.restore();
      if (!reduce) raf = requestAnimationFrame(frame);
    };

    /** Не сыпать искрами, когда приземляется целая волна (загрузка страницы). */
    let landingsThisFrame = 0;
    let landingsFrameAt = 0;
    function batchSafe(): boolean {
      const now = performance.now();
      if (now - landingsFrameAt > 16) {
        landingsFrameAt = now;
        landingsThisFrame = 0;
      }
      landingsThisFrame++;
      return landingsThisFrame <= 3;
    }

    raf = requestAnimationFrame(frame);
    const slow = reduce ? setInterval(() => frame(performance.now()), 1000) : 0;

    return () => {
      cancelAnimationFrame(raf);
      if (slow) clearInterval(slow);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className={`relative aspect-square w-full select-none ${className}`}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full rounded-full" aria-hidden />

      <svg viewBox="0 0 600 600" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <g style={{ transformOrigin: '300px 300px', animation: 'stv-drum-spin 160s linear infinite reverse' }}>
          <Scale />
        </g>

        {/* Обод: в покое ровный, при розыгрыше загорается целиком */}
        <circle cx={300} cy={300} r={RIM_R} fill="none" stroke="var(--color-line-soft)" strokeWidth={8} />
        <circle
          cx={300}
          cy={300}
          r={RIM_R}
          fill="none"
          stroke="var(--color-kick)"
          strokeWidth={8}
          style={{ opacity: spinning ? 1 : 0, transition: 'opacity 0.5s ease' }}
        />

        {/* Таймер набора вокруг ступицы */}
        <circle cx={300} cy={300} r={TIMER_R} fill="none" stroke="var(--color-line-soft)" strokeWidth={4} />
        {timerFraction != null && (
          <circle
            cx={300}
            cy={300}
            r={TIMER_R}
            fill="none"
            stroke="var(--color-mint)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={TIMER_LEN}
            strokeDashoffset={TIMER_LEN * (1 - Math.max(0, Math.min(1, timerFraction)))}
            transform="rotate(-90 300 300)"
            style={{ transition: 'stroke-dashoffset 1s linear' }}
          />
        )}

        {/* Указатель */}
        <path
          d="M300 34 L313 6 L287 6 Z"
          fill={spinning ? 'var(--color-kick)' : 'var(--color-mist)'}
          className={spinning ? 'vl-pulse' : undefined}
          style={{ transformOrigin: '300px 20px' }}
        />
      </svg>

      {/* Ступица со счётчиком */}
      <div className="absolute inset-[27%] flex flex-col items-center justify-center rounded-full border-2 border-line bg-plum text-center shadow-[0_0_0_4px_var(--color-canvas)]">
        {children}
      </div>
    </div>
  );
}
