import type { StreamerSite } from '../../api/sites.api';

const FALLBACK_COLORS = ['#ff8a33', '#5b9cf6', '#4ade9a', '#9d8df1', '#ff4655', '#f5c542', '#5eead4'];

function colorFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length];
}

/** Лого сайта; нет картинки — цветной квадрат с первой буквой. */
export function SiteLogo({
  site,
  name,
  size = 20,
  className = '',
}: {
  site?: Pick<StreamerSite, 'name' | 'logo'> | null;
  name?: string;
  size?: number;
  className?: string;
}) {
  const label = site?.name ?? name ?? '?';
  const style = { width: size, height: size };
  if (site?.logo) {
    return <img src={site.logo} alt="" style={style} className={`shrink-0 object-cover ${className}`} draggable={false} />;
  }
  return (
    <span
      style={{ ...style, background: colorFor(label), fontSize: Math.max(9, size * 0.5) }}
      className={`hud-num inline-grid shrink-0 place-items-center text-[#0b0f14] ${className}`}
      aria-hidden
    >
      {label.trim().slice(0, 1).toUpperCase() || '?'}
    </span>
  );
}
