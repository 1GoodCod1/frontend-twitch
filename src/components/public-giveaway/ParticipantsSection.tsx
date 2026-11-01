import { useTranslation } from 'react-i18next';
import type { ActivePublicGiveaway } from '../../types/public-giveaway';
import { EmptyParticipants } from './EmptyParticipants';
import { GiveawayColumn } from './GiveawayColumn';

interface ParticipantsSectionProps {
  giveaways: ActivePublicGiveaway[];
  hasActive: boolean;
  onStopOne: (g: ActivePublicGiveaway) => void;
  onEntryEnded: (id: string) => void;
  isStopping?: boolean;
}

export function ParticipantsSection({ giveaways, hasActive, onStopOne, onEntryEnded, isStopping = false }: ParticipantsSectionProps) {
  const { t } = useTranslation();

  if (!hasActive) {
    return (
      <section className="flex min-h-[360px] flex-1 min-w-0 flex-col lg:min-h-0">
        <EmptyParticipants title={t('publicGiveaway.participantsTitle')} hint={t('publicGiveaway.emptyHint')} />
      </section>
    );
  }

  return (
    <section
      className={`grid min-h-[420px] flex-1 min-w-0 gap-4 lg:min-h-0 ${
        giveaways.length > 1 ? 'lg:grid-cols-2' : 'grid-cols-1'
      }`}
    >
      {giveaways.map((g) => (
        <GiveawayColumn
          key={g.id}
          giveaway={g}
          onStop={() => onStopOne(g)}
          onEntryEnded={onEntryEnded}
          isStopping={isStopping}
        />
      ))}
    </section>
  );
}
