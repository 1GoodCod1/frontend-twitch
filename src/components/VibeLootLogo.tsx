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
        {/* Аура свечения в тон огненно-янтарного акцента сайта (#ff8a33) */}
        <radialGradient id={`nova-aura-${uid}`} cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#FFA65C" stopOpacity="0.48" />
          <stop offset="50%" stopColor="#FF8A33" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1B1B1B" stopOpacity="0" />
        </radialGradient>

        {/* Вертикальный луч — янтарно-золотой градиент: Gold -> Sunset Amber -> Deep Orange */}
        <linearGradient
          id={`nova-v-${uid}`}
          x1="22"
          y1="4"
          x2="22"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="28%" stopColor="#FBBF24" />
          <stop offset="65%" stopColor="#FF8A33" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>

        {/* Горизонтальный луч — Sunset Orange -> Warm Gold */}
        <linearGradient
          id={`nova-h-${uid}`}
          x1="4"
          y1="22"
          x2="40"
          y2="22"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#EA580C" />
          <stop offset="35%" stopColor="#FBBF24" />
          <stop offset="70%" stopColor="#FF8A33" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>

        {/* Зеркальный жидкий блик золота и платины */}
        <linearGradient
          id={`nova-sheen-${uid}`}
          x1="10"
          y1="6"
          x2="34"
          y2="38"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
          <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="70%" stopColor="#FDE68A" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Мягкая янтарная аура */}
      <circle cx="22" cy="22" r="20" fill={`url(#nova-aura-${uid})`} />

      {/* Горизонтальные текучие лучи сверхновой */}
      <path
        d="M22 14C22 17.5 19 19.5 5 22C19 24.5 22 26.5 22 30C22 26.5 25 24.5 39 22C25 19.5 22 17.5 22 14Z"
        fill={`url(#nova-h-${uid})`}
      />

      {/* Вертикальные текучие лучи сверхновой */}
      <path
        d="M14 22C17.5 22 19.5 19 22 5C24.5 19 26.5 22 30 22C26.5 22 24.5 25 22 39C19.5 25 17.5 22 14 22Z"
        fill={`url(#nova-v-${uid})`}
      />

      {/* Центральное углубление в тон подложки */}
      <circle cx="22" cy="22" r="7.5" fill="#EA580C" fillOpacity="0.3" />

      {/* Зеркальный блик по верхнему левому гребню луча */}
      <path
        d="M21 7C20 16 16 20 7 21.5"
        stroke={`url(#nova-sheen-${uid})`}
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      {/* Вторичный световой отблеск по нижнему правому гребню */}
      <path
        d="M23 37C24 28 28 24 37 22.5"
        stroke="#FFFFFF"
        strokeOpacity="0.85"
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* Парящее светящееся ядро лута (Loot Core) */}
      <circle cx="22" cy="22" r="4.5" fill="#FFFFFF" />
      <circle cx="22" cy="22" r="3.2" fill="#FF8A33" />
      <circle cx="21" cy="21" r="1.3" fill="#FFFFFF" />

      {/* Алмазная сверх-вспышка в центре (Star Flare) */}
      <g transform="translate(22, 22)">
        <path
          d="M0 -5.5C0 -1.1 1.1 0 5.5 0C1.1 0 0 1.1 0 5.5C0 1.1 -1.1 0 -5.5 0C-1.1 0 0 -1.1 0 -5.5Z"
          fill="#FFFFFF"
        />
      </g>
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
