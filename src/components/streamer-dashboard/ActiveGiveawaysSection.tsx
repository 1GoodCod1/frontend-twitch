import { useTranslation } from 'react-i18next';
import type { Giveaway } from '../../api/giveaways.api';
import ActiveGiveawayCard from './ActiveGiveawayCard';
import { glassPanel, sectionTitleMuted } from './dashboardUi';

interface ActiveGiveawaysSectionProps {
  activeGiveaways: Giveaway[];
  getParticipantLobby: (giveawayId: string) => { joined: number; eligible: number };
  getTimerRemaining: (giveawayId: string) => string;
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
  getParticipantLobby,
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
  const { t } = useTranslation();
  return (
    <section className={`${glassPanel} flex flex-col gap-3 p-4`}>
      <div className="flex items-center justify-between gap-4">
        <h2 className={sectionTitleMuted}>{t('activeGiveaways.title')}</h2>
        {canCreateAnother && (
          <button
            type="button"
            onClick={onCreateAnother}
            className="rounded-lg bg-twitch-purple/10 border border-twitch-purple/20 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-twitch-purple transition-all hover:bg-twitch-purple/20 active:scale-95"
          >
            {t('activeGiveaways.createAnother')}
          </button>
        )}
      </div>
      {activeGiveaways.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-[11px] font-medium text-zinc-600 uppercase tracking-widest">{t('activeGiveaways.empty')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {activeGiveaways.map((g) => {
            const lobby = getParticipantLobby(g.id);
            return (
              <ActiveGiveawayCard
                key={g.id}
                giveaway={g}
                participantJoined={lobby.joined}
                participantEligible={lobby.eligible}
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
            );
          })}
        </div>
      )}
    </section>
  );
}
