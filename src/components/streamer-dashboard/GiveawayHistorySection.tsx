import { useCallback, useEffect, useId, useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { Giveaway } from '../../api/giveaways.api';
import { glassPanel, sectionTitleEmerald } from './dashboardUi';

interface GiveawayHistorySectionProps {
  endedGiveaways: Giveaway[];
}

export default function GiveawayHistorySection({ endedGiveaways }: GiveawayHistorySectionProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex w-full shrink-0 items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-3 text-left shadow-[0_20px_40px_-12px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.04] backdrop-blur-xl transition-colors hover:border-emerald-400/40 hover:bg-emerald-500/[0.1] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10]"
      >
        <span className={`${sectionTitleEmerald} text-[11px] sm:text-xs`}>История розыгрышей</span>
        <span className="flex items-center gap-2">
          {endedGiveaways.length > 0 && (
            <span className="rounded-lg border border-white/10 bg-black/30 px-2 py-0.5 text-[11px] tabular-nums text-zinc-400">
              {endedGiveaways.length}
            </span>
          )}
          <svg
            className="h-4 w-4 shrink-0 text-emerald-400/80 transition-transform group-hover:translate-x-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`${glassPanel} relative flex max-h-[min(85vh,640px)] w-full max-w-lg flex-col overflow-hidden p-0`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/35 to-transparent" />
            <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-emerald-500/10 blur-3xl" />

            <div className="relative flex shrink-0 items-start justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
              <h2 id={titleId} className={`${sectionTitleEmerald} pt-0.5`}>
                История розыгрышей
              </h2>
              <button
                type="button"
                onClick={close}
                className="flex shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.08] hover:text-white"
                aria-label="Закрыть"
              >
                <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                <span className="hidden sm:inline">Закрыть</span>
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {endedGiveaways.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">Нет завершённых розыгрышей</p>
              ) : (
                <ul className="space-y-1.5 pr-1">
                  {endedGiveaways.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2 text-xs leading-tight backdrop-blur-sm"
                    >
                      <span className="min-w-0 truncate font-medium text-white">{g.title || 'Розыгрыш'}</span>
                      <span className="shrink-0 tabular-nums text-[11px] text-zinc-500">
                        {g.endedAt ? format(new Date(g.endedAt), 'dd.MM.yy HH:mm', { locale: ru }) : '—'}
                      </span>
                      {(g._count?.winners ?? 0) > 0 && (
                        <span className="shrink-0 text-[11px] text-amber-400/90">Побед: {g._count!.winners}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
