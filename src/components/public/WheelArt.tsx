import { useId } from 'react';

/** Колесо фортуны для карточки «Аукцион»: SVG, цвета — акцент темы, объём — светом и тенью */

const ACCENT = 'var(--color-kick)';
const GRAPHITE = '#30333a';
const SILVER = '#d9dbe2';

export function WheelArt({ className = '' }: { className?: string }) {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '');
  const gloss = `wg${raw}`;
  const rim = `wr${raw}`;
  const shadow = `ws${raw}`;
  const cx = 110;
  const cy = 108;
  const r = 84;
  const colors = [ACCENT, GRAPHITE, SILVER, GRAPHITE, ACCENT, GRAPHITE, SILVER, GRAPHITE];
  const wedge = (i: number) => {
    const a0 = (i / colors.length) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / colors.length) * Math.PI * 2 - Math.PI / 2;
    const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
    const p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
    return `M${cx},${cy} L${p0[0]},${p0[1]} A${r},${r} 0 0 1 ${p1[0]},${p1[1]} Z`;
  };
  return (
    <svg viewBox="0 0 240 230" className={className} aria-hidden>
      <defs>
        <radialGradient id={gloss} cx="0.33" cy="0.28" r="0.7">
          <stop offset="0" stopColor="white" stopOpacity="0.75" />
          <stop offset="0.22" stopColor="white" stopOpacity="0.18" />
          <stop offset="0.5" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={rim} cx="0.42" cy="0.38" r="0.68">
          <stop offset="0.55" stopColor="black" stopOpacity="0" />
          <stop offset="1" stopColor="black" stopOpacity="0.5" />
        </radialGradient>
        <filter id={shadow} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>
      <ellipse cx={cx + 14} cy={cy + r + 18} rx={r * 0.9} ry={14} fill="black" opacity="0.45" filter={`url(#${shadow})`} />
      <g transform={`rotate(-12 ${cx} ${cy})`}>
        {/* толщина колеса */}
        <circle cx={cx + 9} cy={cy + 12} r={r} fill={GRAPHITE} />
        <circle cx={cx + 9} cy={cy + 12} r={r} fill="rgba(0,0,0,0.45)" />
        {colors.map((c, i) => (
          <path key={i} d={wedge(i)} fill={c} />
        ))}
        <circle cx={cx} cy={cy} r={r} fill={`url(#${rim})`} />
        <circle cx={cx} cy={cy} r={r} fill={`url(#${gloss})`} />
        <circle cx={cx} cy={cy} r={r - 1} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return <circle key={i} cx={cx + (r - 7) * Math.cos(a)} cy={cy + (r - 7) * Math.sin(a)} r="2.6" fill="white" opacity="0.85" />;
        })}
      </g>
      {/* ступица */}
      <circle cx={cx} cy={cy} r={16} fill={SILVER} />
      <circle cx={cx} cy={cy} r={16} fill={`url(#${rim})`} />
      <circle cx={cx} cy={cy} r={16} fill={`url(#${gloss})`} />
      {/* стрелка */}
      <polygon points={`${cx - 13},${cy - r - 22} ${cx + 13},${cy - r - 22} ${cx},${cy - r + 8}`} fill={ACCENT} />
      <polygon points={`${cx},${cy - r - 22} ${cx + 13},${cy - r - 22} ${cx},${cy - r + 8}`} fill="rgba(0,0,0,0.3)" />
    </svg>
  );
}
