import type { Giveaway } from '../../api/giveaways.api';
import ActiveGiveawayCard from './ActiveGiveawayCard';
import { glassPanelEmeraldAccent, sectionTitleEmerald } from './dashboardUi';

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
    <section className={`${glassPanelEmeraldAccent} flex flex-col gap-4 p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={sectionTitleEmerald}>Активные розыгрыши</h2>
        {canCreateAnother && (
          <button
            type="button"
            onClick={onCreateAnother}
            className="rounded-xl bg-twitch-purple px-3 py-2 text-sm font-semibold text-white shadow-[0_8px_28px_-6px_rgba(145,70,255,0.45)] transition-all hover:bg-[#7c3aed] hover:shadow-[0_12px_32px_-6px_rgba(145,70,255,0.55)]"
          >
            Создать ещё 1 розыгрыш
          </button>
        )}
      </div>
      {activeGiveaways.length === 0 ? (
        <p className="py-10 text-center text-sm leading-relaxed text-zinc-500">
          Нет активных розыгрышей. Создайте розыгрыш слева.
        </p>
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
