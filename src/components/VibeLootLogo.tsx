import { useId } from 'react';
import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 24, md: 32, lg: 40 } as const;

/** 
 * Логотип VibeLoot: парящий открытый Loot Box (сундук) с кристаллом внутри.
 */
function LogoMark({ size }: { size: number }) {
  const uid = useId().replace(/:/g, '');
  const grad = `vl-grad-${uid}`;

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
          <stop stopColor="#9146FF" />
          <stop offset="1" stopColor="#D926FF" />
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
        <span className={`font-bold tracking-tight ${textSizes[size]} leading-none select-none flex items-center`}>
          <span className="bg-gradient-to-br from-[#9146FF] to-[#D926FF] bg-clip-text text-transparent">Vibe</span>
          <span className="text-white ml-0.5">Loot</span>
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
