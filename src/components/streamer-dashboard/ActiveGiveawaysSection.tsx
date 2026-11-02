import { useTranslation } from 'react-i18next';
import type { Giveaway } from '../../api/giveaways.api';
import ActiveGiveawayCard from './ActiveGiveawayCard';
import { glassPanel } from './dashboardUi';
import { PanelHeading } from './PanelHeading';
import { SparkIcon } from '../public-giveaway/PublicGiveawayIcons';

interface ActiveGiveawaysSectionProps {
  activeGiveaways: Giveaway[];
  getParticipantLobby: (giveawayId: string) => { joined: number; eligible: number };
  getTimerRemaining: (giveawayId: string) => string;
  getWonCount: (giveawayId: string) => number;
  getWonWinners: (giveawayId: string) => { id: string; nick: string }[];
  hiddenStatsWinnerId: string | null;
  isExtending: boolean;
  isEnding: boolean;
  deletingGiveawayId: string | null;
  canCreateAnother: boolean;
  onSelectWinner: (giveawayId: string) => void;
  pickStyleById: Record<string, 'instant' | 'grid'>;
  onPickStyle: (giveawayId: string, style: 'instant' | 'grid') => void;
  onOpenGrid: (giveawayId: string, count: number) => void;
  onExtend: (giveawayId: string, minutes: number) => void;
  onEndGiveaway: (giveawayId: string) => void;
  onCreateAnother: () => void;
}

export default function ActiveGiveawaysSection({
  activeGiveaways,
  getParticipantLobby,
  getTimerRemaining,
  getWonCount,
  getWonWinners,
  hiddenStatsWinnerId,
  isExtending,
  isEnding,
  deletingGiveawayId,
  canCreateAnother,
  onSelectWinner,
  pickStyleById,
  onPickStyle,
  onOpenGrid,
  onExtend,
  onEndGiveaway,
  onCreateAnother,
}: ActiveGiveawaysSectionProps) {
  const { t } = useTranslation();
  return (
    <section className={`${glassPanel} vl-topline relative flex h-full min-h-[28rem] flex-1 flex-col gap-4 p-4 xl:min-h-0`}>
      <PanelHeading
        icon={<SparkIcon className="h-5 w-5" />}
        tone="mint"
        title={t('activeGiveaways.title')}
        count={activeGiveaways.length}
      >
        {canCreateAnother && (
          <button
            type="button"
            onClick={onCreateAnother}
            className="rounded-md border border-line bg-peach/12 px-3 py-1.5 text-[12px] font-medium text-peach transition-colors hover:bg-peach/20"
          >
            {t('activeGiveaways.createAnother')}
          </button>
        )}
      </PanelHeading>
      {activeGiveaways.length === 0 ? (
        <div className="vl-stage relative flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden rounded-lg border border-dashed border-line/80 px-6 text-center">
          <SparkIcon className="relative h-10 w-10 text-peach" />
          <p className="relative max-w-sm text-sm leading-relaxed text-haze">{t('activeGiveaways.empty')}</p>
        </div>
      ) : (
        <div
          className={`grid min-h-0 flex-1 gap-3 ${
            activeGiveaways.length > 1 ? 'xl:grid-cols-2' : 'grid-cols-1'
          }`}
        >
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
                onSelectWinner={() => onSelectWinner(g.id)}
                pickStyle={pickStyleById[g.id] ?? 'instant'}
                onPickStyle={(style) => onPickStyle(g.id, style)}
                onOpenGrid={() => onOpenGrid(g.id, lobby.joined)}
                onExtend={(mins) => onExtend(g.id, mins)}
                onEnd={() => onEndGiveaway(g.id)}
                wonWinners={getWonWinners(g.id)}
                hiddenStatsWinnerId={hiddenStatsWinnerId}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
