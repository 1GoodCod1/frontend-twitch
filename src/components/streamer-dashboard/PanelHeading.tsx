import type { ReactNode } from 'react';

export type PanelTone = 'peach' | 'lilac' | 'mint' | 'rose';

export function PanelHeading({
  title,
  count,
  children,
  className = '',
}: {
  icon?: ReactNode;
  title: string;
  tone?: PanelTone;
  count?: number;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex shrink-0 items-center gap-3 border-b border-[#2e343c] pb-3 ${className}`}>
      <h2 className="min-w-0 truncate text-[15px] font-semibold text-mist">{title}</h2>
      {typeof count === 'number' && count > 0 && (
        <span className="shrink-0 font-num text-[13px] font-semibold tabular-nums text-haze">{count}</span>
      )}
      {children && <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
