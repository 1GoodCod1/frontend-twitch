import { useId } from 'react';
import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 24, md: 32, lg: 40 } as const;

/** violet — историческая палитра панели стримера; soft — публичная тема. */
export type LogoTone = 'violet' | 'soft';

const TONE_STOPS: Record<LogoTone, [string, string]> = {
  violet: ['#9146FF', '#D926FF'],
  soft: ['#53fc18', '#45e010'],
};

/**
 * Логотип VibeLoot: парящий открытый Loot Box (сундук) с кристаллом внутри.
 */
function LogoMark({ size, tone }: { size: number; tone: LogoTone }) {
  const uid = useId().replace(/:/g, '');
  const grad = `vl-grad-${uid}`;
  const [from, to] = TONE_STOPS[tone];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden
    >
      <defs>
        <linearGradient id={grad} x1="8" y1="4" x2="32" y2="35" gradientUnits="userSpaceOnUse">
          <stop stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>

      {/* Крышка коробки (парящая) */}
      <path
        d="M20 4 L32 10 L20 16 L8 10 Z"
        stroke={`url(#${grad})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Кристалл (лут) внутри */}
      <path
        d="M20 17 L22.5 19.5 L20 22 L17.5 19.5 Z"
        fill={`url(#${grad})`}
      />

      {/* Основание коробки */}
      <path
        d="M8 17 L8 29 L20 35 L32 29 L32 17 L20 23 Z"
        stroke={`url(#${grad})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Центральная линия коробки */}
      <path
        d="M20 23 L20 35"
        stroke={`url(#${grad})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type Size = keyof typeof ICON_SIZES;

export interface VibeLootLogoProps {
  className?: string;
  showText?: boolean;
  size?: Size;
  /** Если задан — обёртка Link (react-router) */
  to?: string;
  tone?: LogoTone;
}

export function VibeLootLogo({ className = '', showText = true, size = 'md', to, tone = 'violet' }: VibeLootLogoProps) {
  const px = ICON_SIZES[size];
  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  } as const;

  const wordmark =
    tone === 'soft' ? (
      <span className={`vl-display ${textSizes[size]} flex select-none items-center font-semibold leading-none`}>
        <span className="text-peach">Vibe</span>
        <span className="text-mist">Loot</span>
      </span>
    ) : (
      <span className={`font-bold tracking-tight ${textSizes[size]} leading-none select-none flex items-center`}>
        <span className="bg-gradient-to-br from-peach to-mint bg-clip-text text-transparent">Vibe</span>
        <span className="text-mist ml-0.5">Loot</span>
      </span>
    );

  const inner = (
    <>
      <LogoMark size={px} tone={tone} />
      {showText && wordmark}
    </>
  );

  const wrapClass = `inline-flex items-center gap-2 ${className}`;

  if (to) {
    const hover =
      tone === 'soft'
        ? 'transition-opacity hover:opacity-80'
        : 'rounded-lg transition-transform hover:scale-105 active:scale-95';
    return (
      <Link to={to} className={`${wrapClass} outline-none ${hover}`}>
        {inner}
      </Link>
    );
  }

  return <span className={wrapClass}>{inner}</span>;
}
