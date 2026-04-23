import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import type { Winner } from '../../api/winners.api';
import { glassPanelAmberAccent, sectionTitleAmber } from './dashboardUi';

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
  return (
    <section
      className={`${glassPanelAmberAccent} relative flex min-h-0 flex-1 flex-col overflow-hidden p-3`}
    >
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-amber-400/12 blur-2xl" />
      <h3 className={`relative ${sectionTitleAmber} mb-2 shrink-0`}>История победителей</h3>
      {winnersLoading ? (
        <div className="flex min-h-0 flex-1 items-center justify-center py-6">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-amber-400/80" />
        </div>
      ) : recentWinners.length === 0 ? (
        <p className="flex-1 py-6 text-center text-xs text-zinc-500">Нет победителей</p>
      ) : (
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {recentWinners.map((winner) => (
            <button
              type="button"
              key={winner.id}
              onClick={() => onSelectWinner(winner)}
              className="w-full rounded-lg border border-zinc-700/40 bg-zinc-900/45 px-2 py-1.5 text-left transition-colors hover:border-amber-400/35 hover:bg-amber-500/[0.12]"
            >
              <div className="flex items-center gap-1.5">
                {getTwitchAvatarUrl(winner.user?.twitchAvatar, 70) ? (
                  <img
                    src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 70)}
                    alt={winner.twitchUsername}
                    className="h-5 w-5 shrink-0 rounded-full object-cover ring-1 ring-white/15"
                  />
                ) : (
                  <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                    <span className="text-zinc-500 text-[10px]">?</span>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-medium text-white truncate leading-tight">{winner.twitchUsername}</p>
                  <p className="text-[10px] text-zinc-500 truncate leading-tight">
                    {format(new Date(winner.wonAt), 'dd.MM.yy HH:mm', { locale: ru })}
                    {winner.giveaway && ` · ${winner.giveaway.title}`}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
      {recentWinners.length > 0 && endedWinners.length > 10 && (
        <p className="text-[10px] text-zinc-500 text-center mt-1 shrink-0">Всего: {endedWinners.length}</p>
      )}
    </section>
  );
}
