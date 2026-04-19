import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 28, md: 36, lg: 44 } as const;

/** Марка StrogoBot: визор-бот, градиент как у неона интерфейса */
function LogoMark({ size }: { size: number }) {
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
        <linearGradient id="sb-visor" x1="8" y1="20" x2="32" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34d399" />
          <stop offset="0.5" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id="sb-frame" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop stopColor="#27272a" />
          <stop offset="1" stopColor="#18181b" />
        </linearGradient>
        <filter id="sb-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.8" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* антенна */}
      <path d="M20 5v3.5" stroke="url(#sb-visor)" strokeWidth="2" strokeLinecap="round" filter="url(#sb-glow)" />
      <circle cx="20" cy="3" r="2" fill="url(#sb-visor)" />
      {/* корпус */}
      <rect x="5" y="9" width="30" height="26" rx="8" fill="url(#sb-frame)" stroke="#3f3f46" strokeWidth="1" />
      {/* визор */}
      <rect x="9" y="16" width="22" height="10" rx="3" fill="url(#sb-visor)" opacity="0.95" />
      <rect x="11" y="18" width="5" height="2" rx="1" fill="#0f0f12" opacity="0.35" />
      <rect x="18" y="18" width="5" height="2" rx="1" fill="#0f0f12" opacity="0.35" />
      <rect x="25" y="18" width="4" height="2" rx="1" fill="#0f0f12" opacity="0.35" />
      {/* индикатор */}
      <circle cx="20" cy="30" r="2" fill="#34d399" opacity="0.85" />
    </svg>
  );
}

type Size = keyof typeof ICON_SIZES;

export interface StrogoBotLogoProps {
  className?: string;
  showText?: boolean;
  size?: Size;
  /** Если задан — обёртка Link (react-router) */
  to?: string;
}

export function StrogoBotLogo({ className = '', showText = true, size = 'md', to }: StrogoBotLogoProps) {
  const px = ICON_SIZES[size];
  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-xl',
  } as const;

  const inner = (
    <>
      <LogoMark size={px} />
      {showText && (
        <span className={`font-bold tracking-tight ${textSizes[size]} leading-none select-none`}>
          <span className="text-white">Strogo</span>
          <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-violet-400 bg-clip-text text-transparent">
            Bot
          </span>
        </span>
      )}
    </>
  );

  const wrapClass = `inline-flex items-center gap-2 ${className}`;

  if (to) {
    return (
      <Link to={to} className={`${wrapClass} rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900`}>
        {inner}
      </Link>
    );
  }

  return <span className={wrapClass}>{inner}</span>;
}
