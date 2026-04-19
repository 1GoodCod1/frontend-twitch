import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import type { Winner } from '../../api/winners.api';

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
    <section className="relative overflow-hidden rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-panel-elevated to-panel-elevated p-3 flex flex-col min-h-0">
      <div className="absolute top-0 right-0 w-16 h-16 bg-amber-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
      <h3 className="relative text-xs font-semibold text-amber-400/90 mb-2 uppercase tracking-wider shrink-0">
        История победителей
      </h3>
      {winnersLoading ? (
        <div className="flex items-center justify-center py-6 flex-1 min-h-0">
          <div className="w-7 h-7 border-2 border-emerald-800/50 border-t-amber-400/50 rounded-full animate-spin" />
        </div>
      ) : recentWinners.length === 0 ? (
        <p className="text-zinc-500 text-xs text-center py-4 flex-1">Нет победителей</p>
      ) : (
        <div className="space-y-0.5 overflow-y-auto pr-1 flex-1 min-h-0">
          {recentWinners.map((winner) => (
            <button
              type="button"
              key={winner.id}
              onClick={() => onSelectWinner(winner)}
              className="w-full text-left px-2 py-1 rounded-md bg-white/5 border border-emerald-800/50 hover:border-amber-500/30 hover:bg-amber-500/10 transition-colors"
            >
              <div className="flex items-center gap-1.5">
                {getTwitchAvatarUrl(winner.user?.twitchAvatar, 70) ? (
                  <img
                    src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 70)}
                    alt={winner.twitchUsername}
                    className="h-5 w-5 rounded-full object-cover shrink-0 ring-1 ring-emerald-800/50"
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
