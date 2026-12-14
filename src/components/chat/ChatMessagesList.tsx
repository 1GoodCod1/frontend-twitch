import { useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ChatMessageRow, type RowStatus } from './ChatMessageRow';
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
  badgeMap?: Record<string, string>;
  emotes?: Map<string, string>;
  /** Когда зритель выиграл в последний раз (мс) — для плашки кулдауна */
  lastWinOf?: (username: string) => number | undefined;
  cooldownHours?: number | null;
  slotOf?: (giveawayId: string) => string;
}

export function ChatMessagesList({
  messages,
  isConnected,
  isActive,
  isRestarting,
  badgeMap,
  emotes,
  lastWinOf,
  cooldownHours,
  slotOf,
}: ChatMessagesListProps) {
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
  // Тик раз в 20 с — плашки КД досчитывают минуты; перерисовываются только строки с КД
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!cooldownHours) return;
    const id = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(id);
  }, [cooldownHours]);
  // Последнее сообщение каждого зрителя — только на нём плашки (КД, почему не прошёл);
  // последний отказ зрителя — его причина и статус ✗ на всех его сообщениях
  const { lastIndexByUser, lastRejection } = useMemo(() => {
    const last = new Map<string, number>();
    const rejected = new Map<string, ChatMessage['rejections']>();
    messages.forEach((m, i) => {
      last.set(m.userId, i);
      if (m.rejections?.length) rejected.set(m.userId, m.rejections);
    });
    return { lastIndexByUser: last, lastRejection: rejected };
  }, [messages]);

  const statusOf = (m: ChatMessage): RowStatus =>
    getStatus(m) === 'participating' ? 'participating' : lastRejection.has(m.userId) ? 'rejected' : 'none';

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      <div ref={scrollContainerRef} className="vl-scroll relative min-h-0 flex-1 overflow-y-auto py-2">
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
                  status={statusOf(message)}
                  active={isActive}
                  badgeMap={badgeMap}
                  emotes={emotes}
                  {...(lastIndexByUser.get(message.userId) === vItem.index
                    ? {
                        cdWonAt: cooldownHours ? lastWinOf?.(message.username) : undefined,
                        cdHours: cooldownHours ?? undefined,
                        cdNow: cooldownHours ? Math.floor(now / 60_000) * 60_000 : undefined,
                        rejections: statusOf(message) === 'rejected' ? lastRejection.get(message.userId) : undefined,
                      }
                    : {})}
                  slotOf={slotOf}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
