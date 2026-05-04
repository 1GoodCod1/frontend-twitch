import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import type { Winner } from '../../api/winners.api';
import { glassPanel, sectionTitleMuted } from './dashboardUi';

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

  return (
    <section className={`${glassPanel} flex min-h-0 flex-1 flex-col overflow-hidden p-4`}>
      <h3 className={`${sectionTitleMuted} mb-3`}>{t('winnersHistory.title')}</h3>
      {winnersLoading ? (
        <div className="flex min-h-0 flex-1 items-center justify-center py-6">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/5 border-t-twitch-purple" />
        </div>
      ) : recentWinners.length === 0 ? (
        <p className="flex-1 py-8 text-center text-[10px] font-bold uppercase tracking-widest text-zinc-700">
          {t('winnersHistory.empty')}
        </p>
      ) : (
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {recentWinners.map((winner) => (
            <button
              type="button"
              key={winner.id}
              onClick={() => onSelectWinner(winner)}
              className="w-full rounded-xl border border-white/[0.03] bg-black/20 px-3 py-2 text-left transition-all hover:bg-white/[0.03] hover:border-white/5"
            >
              <div className="flex items-center gap-3">
                {getTwitchAvatarUrl(winner.user?.twitchAvatar, 50) ? (
                  <img
                    src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 50)}
                    alt={winner.twitchUsername}
                    className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-white/10 shadow-sm"
                  />
                ) : (
                  <div className="h-7 w-7 rounded-full bg-white/5 flex items-center justify-center shrink-0">
                    <span className="text-zinc-600 text-[8px]">?</span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-white truncate leading-tight">{winner.twitchUsername}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-[9px] font-bold text-zinc-500 tabular-nums">
                      {format(new Date(winner.wonAt), 'HH:mm', { locale: dfLocale })}
                    </p>
                    <span className="h-0.5 w-0.5 rounded-full bg-zinc-800" />
                    <p className="text-[9px] font-medium text-zinc-500 truncate">
                      {winner.giveaway?.title || t('winnersHistory.defaultTitle')}
                    </p>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      {recentWinners.length > 0 && endedWinners.length > 10 && (
        <p className="text-[9px] font-bold uppercase tracking-widest text-zinc-800 text-center mt-3 shrink-0">
          {t('winnersHistory.total', { count: endedWinners.length })}
        </p>
      )}
    </section>
  );
}
