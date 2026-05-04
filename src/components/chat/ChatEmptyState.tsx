import { memo } from 'react';
import { useTranslation } from 'react-i18next';

interface ChatEmptyStateProps {
  isConnected: boolean;
  isActive: boolean;
  isRestarting: boolean;
}

export const ChatEmptyState = memo(function ChatEmptyState({
  isConnected,
  isActive,
  isRestarting,
}: ChatEmptyStateProps) {
  const { t } = useTranslation();
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
      <p className="text-sm text-zinc-500">
        {isConnected ? t('chat.emptyConnected') : t('chat.emptyDisconnected')}
      </p>
      {!isActive && !isRestarting && isConnected && (
        <p className="text-xs text-zinc-500 mt-1">{t('chat.inactiveHint')}</p>
      )}
    </div>
  );
});
