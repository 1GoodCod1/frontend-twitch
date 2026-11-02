import type { ReactNode } from 'react';

/**
 * Шапка панели в панели стримера: иконка в пастельном кружке, заголовок
 * засечным-гротеском темы и место под действия справа. Тот же приём, что и на
 * публичных страницах, — панель читается как карточка, а не как таблица.
 */

const TONES = {
  peach: 'text-peach',
  lilac: 'text-lilac',
  mint: 'text-mint',
  rose: 'text-rose',
} as const;

export type PanelTone = keyof typeof TONES;

export function PanelHeading({
  icon,
  title,
  tone = 'lilac',
  count,
  children,
  className = '',
}: {
  icon: ReactNode;
  title: string;
  tone?: PanelTone;
  /** Число справа от заголовка — сколько элементов в разделе. */
  count?: number;
  /** Действия панели (кнопки), прижимаются вправо. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex shrink-0 items-center gap-2.5 ${className}`}>
      <span className={`shrink-0 ${TONES[tone]}`} aria-hidden>
        {icon}
      </span>
      <h2 className="vl-display min-w-0 truncate text-[1.1rem] font-semibold text-mist">{title}</h2>
      {typeof count === 'number' && count > 0 && (
        <span className="shrink-0 rounded-full border border-line/70 bg-veil/80 px-2.5 py-0.5 font-num text-[11px] font-semibold tabular-nums text-haze">
          {count}
        </span>
      )}
      {children && <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
