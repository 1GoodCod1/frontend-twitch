import { useCallback, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import type { Winner } from '../../api/winners.api';
import { dockButton, glassPanel } from './dashboardUi';

interface WinnersHistoryPanelProps {
  winnersLoading: boolean;
  recentWinners: Winner[];
  endedWinners: Winner[];
  onSelectWinner: (winner: Winner) => void;
}

export default function WinnersHistoryPanel({
  winnersLoading,
  recentWinners,
  endedWinners,
  onSelectWinner,
}: WinnersHistoryPanelProps) {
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
      <button type="button" onClick={() => setOpen(true)} className={dockButton}>
        <span className="truncate">{t('winnersHistory.title')}</span>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-4"
            role="presentation"
            onClick={close}
          >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`${glassPanel} relative flex max-h-[min(85vh,640px)] w-full max-w-md flex-col overflow-hidden shadow-2xl shadow-black`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-mist/[0.06] px-5 py-4">
              <h2 id={titleId} className="vl-display text-lg font-semibold text-mist">
                {t('winnersHistory.title')}
              </h2>
              <button
                type="button"
                onClick={close}
                className="text-[12px] font-medium text-shade transition-colors hover:text-mist"
              >
                {t('giveawayHistory.close')}
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              {winnersLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
                </div>
              ) : recentWinners.length === 0 ? (
                <p className="py-12 text-center text-sm text-shade">{t('winnersHistory.empty')}</p>
              ) : (
                <div className="space-y-1">
                  {recentWinners.map((winner) => (
                    <button
                      type="button"
                      key={winner.id}
                      onClick={() => {
                        onSelectWinner(winner);
                        close();
                      }}
                      className="w-full rounded-xl border border-mist/[0.04] bg-veil/60 px-3 py-2.5 text-left transition-colors hover:border-peach/25 hover:bg-mist/[0.03]"
                    >
                      <div className="flex items-center gap-3">
                        {getTwitchAvatarUrl(winner.user?.twitchAvatar, 50) ? (
                          <img
                            src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 50)}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mist/5">
                            <span className="text-[10px] text-shade">?</span>
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-mist">{winner.twitchUsername}</p>
                          <p className="mt-0.5 truncate text-[11px] text-shade">
                            {format(new Date(winner.wonAt), 'd MMM, HH:mm', { locale: dfLocale })}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {recentWinners.length > 0 && endedWinners.length > 10 && (
              <p className="shrink-0 border-t border-mist/[0.06] px-5 py-3 text-center font-num text-[11px] text-shade">
                {t('winnersHistory.total', { count: endedWinners.length })}
              </p>
            )}
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
