import { useCallback, useEffect, useId, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { Giveaway } from '../../api/giveaways.api';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { glassPanel, sectionTitleMuted } from './dashboardUi';

interface GiveawayHistorySectionProps {
  endedGiveaways: Giveaway[];
}

export default function GiveawayHistorySection({ endedGiveaways }: GiveawayHistorySectionProps) {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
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
        className={`${glassPanel} group flex w-full shrink-0 items-center justify-between gap-3 px-4 py-2 text-left transition-all hover:bg-white/[0.02] active:scale-[0.99]`}
      >
        <span className={sectionTitleMuted}>{t('giveawayHistory.title')}</span>
        <span className="flex items-center gap-2">
          {endedGiveaways.length > 0 && (
            <span className="rounded bg-white/[0.03] border border-white/5 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-zinc-600">
              {endedGiveaways.length}
            </span>
          )}
          <svg
            className="h-3 w-3 shrink-0 text-zinc-600 transition-transform group-hover:translate-x-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0a0b10]/80 p-4 backdrop-blur-md"
          role="presentation"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`${glassPanel} relative flex max-h-[min(85vh,600px)] w-full max-w-md flex-col overflow-hidden p-0 shadow-2xl shadow-black`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.05] px-6 py-4 bg-white/[0.01]">
              <h2 id={titleId} className="text-xs font-black uppercase tracking-widest text-zinc-400">
                {t('giveawayHistory.modalTitle')}
              </h2>
              <button
                type="button"
                onClick={close}
                className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 hover:text-white transition-colors"
              >
                {t('giveawayHistory.close')}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
              {endedGiveaways.length === 0 ? (
                <p className="py-12 text-center text-[10px] font-bold uppercase tracking-widest text-zinc-800">
                  {t('giveawayHistory.empty')}
                </p>
              ) : (
                <ul className="space-y-1 pr-1">
                  {endedGiveaways.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.03] bg-black/20 px-4 py-2.5 text-[11px] transition-all hover:bg-white/[0.02]"
                    >
                      <span className="min-w-0 truncate font-bold text-zinc-300">
                        {g.title || t('giveawayHistory.defaultTitle')}
                      </span>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="tabular-nums text-[10px] font-medium text-zinc-600">
                          {g.endedAt ? format(new Date(g.endedAt), 'dd.MM.yy', { locale: dfLocale }) : '—'}
                        </span>
                        {(g._count?.winners ?? 0) > 0 && (
                          <span className="rounded bg-twitch-purple/5 border border-twitch-purple/10 px-1.5 py-0.5 text-[10px] font-black text-twitch-purple">
                            {g._count!.winners}
                          </span>
                        )}
                      </div>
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
