import { useTranslation } from 'react-i18next';
import type { ActivePublicGiveaway } from '../../types/public-giveaway';
import { EmptyParticipants } from './EmptyParticipants';
import { GiveawayColumn } from './GiveawayColumn';
import { ParticipantsIcon } from './PublicGiveawayIcons';
import { panel, sectionHeadingIcon, sectionHeadingText } from './publicGiveawayUi';

interface ParticipantsSectionProps {
  giveaways: ActivePublicGiveaway[];
  hasActive: boolean;
  onStopOne: (g: ActivePublicGiveaway) => void;
  onEntryEnded: (id: string) => void;
  isStopping?: boolean;
}

export function ParticipantsSection({ giveaways, hasActive, onStopOne, onEntryEnded, isStopping = false }: ParticipantsSectionProps) {
  const { t } = useTranslation();

  return (
    <section className={`${panel} flex min-h-[560px] flex-col overflow-hidden p-6 lg:min-h-0`}>
      <h2 className="mb-5 flex shrink-0 items-center gap-2.5 text-sm font-black uppercase tracking-[0.14em]">
        <span className={sectionHeadingIcon}>
          <ParticipantsIcon className="h-4 w-4" />
        </span>
        <span className={sectionHeadingText}>{t('publicGiveaway.participantsTitle')}</span>
      </h2>

      {!hasActive ? (
        <EmptyParticipants hint={t('publicGiveaway.emptyHint')} />
      ) : (
        <div className={`grid flex-1 gap-5 lg:min-h-0 ${giveaways.length > 1 ? 'lg:grid-cols-2' : 'grid-cols-1'}`}>
          {giveaways.map((g) => (
            <GiveawayColumn key={g.id} giveaway={g} onStop={() => onStopOne(g)} onEntryEnded={onEntryEnded} isStopping={isStopping} />
          ))}
        </div>
      )}
    </section>
  );
}
