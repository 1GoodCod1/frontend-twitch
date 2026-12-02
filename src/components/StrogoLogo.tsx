import { useId } from 'react';
import { Link } from 'react-router-dom';

const ICON_SIZES = { sm: 26, md: 34, lg: 42 } as const;
export type LogoTone = 'violet' | 'soft';

export function StrogoLogoMark({
  size = 34,
  className = '',
  liveColor = 'var(--color-mint, #2EE59D)',
}: {
  size?: number;
  tone?: LogoTone;
  className?: string;
  liveColor?: string;
}) {
  const uid = useId().replace(/:/g, '');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 transition-transform duration-300 hover:scale-105 ${className}`}
      aria-hidden
    >
      <defs>
        {/* Ambient broadcast backlight */}
        <radialGradient id={`stv-aura-${uid}`} cx="50%" cy="46%" r="55%">
          <stop offset="0%" style={{ stopColor: 'var(--color-kick, #FFB800)' }} stopOpacity="0.34" />
          <stop offset="55%" style={{ stopColor: 'var(--stv-accent-deep, #EA580C)' }} stopOpacity="0.1" />
          <stop offset="100%" style={{ stopColor: 'var(--color-canvas, #0D0E12)' }} stopOpacity="0" />
        </radialGradient>

        {/* Widescreen chassis metallic gradient */}
        <linearGradient id={`stv-chassis-${uid}`} x1="4" y1="4" x2="40" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2A2932" />
          <stop offset="55%" stopColor="#171923" />
          <stop offset="100%" stopColor="#0D0E12" />
        </linearGradient>

        {/* Chassis outer accent metallic rim */}
        <linearGradient id={`stv-rim-${uid}`} x1="3" y1="5" x2="41" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--stv-accent-light, #FFE066)' }} stopOpacity="0.88" />
          <stop offset="45%" style={{ stopColor: 'var(--color-kick, #FFB800)' }} stopOpacity="0.92" />
          <stop offset="100%" style={{ stopColor: 'var(--stv-accent-deep, #EA580C)' }} stopOpacity="0.72" />
        </linearGradient>

        {/* Deep OLED screen background */}
        <linearGradient id={`stv-screen-${uid}`} x1="6" y1="7" x2="38" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141419" />
          <stop offset="100%" stopColor="#0A0A0D" />
        </linearGradient>

        {/* Subtle warm core inside screen behind the S */}
        <radialGradient id={`stv-core-${uid}`} cx="50%" cy="50%" r="54%">
          <stop offset="0%" style={{ stopColor: 'var(--color-kick, #FFB800)' }} stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0A0A0D" stopOpacity="0" />
        </radialGradient>

        {/* Sharp geometric S metallic fill */}
        <linearGradient id={`stv-s-${uid}`} x1="13" y1="11" x2="31" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="30%" style={{ stopColor: 'var(--stv-accent-light, #FFE066)' }} />
          <stop offset="70%" style={{ stopColor: 'var(--color-kick, #FFB800)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--stv-accent-end, #EA580C)' }} />
        </linearGradient>

        {/* TV floating horizon stand */}
        <linearGradient id={`stv-stand-${uid}`} x1="14" y1="39" x2="30" y2="39" gradientUnits="userSpaceOnUse">
          <stop offset="0%" style={{ stopColor: 'var(--stv-accent-end, #EA580C)' }} stopOpacity="0.82" />
          <stop offset="50%" style={{ stopColor: 'var(--stv-accent-light, #FFE066)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--stv-accent-end, #EA580C)' }} stopOpacity="0.82" />
        </linearGradient>

        {/* Live broadcast dot halo */}
        <radialGradient id={`stv-live-halo-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={liveColor} stopOpacity="0.55" />
          <stop offset="100%" stopColor={liveColor} stopOpacity="0" />
        </radialGradient>

        <clipPath id={`stv-screen-clip-${uid}`}>
          <rect x="5.5" y="7.5" width="33" height="24" rx="5.5" />
        </clipPath>
      </defs>

      {/* Ambient glow */}
      <circle cx="22" cy="21" r="20.5" fill={`url(#stv-aura-${uid})`} />

      {/* TV widescreen bezel */}
      <rect
        x="2.5"
        y="4.5"
        width="39"
        height="30"
        rx="8.5"
        fill={`url(#stv-chassis-${uid})`}
        stroke={`url(#stv-rim-${uid})`}
        strokeWidth="1.4"
      />

      {/* Inner OLED screen */}
      <rect
        x="5.5"
        y="7.5"
        width="33"
        height="24"
        rx="5.5"
        fill={`url(#stv-screen-${uid})`}
        stroke="#FFFFFF"
        strokeOpacity="0.06"
        strokeWidth="0.75"
      />

      {/* Clipped screen lighting effects */}
      <g clipPath={`url(#stv-screen-clip-${uid})`}>
        <rect x="5.5" y="7.5" width="33" height="24" fill={`url(#stv-core-${uid})`} />
        <path d="M5.5 7.5 H24.5 L12.5 31.5 H5.5 Z" fill="#FFFFFF" fillOpacity="0.045" />
      </g>

      {/* Top bezel specular catchlight */}
      <path
        d="M11 5.2 H33"
        stroke="#FFFFFF"
        strokeOpacity="0.4"
        strokeWidth="0.9"
        strokeLinecap="round"
      />

      {/* Geometric broadcast S monogram */}
      <path
        d="M17.4 11.2 L30.8 11.2 L29.6 14.5 L18.4 14.5 L17.8 17.8 L27.3 17.8 L29.6 20.1 L28.9 25.7 L26.3 27.8 L13.0 27.8 L14.2 24.5 L25.2 24.5 L25.8 21.2 L16.3 21.2 L14.0 18.9 L14.7 13.3 Z"
        fill={`url(#stv-s-${uid})`}
      />
      <path
        d="M17.6 11.55 H30.5"
        stroke="#FFFFFF"
        strokeOpacity="0.75"
        strokeWidth="0.8"
        strokeLinecap="round"
      />

      {/* Live on-air signal indicator */}
      <circle cx="34.9" cy="10.7" r="3.4" fill={`url(#stv-live-halo-${uid})`} />
      <circle cx="34.9" cy="10.7" r="1.55" fill={liveColor} />
      <circle cx="34.45" cy="10.25" r="0.55" fill="#FFFFFF" fillOpacity="0.9" />

      {/* Minimalist floating TV horizon base */}
      <rect x="14.5" y="37.8" width="15" height="2.4" rx="1.2" fill={`url(#stv-stand-${uid})`} />
    </svg>
  );
}

type Size = keyof typeof ICON_SIZES;

export interface StrogoLogoProps {
  className?: string;
  showText?: boolean;
  size?: Size;
  /** Если задан — обёртка Link (react-router) */
  to?: string;
  tone?: LogoTone;
}

export function StrogoLogo({
  className = '',
  showText = true,
  size = 'md',
  to,
  tone = 'soft',
}: StrogoLogoProps) {
  const px = ICON_SIZES[size];
  const wordSizes = {
    sm: 'text-[15px]',
    md: 'text-[18px]',
    lg: 'text-[22px]',
  } as const;
  const tvBadgeSizes = {
    sm: 'px-1.5 py-[2px] text-[10px] rounded-[5px]',
    md: 'px-2 py-[3px] text-[11px] rounded-[6px]',
    lg: 'px-2.5 py-[3.5px] text-xs rounded-[7px]',
  } as const;

  const wordmark = (
    <span className="vl-display inline-flex select-none items-center gap-1.5 whitespace-nowrap leading-none">
      <span
        className={`${wordSizes[size]} bg-gradient-to-b from-ink via-ink to-ink-muted bg-clip-text font-extrabold uppercase tracking-[0.04em] text-transparent`}
      >
        STROGO
      </span>
      <span
        className={`${tvBadgeSizes[size]} inline-flex items-center justify-center font-black uppercase tracking-[0.08em] ring-1 ring-white/25`}
        style={{
          background: 'var(--stv-btn-grad, linear-gradient(135deg, var(--stv-accent-light, #FFE066) 0%, var(--color-kick, #FFB800) 58%, var(--stv-accent-end, #EA580C) 100%))',
          color: 'var(--stv-on-accent, #111216)',
          boxShadow: '0 2px 12px var(--color-kick-glow, rgba(255, 184, 0, 0.34))',
        }}
      >
        TV
      </span>
    </span>
  );

  const inner = (
    <>
      <StrogoLogoMark size={px} tone={tone} />
      {showText && wordmark}
    </>
  );

  const wrapClass = `inline-flex items-center gap-2.5 ${className}`;

  if (to) {
    const hover =
      tone === 'soft'
        ? 'transition-opacity hover:opacity-95'
        : 'rounded-lg transition-transform hover:scale-105 active:scale-95';
    return (
      <Link to={to} className={`${wrapClass} outline-none ${hover}`}>
        {inner}
      </Link>
    );
  }

  return <span className={wrapClass}>{inner}</span>;
}
