import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

export type BentoSize = 'hero' | 'wide' | 'small';

/** Место карточки в бенто-сетке (4 колонки на lg), размер заголовка и иллюстрации */
export const BENTO_LAYOUT: Record<BentoSize, { cell: string; art: string; title: string }> = {
  hero: {
    cell: 'sm:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[300px] lg:min-h-[360px]',
    art: 'bottom-4 right-4 w-[50%] max-w-[240px] sm:w-[38%] lg:bottom-6 lg:right-6 lg:w-[50%]',
    title: 'text-[38px] sm:text-[46px] lg:text-[56px]',
  },
  wide: {
    cell: 'sm:col-span-2 lg:col-span-2 min-h-[230px] sm:min-h-[170px]',
    art: 'bottom-3 right-5 w-[30%] max-w-[132px]',
    title: 'text-[28px] sm:text-[32px]',
  },
  small: {
    cell: 'min-h-[180px]',
    art: 'bottom-3 right-3 w-[44%] max-w-[128px]',
    title: 'text-[22px] sm:text-[24px]',
  },
};

/**
 * Бенто-карточка: крупный заголовок (первое слово белое, остальное — перелив акцента), 3D-арт в углу,
 * стрелка справа сверху. Одна на главную (/) и на кабинет стримера (/streamer/dashboard).
 * Подсказка — во всплывающем title, на карточке текста нет.
 */
export function BentoTile({
  to,
  href,
  onClick,
  title,
  hint,
  size = 'small',
  art,
  artClass,
  badge,
  className = '',
}: {
  /** Внутренняя ссылка */
  to?: string;
  /** Внешняя ссылка — откроется в новой вкладке */
  href?: string;
  /** Вместо ссылки — действие (например, открыть окно) */
  onClick?: () => void;
  title: string;
  hint?: string;
  size?: BentoSize;
  art?: ReactNode;
  artClass?: string;
  /** Плашка под заголовком: «2 идут», «@ассистент»… */
  badge?: ReactNode;
  className?: string;
}) {
  const L = BENTO_LAYOUT[size];
  const words = title.trim().split(/\s+/);
  const first = words.length > 1 ? words[0] : '';
  const rest = words.length > 1 ? words.slice(1).join(' ') : words[0];
  const external = !!href;

  const body = (
    <>
      {/* Мягкое свечение под иллюстрацией — цвет акцента */}
      <span
        className="pointer-events-none absolute -bottom-16 -right-16 h-56 w-56 rounded-full opacity-[0.16] blur-3xl transition-opacity duration-300 group-hover:opacity-[0.28]"
        style={{ background: 'var(--color-kick)' }}
        aria-hidden
      />
      {art && (
        <span
          className={`pointer-events-none absolute transition-transform duration-500 ease-out group-hover:-translate-y-2 group-hover:rotate-[-6deg] group-hover:scale-105 motion-reduce:transition-none ${artClass ?? L.art}`}
          aria-hidden
        >
          {art}
        </span>
      )}
      <span className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-shade transition-all duration-200 group-hover:bg-kick group-hover:text-[var(--stv-on-accent)]">
        <svg
          className={`h-4 w-4 transition-transform duration-200 ${external ? '-rotate-45' : 'group-hover:-rotate-45'}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      </span>
      <h3
        className={`relative max-w-[calc(100%-2.75rem)] font-sans font-extrabold uppercase leading-[0.95] tracking-[-0.02em] ${L.title}`}
      >
        {first && <span className="block text-mist">{first}</span>}
        <span className="block whitespace-nowrap bg-gradient-to-r from-[var(--color-kick)] to-[color-mix(in_srgb,var(--color-kick),white_45%)] bg-clip-text text-transparent">
          {rest}
        </span>
      </h3>
      {badge && <span className="relative mt-3 flex flex-wrap gap-1.5">{badge}</span>}
    </>
  );

  // rounded-[1rem], а не rounded-2xl: в кабинете .stv-shell срезает rounded-* до 6px
  const cls = `group relative flex flex-col overflow-hidden rounded-[1rem] bg-[var(--hud-bg-solid)] p-6 text-left transition-colors duration-200 hover:bg-[var(--hud-bg-3)] ${L.cell} ${className}`;
  const label = hint ? `${title}. ${hint}` : title;

  if (href) {
    return (
      <a href={href} target="_blank" rel="noreferrer" title={hint} aria-label={label} className={cls}>
        {body}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={hint} aria-label={label} className={cls}>
        {body}
      </button>
    );
  }
  return (
    <Link to={to ?? '/'} title={hint} aria-label={label} className={cls}>
      {body}
    </Link>
  );
}

/** Плашка в карточке: точка + текст */
export function BentoBadge({ children, live = false }: { children: ReactNode; live?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-extrabold uppercase tracking-wide ${
        live ? 'bg-[#eb0400] text-white shadow-[0_10px_20px_-8px_rgba(235,4,0,0.7)]' : 'bg-white/[0.07] text-haze'
      }`}
    >
      {live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" />}
      {children}
    </span>
  );
}
