import { memo } from 'react';
import { useTranslation } from 'react-i18next';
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
    <div className="hud-head relative min-w-0 shrink-0 justify-between">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <span className="hud-title min-w-0 truncate text-[17px]">{t('chat.twitchChat')}</span>
        <ConnectionBadge isConnected={isConnected} />
      </div>
      {isActive && !unifiedChat && <ParticipantsBadge count={participantCount} />}
    </div>
  );
});

function ConnectionBadge({ isConnected }: { isConnected: boolean }) {
  const { t } = useTranslation();
  if (isConnected) {
    return (
      <span className="hud-label flex items-center gap-1.5 text-[var(--hud-win)]">
        <span className="h-1.5 w-1.5 bg-[var(--hud-win)] rounded-full" />
        {t('chat.connected')}
      </span>
    );
  }
  return (
    <span className="hud-label flex items-center gap-1.5">
      <span className="h-1.5 w-1.5 bg-mist/20 rounded-full" />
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
      <span className="text-[0.6875rem] font-medium text-shade sm:text-xs">{t('chat.participantsLabel')}</span>
      <span className={`mt-0.5 max-w-full whitespace-nowrap ${participantCountNumberClassChat(count)}`}>
        {formatParticipantCount(count, loc)}
      </span>
    </div>
  );
}
