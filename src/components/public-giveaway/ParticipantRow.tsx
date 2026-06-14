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
    <div className="pubg-row-in flex items-center gap-2.5 rounded-md bg-white/[0.04] px-2 py-1.5">
      <span
        className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-xs font-black text-white shadow-[inset_0_1px_2px_rgba(255,255,255,0.3)]"
        style={avatarStyle(participant.username)}
      >
        {initialOf(participant.username)}
      </span>
      <span className="truncate text-sm font-medium text-zinc-100">{participant.username}</span>
    </div>
  );
});
