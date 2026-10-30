import type { ReactNode } from 'react';

/**
 * Шапка панели в панели стримера: иконка в пастельном кружке, заголовок
 * засечным-гротеском темы и место под действия справа. Тот же приём, что и на
 * публичных страницах, — панель читается как карточка, а не как таблица.
 */

const TONES = {
  peach: 'bg-peach/15 text-peach',
  lilac: 'bg-lilac/15 text-lilac',
  mint: 'bg-mint/15 text-mint',
  rose: 'bg-rose/15 text-rose',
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
    <div className={`flex shrink-0 items-center gap-3 ${className}`}>
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${TONES[tone]}`} aria-hidden>
        {icon}
      </span>
      <h2 className="vl-display min-w-0 truncate text-[1.05rem] font-semibold text-mist">{title}</h2>
      {typeof count === 'number' && count > 0 && (
        <span className="shrink-0 rounded-full bg-mist/[0.06] px-2.5 py-0.5 font-num text-[11px] tabular-nums text-haze">
          {count}
        </span>
      )}
      {children && <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
