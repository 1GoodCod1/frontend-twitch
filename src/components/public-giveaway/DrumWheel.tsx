import { useEffect, useRef, type ReactNode } from 'react';

/*
 * Барабан «Радар».
 *
 * Слои: деления по краю → толстый внешний диск → внутренний обод со свечением →
 * центр с топографическим узором и сеткой. Цвет — акцент темы.
 * Участник — зажжённое деление по кругу (по часовой от верха); новое вспыхивает белым.
 * Розыгрыш: по зажжённым делениям бежит огонёк с хвостом, тормозит и встаёт на одно.
 *
 * Деления рисует один <canvas>; React не перерисовывается на каждого участника —
 * данные идут в цикл анимации через ref.
 */

const TICKS = 120;
const ARRIVE_MS = 900;
const LOCK_MS = 4200;
const TAU = Math.PI * 2;

/** Длительность розыгрыша на барабане перед показом победителя. */
export const DRUM_SPIN_MS = 3600;

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeOut3 = (k: number) => 1 - Math.pow(1 - k, 3);

function readAccent(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--stv-accent-rgb').trim();
  return v || '75, 123, 255';
}

interface DrumWheelProps {
  /** Сколько участников вошло. */
  count: number;
  /** Оставлен для совместимости — движение считает сам холст. */
  rotation: number;
  spinning: boolean;
  /** Доля оставшегося времени набора 0..1; null — без таймера. */
  timerFraction: number | null;
  /** Регистраций в секунду — оживляет волну. */
  perSec?: number;
  /** Превью на экране настроек. */
  preview?: boolean;
  className?: string;
  children?: ReactNode;
}

/** Таймер идёт по краю внешнего диска (viewBox 600) */
const RING_R = 258;
const RING_LEN = 2 * Math.PI * RING_R;
const WIN = '255, 201, 74';

/** Топографические линии центра: неровные замкнутые контуры, считаются один раз */
const CONTOURS = (() => {
  const paths: string[] = [];
  for (let k = 1; k <= 13; k++) {
    const base = k * 11.5;
    let d = '';
    for (let s = 0; s <= 96; s++) {
      const a = (s / 96) * TAU;
      const r =
        base +
        Math.sin(a * 3 + k * 0.7) * (2.2 + k * 0.35) +
        Math.sin(a * 5 - k * 1.3) * (1.4 + k * 0.2) +
        Math.cos(a * 2 + k * 0.45) * (1.8 + k * 0.25);
      const x = 160 + Math.cos(a) * r;
      const y = 160 + Math.sin(a) * r;
      d += `${s === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    paths.push(`${d}Z`);
  }
  return paths;
})();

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
    let size = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = wrap.clientWidth;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    let accent = readAccent();
    let accentAt = 0;
    let wave = 0;
    let last = performance.now();
    let prevShown = 0;
    const arrivals = new Float64Array(TICKS).fill(-1e9);

    let wasSpinning = false;
    let spinStart = 0;
    let spinTotal = 0;
    let spinOrder = 1;
    let head = 0;
    let lock: { idx: number; at: number } | null = null;

    const frame = (now: number) => {
      const st = live.current;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (now - accentAt > 1000) {
        accent = readAccent();
        accentAt = now;
      }

      // Больше участников, чем делений — горят все, живость даёт волна
      const shown = st.preview ? Math.round(TICKS * 0.62) : Math.min(st.count, TICKS);
      if (shown > prevShown) {
        for (let i = prevShown; i < shown; i++) arrivals[i] = now + Math.min(i - prevShown, 40) * 35;
      }
      prevShown = shown;

      if (st.spinning && !wasSpinning && shown > 0) {
        spinStart = now;
        lock = null;
        spinOrder = shown;
        spinTotal = 4 * shown + Math.floor(Math.random() * shown);
      }
      if (!st.spinning && wasSpinning && shown > 0) {
        lock = { idx: Math.round(head) % spinOrder, at: now };
      }
      wasSpinning = st.spinning;
      if (st.spinning && spinOrder > 0) {
        const prog = reduce ? 1 : Math.min(1, (now - spinStart) / DRUM_SPIN_MS);
        head = (spinTotal * easeOut3(prog)) % spinOrder;
      }

      if (!reduce) wave += dt * (1.1 + Math.min(2.2, st.perSec * 0.12));

      const S = size * dpr;
      const C = S / 2;
      const R = S / 2;
      ctx.clearRect(0, 0, S, S);
      ctx.lineCap = 'round';

      const rOut = R * 0.985;
      const width = Math.max(1, R * 0.011);
      const headIdx = Math.round(head);

      for (let i = 0; i < TICKS; i++) {
        const a = (i / TICKS) * TAU - Math.PI / 2;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        const major = i % 10 === 0;

        let rgb = '255, 255, 255';
        let alpha = major ? 0.2 : 0.1;
        let len = major ? 0.075 : 0.05;

        if (i < shown) {
          const arriveK = (now - arrivals[i]) / ARRIVE_MS;
          if (arriveK >= 0) {
            rgb = accent;
            const isLock = lock !== null && lock.idx === i;
            if (st.spinning) {
              const back = (((headIdx - i) % spinOrder) + spinOrder) % spinOrder;
              const tailLen = Math.max(3, Math.min(10, Math.round(spinOrder / 6)));
              const tail = back < tailLen ? 1 - back / tailLen : 0;
              alpha = 0.3 + 0.7 * tail;
              len = 0.06 + 0.05 * tail;
              if (back === 0) rgb = '255, 255, 255';
            } else if (lock) {
              alpha = isLock ? 1 : 0.25;
              if (isLock) {
                rgb = WIN;
                len = 0.06 + 0.07 * easeOut3(Math.min(1, (now - lock.at) / 380));
              }
            } else {
              const w = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(i * 0.21 - wave * 2.2);
              alpha = 0.55 + 0.4 * w;
              len = (major ? 0.08 : 0.062) + 0.012 * w;
              // Только что вошедший — белая вспышка
              if (arriveK < 1.6) {
                const fresh = 1 - arriveK / 1.6;
                alpha = Math.min(1, alpha + 0.5 * fresh);
                len += 0.03 * fresh;
                if (fresh > 0.45) rgb = '255, 255, 255';
              }
            }
          }
        }

        const rIn = rOut - R * len;
        ctx.beginPath();
        ctx.moveTo(C + cos * rIn, C + sin * rIn);
        ctx.lineTo(C + cos * rOut, C + sin * rOut);
        ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = major ? width * 1.35 : width;
        ctx.stroke();
      }

      if (lock && (now - lock.at > LOCK_MS || lock.idx >= shown)) lock = null;

      raf = requestAnimationFrame(frame);
    };

    let raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  const frac = timerFraction == null ? null : Math.max(0, Math.min(1, timerFraction));
  const glow = spinning ? 0.55 : 0.32;

  return (
    <div ref={wrapRef} className={`relative aspect-square w-full select-none ${className}`}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />

      {/* Внешний диск */}
      <div
        className="absolute inset-[7%] rounded-full"
        style={{
          background: `radial-gradient(circle at 50% 50%, rgba(var(--stv-accent-rgb), 0.42) 0%, rgba(var(--stv-accent-rgb), 0.2) 48%, rgba(var(--stv-accent-rgb), 0.1) 100%), var(--hud-bg-solid)`,
          boxShadow: `inset 0 0 0 2px rgba(var(--stv-accent-rgb), 0.35), inset 0 0 60px rgba(0,0,0,0.55), 0 30px 80px -30px rgba(0,0,0,0.8)`,
        }}
      />

      {/* Таймер — дугой по краю внешнего диска */}
      {frac != null && (
        <svg viewBox="0 0 600 600" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <circle
            cx={300}
            cy={300}
            r={RING_R}
            fill="none"
            stroke="rgb(var(--stv-accent-rgb))"
            strokeWidth={5}
            strokeLinecap="round"
            strokeDasharray={RING_LEN}
            strokeDashoffset={RING_LEN * (1 - frac)}
            transform="rotate(-90 300 300)"
            style={{
              transition: 'stroke-dashoffset 1s linear',
              filter: 'drop-shadow(0 0 6px rgb(var(--stv-accent-rgb)))',
            }}
          />
        </svg>
      )}

      {/* Внутренний обод со свечением */}
      <div
        className="absolute inset-[21%] rounded-full transition-shadow duration-500"
        style={{
          boxShadow: `0 0 0 3px rgba(var(--stv-accent-rgb), 0.6), 0 0 34px rgba(var(--stv-accent-rgb), ${glow}), inset 0 0 30px rgba(var(--stv-accent-rgb), ${glow})`,
        }}
      />

      {/* Центр: топография + сетка + счётчик */}
      <div
        className="absolute inset-[23%] flex flex-col items-center justify-center overflow-hidden rounded-full text-center"
        style={{
          background: `radial-gradient(circle at 50% 45%, rgba(var(--stv-accent-rgb), 0.5) 0%, rgba(var(--stv-accent-rgb), 0.24) 55%, rgba(var(--stv-accent-rgb), 0.14) 100%), var(--hud-bg-solid)`,
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 38%, #000 72%)',
            maskImage: 'radial-gradient(circle at 50% 50%, transparent 38%, #000 72%)',
            backgroundImage:
              'linear-gradient(rgba(var(--stv-accent-rgb),0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(var(--stv-accent-rgb),0.12) 1px, transparent 1px)',
            backgroundSize: '14px 14px',
            backgroundPosition: 'center',
          }}
          aria-hidden
        />
        <svg
          viewBox="0 0 320 320"
          className="pointer-events-none absolute inset-0 h-full w-full"
          style={{
            WebkitMaskImage: 'radial-gradient(circle at 50% 50%, transparent 38%, #000 72%)',
            maskImage: 'radial-gradient(circle at 50% 50%, transparent 38%, #000 72%)',
          }}
          aria-hidden
        >
          <g fill="none" stroke="rgba(var(--stv-accent-rgb), 0.22)" strokeWidth={1}>
            {CONTOURS.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        </svg>
        <div
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{ boxShadow: 'inset 0 0 40px rgba(0,0,0,0.45)' }}
          aria-hidden
        />
        <div className="relative">{children}</div>
      </div>
    </div>
  );
}
