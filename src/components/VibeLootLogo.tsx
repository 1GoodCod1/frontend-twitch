import { useId } from 'react';
import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 24, md: 32, lg: 40 } as const;
export type LogoTone = 'violet' | 'soft';

function LogoMark({ size }: { size: number; tone: LogoTone }) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 transition-transform duration-300 hover:scale-110"
      aria-hidden
    >
      <defs>
        {/* Мягкая объёмная янтарная аура */}
        <radialGradient id={`prism-aura-${uid}`} cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#FFA65C" stopOpacity="0.45" />
          <stop offset="55%" stopColor="#FF8A33" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#141416" stopOpacity="0" />
        </radialGradient>

        {/* Верхняя левая грань: Champagne Gold -> Honey Amber */}
        <linearGradient
          id={`prism-top-l-${uid}`}
          x1="8"
          y1="12"
          x2="22"
          y2="5"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="50%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>

        {/* Верхняя правая грань: Radiant Amber -> Sunset Orange */}
        <linearGradient
          id={`prism-top-r-${uid}`}
          x1="22"
          y1="5"
          x2="36"
          y2="13"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FED7AA" />
          <stop offset="40%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#FF8A33" />
        </linearGradient>

        {/* Правая нижняя грань: Fiery Orange -> Deep Crimson Bronze */}
        <linearGradient
          id={`prism-right-${uid}`}
          x1="37.5"
          y1="14"
          x2="22"
          y2="39"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FF8A33" />
          <stop offset="50%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#9A3412" />
        </linearGradient>

        {/* Левая нижняя грань: Dark Titanium Obsidian с янтарным отливом */}
        <linearGradient
          id={`prism-left-${uid}`}
          x1="7"
          y1="14"
          x2="22"
          y2="39"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#7C2D12" />
          <stop offset="45%" stopColor="#431407" />
          <stop offset="100%" stopColor="#1F1A24" />
        </linearGradient>

        {/* Парящее центральное гипер-ядро (Energy Core) */}
        <linearGradient
          id={`prism-core-${uid}`}
          x1="16"
          y1="16"
          x2="28"
          y2="28"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="40%" stopColor="#FEF08A" />
          <stop offset="75%" stopColor="#FF8A33" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>

        {/* Зеркальный блик по верхнему хребту */}
        <linearGradient
          id={`prism-sheen-${uid}`}
          x1="8"
          y1="12"
          x2="36"
          y2="12"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.4" />
        </linearGradient>
      </defs>

      {/* Мягкое свечение подложки */}
      <circle cx="22" cy="22" r="21" fill={`url(#prism-aura-${uid})`} />

      {/* Верхняя грань: делится на левый и правый световые скаты */}
      <path d="M22 4.5 L22 21 L8 12.5 Z" fill={`url(#prism-top-l-${uid})`} />
      <path d="M22 4.5 L36.5 13 L22 21 Z" fill={`url(#prism-top-r-${uid})`} />

      {/* Правая нижняя грань (затенённая сторона) */}
      <path d="M37.5 14.5 L37.5 30.5 L23 39 L23 22.5 Z" fill={`url(#prism-right-${uid})`} />

      {/* Левая нижняя грань (обсидиановая грань с тёплым подсветом) */}
      <path d="M7 14.5 L21.5 22.5 L21.5 39 L7 30.5 Z" fill={`url(#prism-left-${uid})`} />

      {/* Лазерные пазы / прецизионные каналы между гранями (Negative Space) */}
      <line x1="22" y1="4.5" x2="22" y2="22" stroke="#141416" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="22" y1="22" x2="37.5" y2="14" stroke="#141416" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="22" y1="22" x2="22" y2="39" stroke="#141416" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="22" y1="22" x2="7" y2="14" stroke="#141416" strokeWidth="2.2" strokeLinecap="round" />

      {/* Парящий в центре кристаллический ромб (Energy Diamond Core) */}
      <path
        d="M22 15.5 L28 22 L22 28.5 L16 22 Z"
        fill={`url(#prism-core-${uid})`}
        stroke="#141416"
        strokeWidth="1.2"
      />

      {/* Сверхяркое энергетическое микро-ядро */}
      <circle cx="22" cy="22" r="2.5" fill="#FFFFFF" />
      <circle cx="22" cy="22" r="1.4" fill="#FF8A33" />
      <circle cx="21.3" cy="21.3" r="0.6" fill="#FFFFFF" />

      {/* Микро-искра изумрудного акцента на нижней вершине ромба (символ выигрыша) */}
      <circle cx="22" cy="27" r="0.8" fill="#22C55E" />

      {/* Верхний глянцевый гребень света (Specular Highlight) */}
      <path
        d="M8 12.5 L22 4.5 L36.5 13"
        stroke={`url(#prism-sheen-${uid})`}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M37.5 15 L37.5 29"
        stroke="#FFFFFF"
        strokeOpacity="0.35"
        strokeWidth="1"
        strokeLinecap="round"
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

export function VibeLootLogo({
  className = '',
  showText = true,
  size = 'md',
  to,
  tone = 'soft',
}: VibeLootLogoProps) {
  const px = ICON_SIZES[size];
  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  } as const;

  const wordmark = (
    <span
      className={`vl-display ${textSizes[size]} flex select-none items-center font-extrabold tracking-tight leading-none`}
    >
      <span className="bg-gradient-to-r from-amber-300 via-peach to-orange-400 bg-clip-text text-transparent">
        Vibe
      </span>
      <span className="text-mist ml-0.5">Loot</span>
    </span>
  );

  const inner = (
    <>
      <LogoMark size={px} tone={tone} />
      {showText && wordmark}
    </>
  );

  const wrapClass = `inline-flex items-center gap-2.5 ${className}`;

  if (to) {
    const hover =
      tone === 'soft'
        ? 'transition-opacity hover:opacity-90'
        : 'rounded-lg transition-transform hover:scale-105 active:scale-95';
    return (
      <Link to={to} className={`${wrapClass} outline-none ${hover}`}>
        {inner}
      </Link>
    );
  }

  return <span className={wrapClass}>{inner}</span>;
}
