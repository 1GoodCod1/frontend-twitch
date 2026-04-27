import { memo } from 'react';
import LottieChatIcon from '../LottieChatIcon';
import { formatParticipantCount, participantCountNumberClassChat } from '../../utils/participantCountUi';

interface ChatHeaderProps {
  isConnected: boolean;
  isActive: boolean;
  unifiedChat: boolean;
  participantCount: number;
}

export const ChatHeader = memo(function ChatHeader({
  isConnected,
  isActive,
  unifiedChat,
  participantCount,
}: ChatHeaderProps) {
  return (
    <div className="relative flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <div
          className="shrink-0 [filter:invert(58%)_sepia(98%)_saturate(500%)_hue-rotate(110deg)]"
          aria-hidden
        >
          <LottieChatIcon size={28} className="opacity-90" />
        </div>
        <span className="min-w-0 truncate text-sm font-semibold text-white">Чат Twitch</span>
        <ConnectionBadge isConnected={isConnected} />
      </div>
      {isActive && !unifiedChat && <ParticipantsBadge count={participantCount} />}
      {isActive && unifiedChat && (
        <span className="shrink-0 max-w-[min(100%,16rem)] text-right text-xs leading-snug text-zinc-400">
          Единый чат по всем активным розыгрышам
        </span>
      )}
    </div>
  );
});

function ConnectionBadge({ isConnected }: { isConnected: boolean }) {
  if (isConnected) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-emerald-400">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        Подключено
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-xs text-zinc-500">
      <span className="w-2 h-2 rounded-full bg-zinc-500" />
      Нет подключения
    </span>
  );
}

function ParticipantsBadge({ count }: { count: number }) {
  return (
    <div
      className="@container flex min-w-0 shrink-0 flex-col items-end text-right"
      role="status"
      aria-label={`Участников: ${count}`}
    >
      <span className="text-[0.6875rem] font-medium text-zinc-500 sm:text-xs">Участников</span>
      <span className={`mt-0.5 max-w-full whitespace-nowrap ${participantCountNumberClassChat(count)}`}>
        {formatParticipantCount(count)}
      </span>
    </div>
  );
}
