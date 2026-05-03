import { useId } from 'react';
import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 24, md: 32, lg: 40 } as const;

/** 
 * Логотип VibeLoot: стилизованная "V" с эффектом неонового свечения и "каплей" лута.
 * Цвета: Фиолетовый (Twitch) и Белый.
 */
function LogoMark({ size }: { size: number }) {
  const uid = useId().replace(/:/g, '');
  const grad = `vl-grad-${uid}`;
  const glow = `vl-glow-${uid}`;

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
        <linearGradient id={grad} x1="10" y1="10" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9146FF" />
          <stop offset="1" stopColor="#D926FF" />
        </linearGradient>
        <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Основная форма V */}
      <path
        d="M10 12L20 32L30 12"
        stroke={`url(#${grad})`}
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter={`url(#${glow})`}
      />
      
      {/* Точка лута/дропа */}
      <circle cx="20" cy="20" r="3" fill="white" filter={`url(#${glow})`}>
        <animate
          attributeName="opacity"
          values="0.4;1;0.4"
          dur="2s"
          repeatCount="indefinite"
        />
      </circle>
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
}

export function VibeLootLogo({ className = '', showText = true, size = 'md', to }: VibeLootLogoProps) {
  const px = ICON_SIZES[size];
  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  } as const;

  const inner = (
    <>
      <LogoMark size={px} />
      {showText && (
        <span className={`font-black tracking-tight ${textSizes[size]} leading-none select-none flex items-center`}>
          <span className="bg-gradient-to-br from-[#9146FF] to-[#D926FF] bg-clip-text text-transparent">Vibe</span>
          <span className="text-white ml-0.5">Loot</span>
          <span className="text-twitch-purple ml-0.5 opacity-50">.live</span>
        </span>
      )}
    </>
  );

  const wrapClass = `inline-flex items-center gap-2 ${className}`;

  if (to) {
    return (
      <Link to={to} className={`${wrapClass} rounded-lg outline-none transition-transform hover:scale-105 active:scale-95`}>
        {inner}
      </Link>
    );
  }

  return <span className={wrapClass}>{inner}</span>;
}
