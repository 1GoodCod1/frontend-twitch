import { useId } from 'react';
import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 28, md: 36, lg: 44 } as const;

/** Марка StrogoLive: плей + «эфир», градиент в духе интерфейса */
function LogoMark({ size }: { size: number }) {
  const uid = useId().replace(/:/g, '');
  const arc = `sl-arc-${uid}`;
  const fill = `sl-fill-${uid}`;
  const glow = `sl-glow-${uid}`;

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
        <linearGradient id={arc} x1="4" y1="20" x2="36" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#f43f5e" />
          <stop offset="0.45" stopColor="#f97316" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <linearGradient id={fill} x1="12" y1="10" x2="30" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1c1917" />
          <stop offset="1" stopColor="#0c0a09" />
        </linearGradient>
        <filter id={glow} x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur stdDeviation="0.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <rect x="3" y="3" width="34" height="34" rx="10" fill={`url(#${fill})`} stroke="#3f3f46" strokeWidth="1" />
      {/* волны «эфир» */}
      <path
        d="M11 22c0-2.2 1.1-4.1 2.7-5.2M8 22c0-3.3 1.6-6.1 3.8-7.5"
        stroke={`url(#${arc})`}
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
        filter={`url(#${glow})`}
      />
      <path
        d="M24 20l7 4.3V15.7L24 20z"
        fill={`url(#${arc})`}
        opacity="0.98"
      />
      <circle cx="30" cy="10" r="3.2" fill="#f43f5e" stroke="#18181b" strokeWidth="0.5" filter={`url(#${glow})`} />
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

  const inner = (
    <>
      <LogoMark size={px} />
      {showText && (
        <span className={`font-bold tracking-tight ${textSizes[size]} leading-none select-none`}>
          <span className="text-white">Strogo</span>
          <span className="bg-gradient-to-r from-rose-400 via-orange-300 to-violet-400 bg-clip-text text-transparent">
            Live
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
