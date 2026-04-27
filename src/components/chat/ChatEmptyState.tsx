import { memo } from 'react';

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
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
      <p className="text-sm text-zinc-500">
        {isConnected ? 'Пока нет сообщений из чата' : 'Нет подключения к чату'}
      </p>
      {!isActive && !isRestarting && isConnected && (
        <p className="text-xs text-zinc-500 mt-1">Розыгрыш не активен — сообщения только отображаются</p>
      )}
    </div>
  );
});
