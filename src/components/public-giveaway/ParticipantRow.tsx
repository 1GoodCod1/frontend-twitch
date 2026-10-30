import { memo } from 'react';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import type { PublicParticipant } from '../../hooks/usePublicGiveawaySocket';

interface ParticipantRowProps {
  participant: PublicParticipant;
}

/**
 * memo: объект participant стабилен по ссылке (addParticipants пушит тот же объект),
 * поэтому при батч-апдейтах существующие строки НЕ перерисовываются — рендерятся
 * только новые. Иначе на каждый батч пересчитывались все ≤400 строк + avatarStyle,
 * что забивало main-thread и делало счётчик «рваным».
 */
export const ParticipantRow = memo(function ParticipantRow({ participant }: ParticipantRowProps) {
  return (
    <div className="pubg-row-in flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-mist/[0.04]">
      <span
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full font-num text-[11px] font-medium text-dusk"
        style={avatarStyle(participant.username)}
      >
        {initialOf(participant.username)}
      </span>
      <span className="truncate text-sm text-mist">{participant.username}</span>
    </div>
  );
});
