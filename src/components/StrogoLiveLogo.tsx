import { useId } from 'react';
import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 28, md: 36, lg: 44 } as const;

/** Марка StRoGo Tv: ретро-телевизор с антеннами, play внутри экрана, неоновый градиент */
function LogoMark({ size }: { size: number }) {
  const uid = useId().replace(/:/g, '');
  const grad = `st-grad-${uid}`;
  const screen = `st-screen-${uid}`;
  const glow = `st-glow-${uid}`;
  const scan = `st-scan-${uid}`;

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
        <linearGradient id={grad} x1="4" y1="14" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f43f5e" />
          <stop offset="0.5" stopColor="#f97316" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id={screen} x1="8" y1="14" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0c0a09" />
          <stop offset="1" stopColor="#1c1917" />
        </linearGradient>
        <filter id={glow} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="0.7" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <pattern id={scan} x="0" y="0" width="2" height="2" patternUnits="userSpaceOnUse">
          <rect width="2" height="1" fill="#ffffff" opacity="0.06" />
        </pattern>
      </defs>

      {/* антенны */}
      <path
        d="M14 6l6 8M26 6l-6 8"
        stroke={`url(#${grad})`}
        strokeWidth="1.6"
        strokeLinecap="round"
        filter={`url(#${glow})`}
      />
      <circle cx="14" cy="6" r="1.4" fill={`url(#${grad})`} />
      <circle cx="26" cy="6" r="1.4" fill={`url(#${grad})`} />

      {/* корпус ТВ */}
      <rect x="4" y="13" width="32" height="23" rx="4" fill={`url(#${screen})`} />
      <rect
        x="4"
        y="13"
        width="32"
        height="23"
        rx="4"
        fill="none"
        stroke={`url(#${grad})`}
        strokeWidth="1.4"
      />

      {/* экран */}
      <rect x="7" y="16" width="22" height="17" rx="2" fill="#0a0a0b" />
      <rect x="7" y="16" width="22" height="17" rx="2" fill={`url(#${scan})`} />

      {/* play */}
      <path
        d="M15 21l6 3.5L15 28v-7z"
        fill={`url(#${grad})`}
        filter={`url(#${glow})`}
      />

      {/* динамики/индикаторы справа */}
      <circle cx="32" cy="20" r="1.3" fill="#f43f5e" filter={`url(#${glow})`} />
      <circle cx="32" cy="25" r="1" fill="#a78bfa" opacity="0.85" />
      <circle cx="32" cy="29.5" r="1" fill="#f97316" opacity="0.85" />
    </svg>
  );
}

type Size = keyof typeof ICON_SIZES;

export interface StrogoLiveLogoProps {
  className?: string;
  showText?: boolean;
  size?: Size;
  /** Если задан — обёртка Link (react-router) */
  to?: string;
}

export function StrogoLiveLogo({ className = '', showText = true, size = 'md', to }: StrogoLiveLogoProps) {
  const px = ICON_SIZES[size];
  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
  } as const;

  // StRoGo Tv — фирменное чередование регистра
  const inner = (
    <>
      <LogoMark size={px} />
      {showText && (
        <span className={`font-extrabold tracking-tight ${textSizes[size]} leading-none select-none`}>
          <span className="text-white">St</span>
          <span className="bg-gradient-to-r from-rose-400 to-orange-300 bg-clip-text text-transparent">R</span>
          <span className="text-white">o</span>
          <span className="bg-gradient-to-r from-orange-300 to-violet-400 bg-clip-text text-transparent">G</span>
          <span className="text-white">o</span>
          <span className="text-white/40 mx-1">·</span>
          <span className="bg-gradient-to-r from-rose-400 via-orange-300 to-violet-400 bg-clip-text text-transparent">
            Tv
          </span>
        </span>
      )}
    </>
  );

  const wrapClass = `inline-flex items-center gap-2 ${className}`;

  if (to) {
    return (
      <Link to={to} className={`${wrapClass} rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-rose-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900`}>
        {inner}
      </Link>
    );
  }

  return <span className={wrapClass}>{inner}</span>;
}
