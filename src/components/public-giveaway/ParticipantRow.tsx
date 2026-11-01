import { memo } from 'react';
import type { PublicParticipant } from '../../hooks/usePublicGiveawaySocket';

interface ParticipantRowProps {
  participant: PublicParticipant;
}

/**
 * Строка участника: только никнейм на стильной плашке без кругляшей-аватарок.
 * Быстрый рендер, чистый контрастный шрифт.
 */
export const ParticipantRow = memo(function ParticipantRow({ participant }: ParticipantRowProps) {
  return (
    <div className="pubg-row-in group flex items-center justify-between gap-2 rounded-lg border border-mist/[0.07] bg-veil/40 px-3 py-2 transition-all duration-150 hover:border-peach/35 hover:bg-veil/85 hover:shadow-sm">
      <span className="truncate font-ui text-[13px] font-medium text-mist transition-colors group-hover:text-white">
        {participant.username}
      </span>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-mist/20 transition-colors group-hover:bg-peach" aria-hidden />
    </div>
  );
});
