import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChatMessageRow } from './ChatMessageRow';
import { ChatEmptyState } from './ChatEmptyState';
import { useChatAutoScroll } from './hooks/useChatAutoScroll';
import { useParticipatingTracker } from './hooks/useParticipatingTracker';
import {
  ROW_HEIGHT_DEFAULT,
  ROW_HEIGHT_RICH,
  VIRTUALIZER_OVERSCAN,
} from './constants';
import type { ChatMessage } from './types';

interface ChatMessagesListProps {
  messages: ChatMessage[];
  isConnected: boolean;
  isActive: boolean;
  isRestarting: boolean;
}

export function ChatMessagesList({ messages, isConnected, isActive, isRestarting }: ChatMessagesListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: (index) => {
      const m = messages[index];
      const hasBadges = (m?.badges?.length ?? 0) > 0;
      const hasEmotes = m?.messageParts?.some((p) => p.type === 'emote') ?? false;
      return hasBadges || hasEmotes ? ROW_HEIGHT_RICH : ROW_HEIGHT_DEFAULT;
    },
    overscan: VIRTUALIZER_OVERSCAN,
  });

  useChatAutoScroll(scrollContainerRef, virtualizer, messages.length);
  const getStatus = useParticipatingTracker(messages);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div ref={scrollContainerRef} className="relative flex-1 overflow-y-auto p-3 min-h-0">
        {messages.length === 0 ? (
          <ChatEmptyState isConnected={isConnected} isActive={isActive} isRestarting={isRestarting} />
        ) : (
          <div style={{ height: virtualizer.getTotalSize(), position: 'relative' }}>
            {virtualizer.getVirtualItems().map((vItem) => {
              const message = messages[vItem.index];
              return (
                <ChatMessageRow
                  key={vItem.key}
                  index={vItem.index}
                  top={vItem.start}
                  measureRef={virtualizer.measureElement}
                  message={message}
                  status={getStatus(message)}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
