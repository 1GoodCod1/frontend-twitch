import { memo } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation();

  return (
    <div className="relative flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] px-3 py-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <div className="shrink-0" aria-hidden>
          <LottieChatIcon size={28} className="opacity-90" />
        </div>
        <span className="min-w-0 truncate text-sm font-semibold text-white">{t('chat.twitchChat')}</span>
        <ConnectionBadge isConnected={isConnected} />
      </div>
      {isActive && !unifiedChat && <ParticipantsBadge count={participantCount} />}
      {isActive && unifiedChat && (
        <span className="shrink-0 max-w-[min(100%,16rem)] text-right text-xs leading-snug text-zinc-400">
          {t('chat.unifiedSubtitle')}
        </span>
      )}
    </div>
  );
});

function ConnectionBadge({ isConnected }: { isConnected: boolean }) {
  const { t } = useTranslation();
  if (isConnected) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-emerald-400">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        {t('chat.connected')}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-xs text-zinc-500">
      <span className="w-2 h-2 rounded-full bg-zinc-500" />
      {t('chat.disconnected')}
    </span>
  );
}

function ParticipantsBadge({ count }: { count: number }) {
  const { t, i18n } = useTranslation();
  const loc = i18n.language.startsWith('ru') ? 'ru' : 'en';
  return (
    <div
      className="@container flex min-w-0 shrink-0 flex-col items-end text-right"
      role="status"
      aria-label={t('chat.participantsAria', { count })}
    >
      <span className="text-[0.6875rem] font-medium text-zinc-500 sm:text-xs">{t('chat.participantsLabel')}</span>
      <span className={`mt-0.5 max-w-full whitespace-nowrap ${participantCountNumberClassChat(count)}`}>
        {formatParticipantCount(count, loc)}
      </span>
    </div>
  );
}
