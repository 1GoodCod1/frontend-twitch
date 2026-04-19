import type { Giveaway } from '../../api/giveaways.api';
import ActiveGiveawayCard from './ActiveGiveawayCard';

interface ActiveGiveawaysSectionProps {
  activeGiveaways: Giveaway[];
  getParticipantCount: (giveawayId: string) => number;
  getTimerRemaining: (giveawayId: string) => string;
  hasWinnerForGiveaway: (giveawayId: string) => boolean;
  isExtending: boolean;
  isEnding: boolean;
  canCreateAnother: boolean;
  onSelectWinner: (giveawayId: string) => void;
  onExtend: (giveawayId: string, minutes: number) => void;
  onEndGiveaway: (giveawayId: string) => void;
  onCreateAnother: () => void;
}

export default function ActiveGiveawaysSection({
  activeGiveaways,
  getParticipantCount,
  getTimerRemaining,
  hasWinnerForGiveaway,
  isExtending,
  isEnding,
  canCreateAnother,
  onSelectWinner,
  onExtend,
  onEndGiveaway,
  onCreateAnother,
}: ActiveGiveawaysSectionProps) {
  return (
    <section className="rounded-xl border border-emerald-800/50 bg-emerald-500/5 p-4 flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-semibold text-emerald-400/90 uppercase tracking-wider">
          Активные розыгрыши
        </h2>
        {canCreateAnother && (
          <button
            type="button"
            onClick={onCreateAnother}
            className="px-3 py-2 rounded-xl text-sm font-semibold bg-violet-600 hover:bg-violet-500 text-white shadow-lg shadow-violet-500/25 transition-colors"
          >
            Создать ещё 1 розыгрыш
          </button>
        )}
      </div>
      {activeGiveaways.length === 0 ? (
        <p className="text-zinc-500 text-sm py-4">Нет активных розыгрышей. Создайте розыгрыш слева.</p>
      ) : (
        <div className="flex flex-col gap-4">
          {activeGiveaways.map((g) => (
            <ActiveGiveawayCard
              key={g.id}
              giveaway={g}
              participantCount={getParticipantCount(g.id)}
              timerRemaining={getTimerRemaining(g.id)}
              hasWinner={hasWinnerForGiveaway(g.id)}
              isExtending={isExtending}
              isEnding={isEnding}
              onSelectWinner={() => onSelectWinner(g.id)}
              onExtend={(mins) => onExtend(g.id, mins)}
              onEnd={() => onEndGiveaway(g.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
