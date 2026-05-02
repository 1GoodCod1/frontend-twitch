import type { Giveaway } from '../../api/giveaways.api';
import ActiveGiveawayCard from './ActiveGiveawayCard';
import { glassPanelEmeraldAccent, sectionTitleEmerald } from './dashboardUi';

interface ActiveGiveawaysSectionProps {
  activeGiveaways: Giveaway[];
  getParticipantCount: (giveawayId: string) => number;
  getTimerRemaining: (giveawayId: string) => string;
  /** Сколько уже выбрано победителей (status WON) для этого розыгрыша. */
  getWonCount: (giveawayId: string) => number;
  isExtending: boolean;
  isEnding: boolean;
  deletingGiveawayId: string | null;
  canCreateAnother: boolean;
  onSelectWinner: (giveawayId: string) => void;
  onExtend: (giveawayId: string, minutes: number) => void;
  onEndGiveaway: (giveawayId: string) => void;
  onDeleteGiveaway: (giveawayId: string) => void;
  onCreateAnother: () => void;
}

export default function ActiveGiveawaysSection({
  activeGiveaways,
  getParticipantCount,
  getTimerRemaining,
  getWonCount,
  isExtending,
  isEnding,
  deletingGiveawayId,
  canCreateAnother,
  onSelectWinner,
  onExtend,
  onEndGiveaway,
  onDeleteGiveaway,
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
            className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-3 py-2 text-sm font-semibold text-white shadow-[0_8px_32px_-8px_rgba(124,58,237,0.45)] transition-all hover:from-violet-500 hover:to-fuchsia-500 hover:shadow-[0_10px_36px_-8px_rgba(124,58,237,0.5)]"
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
              wonCount={getWonCount(g.id)}
              isExtending={isExtending}
              isEnding={isEnding}
              isDeleting={deletingGiveawayId === g.id}
              canDeleteGiveaway={getWonCount(g.id) === 0}
              onSelectWinner={() => onSelectWinner(g.id)}
              onExtend={(mins) => onExtend(g.id, mins)}
              onEnd={() => onEndGiveaway(g.id)}
              onDelete={() => onDeleteGiveaway(g.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
