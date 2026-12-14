import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { hudSound } from '../../utils/hudSound';

export interface WheelItem {
  key: string;
  label: string;
  /** Картинка в секторе (лого сайта). Нет — крупная подпись/буква. */
  logo?: string;
  /** Короткая крупная подпись в секторе вместо буквы (например сумма). */
  badge?: string;
}

/** Время прокрутки колеса задаёт стример сам (секунды), запоминаем в браузере. */
const SPIN_KEY = 'strogo-wheel-spin-sec';
const SPIN_MIN = 1;
const SPIN_MAX = 60;

function readSpinSec(): number {
  try {
    const v = Number(localStorage.getItem(SPIN_KEY));
    return v >= SPIN_MIN && v <= SPIN_MAX ? v : 5;
  } catch {
    return 5;
  }
}
const SIZE = 360;
const R = SIZE / 2;

function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % max;
}

function polar(angleDeg: number, radius: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return { x: R + radius * Math.cos(a), y: R + radius * Math.sin(a) };
}

function slicePath(start: number, end: number) {
  const p1 = polar(start, R - 4);
  const p2 = polar(end, R - 4);
  const large = end - start > 180 ? 1 : 0;
  return `M ${R} ${R} L ${p1.x} ${p1.y} A ${R - 4} ${R - 4} 0 ${large} 1 ${p2.x} ${p2.y} Z`;
}

/** Колесо HUD: честный случайный выбор (crypto), тики на секторах, звук победы. */
export function HudWheel({
  items,
  renderResult,
  onAccept,
  onSpinningChange,
}: {
  items: WheelItem[];
  renderResult: (item: WheelItem) => ReactNode;
  onAccept: (item: WheelItem) => void;
  onSpinningChange?: (spinning: boolean) => void;
}) {
  const { t } = useTranslation();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [spinSec, setSpinSec] = useState(readSpinSec);
  const [spinText, setSpinText] = useState(() => String(readSpinSec()));
  /** Длительность текущей прокрутки (фиксируется на старте) */
  const [spinMs, setSpinMs] = useState(readSpinSec() * 1000);
  const commitSpin = (raw: string) => {
    const v = Math.round(Number(raw.replace(',', '.')) * 10) / 10;
    if (!Number.isFinite(v) || v < SPIN_MIN || v > SPIN_MAX) {
      setSpinText(String(spinSec));
      return;
    }
    setSpinSec(v);
    setSpinText(String(v));
    try {
      localStorage.setItem(SPIN_KEY, String(v));
    } catch {
      /* ignore */
    }
  };
  const [resultIdx, setResultIdx] = useState<number | null>(null);
  const wheelRef = useRef<SVGGElement>(null);
  const rafRef = useRef(0);
  const timerRef = useRef(0);

  useEffect(
    () => () => {
      cancelAnimationFrame(rafRef.current);
      window.clearTimeout(timerRef.current);
    },
    [],
  );

  const n = items.length;
  const seg = n > 0 ? 360 / n : 360;
  const result = resultIdx != null ? items[resultIdx] : null;

  const setSpin = (v: boolean) => {
    setSpinning(v);
    onSpinningChange?.(v);
  };

  const spin = () => {
    if (spinning || n === 0) return;
    const k = randomInt(n);
    const jitter = (randomInt(1000) / 1000 - 0.5) * seg * 0.7;
    const landing = (360 - (k * seg + seg / 2 + jitter) + 360) % 360;
    const target = rotation - (rotation % 360) + 360 * 6 + landing;
    const SPIN_MS = spinSec * 1000;
    setSpinMs(SPIN_MS);
    setResultIdx(null);
    setSpin(true);
    setRotation(target);
    hudSound.click();

    let lastIdx = -1;
    const started = performance.now();
    const loop = () => {
      const el = wheelRef.current;
      if (el) {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        const angle = ((Math.atan2(m.b, m.a) * 180) / Math.PI + 360) % 360;
        const idx = Math.floor(((360 - angle) % 360) / seg);
        if (idx !== lastIdx) {
          if (lastIdx !== -1) hudSound.tick(false);
          lastIdx = idx;
        }
      }
      if (performance.now() - started < SPIN_MS) rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    timerRef.current = window.setTimeout(() => {
      setSpin(false);
      setResultIdx(k);
      hudSound.win();
    }, SPIN_MS + 80);
  };

  return (
    <div className="flex flex-col items-center gap-4 px-5 pb-5 pt-6">
      <div className="relative" style={{ width: SIZE, maxWidth: '100%', aspectRatio: '1' }}>
        <svg
          className="absolute left-1/2 top-[-6px] z-10 h-7 w-6 -translate-x-1/2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
          viewBox="0 0 24 28"
          aria-hidden
        >
          <path d="M2 0h20L12 26z" fill="var(--color-kick)" stroke="#0b0f14" strokeWidth="2" />
        </svg>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full">
          <circle cx={R} cy={R} r={R - 1} fill="var(--hud-bg-solid)" stroke="var(--hud-line-strong)" strokeWidth="2" />
          <g
            ref={wheelRef}
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: '50% 50%',
              transition: spinning ? `transform ${spinMs}ms cubic-bezier(0.12, 0.75, 0.12, 1)` : 'none',
            }}
          >
            {items.map((item, i) => {
              const start = i * seg;
              const mid = start + seg / 2;
              const markPos = polar(mid, R * 0.72);
              const isWin = resultIdx === i;
              const fill = n === 1 || i % 2 === 0 ? 'rgba(var(--stv-accent-rgb), 0.28)' : 'var(--hud-bg-3)';
              const markSize = Math.min(44, Math.max(22, seg * 0.9));
              const mark = item.badge ?? item.label.slice(0, 1).toUpperCase();
              return (
                <g key={item.key}>
                  <path
                    d={
                      n === 1
                        ? `M ${R} ${R} m -${R - 4} 0 a ${R - 4} ${R - 4} 0 1 0 ${2 * (R - 4)} 0 a ${R - 4} ${R - 4} 0 1 0 -${2 * (R - 4)} 0`
                        : slicePath(start, start + seg)
                    }
                    fill={isWin ? 'rgba(var(--stv-accent-rgb), 0.6)' : fill}
                    stroke="var(--hud-line-strong)"
                    strokeWidth="1"
                  />
                  <g transform={`rotate(${mid} ${markPos.x} ${markPos.y})`}>
                    {item.logo ? (
                      <image
                        href={item.logo}
                        x={markPos.x - markSize / 2}
                        y={markPos.y - markSize / 2}
                        width={markSize}
                        height={markSize}
                        preserveAspectRatio="xMidYMid slice"
                      />
                    ) : (
                      <text
                        x={markPos.x}
                        y={markPos.y}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="var(--color-ink)"
                        style={{ font: `600 ${Math.round(item.badge ? Math.min(20, markSize * 0.5) : markSize * 0.55)}px var(--font-hud)` }}
                      >
                        {mark}
                      </text>
                    )}
                  </g>
                  {n <= 12 && !item.badge && (
                    <text
                      transform={`rotate(${mid - 90} ${R} ${R})`}
                      x={R + R * 0.2}
                      y={R}
                      dominantBaseline="central"
                      fill="var(--color-ink)"
                      style={{ font: '600 13px var(--font-hud)', textTransform: 'uppercase', letterSpacing: '0.04em' }}
                    >
                      {item.label.length > 11 ? `${item.label.slice(0, 10)}…` : item.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
          <circle cx={R} cy={R} r={26} fill="var(--hud-bg-solid)" stroke="var(--color-kick)" strokeWidth="3" />
        </svg>
      </div>

      {result ? (
        <div className="hud-in w-full">{renderResult(result)}</div>
      ) : (
        <p className="hud-label">{t('sites.wheelHint', { n })}</p>
      )}

      <label className="flex w-full items-center justify-between gap-3 border border-[var(--hud-line)] bg-[var(--hud-bg-2)] px-3 py-2 rounded-xl">
        <span className="hud-label">{t('sites.spinTime')}</span>
        <span className="flex items-center gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={spinText}
            disabled={spinning}
            onChange={(e) => setSpinText(e.target.value)}
            onBlur={(e) => commitSpin(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitSpin((e.target as HTMLInputElement).value);
            }}
            className="hud-input hud-num h-8 w-16 text-center text-[15px] disabled:opacity-50"
            aria-label={t('sites.spinTime')}
          />
          <span className="font-mono text-[11px] uppercase text-shade">{t('hud.secShort')}</span>
        </span>
      </label>

      <div className="grid w-full grid-cols-2 gap-2">
        <button
          type="button"
          onClick={spin}
          disabled={spinning || n === 0}
          className={`hud-btn h-12 text-[17px] ${result ? 'hud-btn-ghost' : ''}`}
        >
          {spinning ? t('sites.spinning') : result ? t('sites.spinAgain') : t('sites.spin')}
        </button>
        <button
          type="button"
          disabled={!result || spinning}
          onClick={() => {
            if (!result) return;
            hudSound.click();
            onAccept(result);
          }}
          className="hud-btn h-12 text-[17px]"
        >
          {t('sites.accept')}
        </button>
      </div>
    </div>
  );
}
