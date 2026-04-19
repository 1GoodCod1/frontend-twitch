import { useEffect, useRef, useMemo, useCallback } from 'react';
import { useSocket, ChatMessage } from '../hooks/useSocket';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import LottieChatIcon from './LottieChatIcon';

interface ChatProps {
  /** При едином чате подписка на комнату делается с дашборда, не здесь. */
  unifiedChat?: boolean;
  giveawayId?: string;
  isActive: boolean;
  entryMode?: string;
  keyword?: string;
  initialParticipantCount?: number;
  isRestarting?: boolean;
}

const Chat = ({ unifiedChat, giveawayId, isActive, entryMode = 'any_message', keyword = '+', initialParticipantCount, isRestarting }: ChatProps) => {
  const { messages, participantCount, isConnected, joinRoom, leaveRoom } = useSocket();
  const displayParticipantCount = Math.max(participantCount, initialParticipantCount ?? 0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const frozenMessagesRef = useRef<ChatMessage[]>([]);

  if (isRestarting && messages.length > 0) {
    frozenMessagesRef.current = [...messages];
  }
  if (!isRestarting) {
    frozenMessagesRef.current = [];
  }

  useEffect(() => {
    if (unifiedChat || !giveawayId) return;
    if (isConnected) joinRoom(giveawayId);
    return () => leaveRoom(giveawayId);
  }, [unifiedChat, giveawayId, isConnected, joinRoom, leaveRoom]);

  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [messages]);

  // Автообновление: пользователи, у которых хотя бы одно сообщение с «Участвует», всегда показываются как участвующие
  const participatingUserIds = useMemo(() => {
    const showFrozen = isRestarting && frozenMessagesRef.current.length > 0;
    const list = showFrozen ? frozenMessagesRef.current : messages;
    const set = new Set<string>();
    list.forEach((m) => {
      if (m.alreadyParticipated || m.eligible) set.add(m.userId);
    });
    return set;
  }, [messages, isRestarting]);

  const getStatus = useCallback((message: ChatMessage): string => {
    if (message.alreadyParticipated || message.eligible) return 'Участвует';
    if (participatingUserIds.has(message.userId)) return 'Участвует';
    return 'Не участвует';
  }, [participatingUserIds]);

  return (
    <div className="relative flex flex-col h-full overflow-hidden rounded-xl border border-emerald-800/50 bg-gradient-to-br from-emerald-500/5 via-panel-elevated to-panel-elevated">
      <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-400/5 rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none" />
      {/* Header */}
      <div className="relative flex items-center justify-between px-4 py-3 border-b border-emerald-800/50 shrink-0">
        <div className="flex items-center gap-3">
          <div
            className="shrink-0 [filter:invert(58%)_sepia(98%)_saturate(500%)_hue-rotate(110deg)]"
            aria-hidden
          >
            <LottieChatIcon size={28} className="opacity-90" />
          </div>
          <span className="text-sm font-semibold text-white">Чат Twitch</span>
          {isConnected ? (
            <span className="flex items-center gap-1.5 text-xs text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Подключено
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-xs text-zinc-500">
              <span className="w-2 h-2 rounded-full bg-zinc-500" />
              Нет подключения
            </span>
          )}
        </div>
        {isActive && !unifiedChat && (
          <span className="text-xs text-zinc-400">
            Участников: <span className="font-medium text-white">{displayParticipantCount}</span>
          </span>
        )}
        {isActive && unifiedChat && (
          <span className="text-xs text-zinc-400">Единый чат по всем активным розыгрышам</span>
        )}
      </div>

      {isActive && !unifiedChat && (
        <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-800/50 shrink-0">
          <p className="text-xs text-zinc-400">
            {entryMode === 'any_message' ? (
              <>Любое сообщение = 1 участие (равные шансы)</>
            ) : (
              <>
                Чтобы участвовать, напишите в чат: <span className="font-semibold text-accent">{keyword}</span>
              </>
            )}
          </p>
        </div>
      )}
      {isActive && unifiedChat && (
        <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-800/50 shrink-0">
          <p className="text-xs text-zinc-400">Сообщения из чата по всем активным розыгрышам (разные ключевые слова).</p>
        </div>
      )}

      {/* Messages list — при перезапуске показываем замороженный список или одну строку, без переключения на пустое состояние */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="relative flex-1 overflow-y-auto p-3 space-y-1.5 min-h-0">
          {(() => {
            const showFrozen = isRestarting && frozenMessagesRef.current.length > 0;
            const list = showFrozen ? frozenMessagesRef.current : messages;
            if (list.length === 0) {
              return (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                  <p className="text-sm text-zinc-500">
                    {isConnected
                      ? 'Пока нет сообщений из чата'
                      : 'Нет подключения к чату'}
                  </p>
                  {!isActive && !isRestarting && isConnected && (
                    <p className="text-xs text-zinc-500 mt-1">Розыгрыш не активен — сообщения только отображаются</p>
                  )}
                </div>
              );
            }
            return list.map((message, index) => {
            const time = new Date(message.timestamp);
            const status = getStatus(message);
            const statusColor = status === 'Участвует' ? 'text-emerald-400' : 'text-zinc-500';
            return (
              <div
                key={`${message.userId}-${index}-${time.getTime()}`}
                className="group flex gap-1.5 py-0.5 px-2 rounded-lg hover:bg-white/5 transition-colors text-xs leading-tight"
              >
                <span className="text-[10px] text-zinc-500 shrink-0 tabular-nums">
                  {format(time, 'HH:mm:ss', { locale: ru })}
                </span>
                <span className="flex-1 min-w-0 truncate text-xs">
                  <span className="font-medium text-white">{message.username}</span>
                  <span className="text-zinc-400">: </span>
                  <span className="text-zinc-300 break-words">{message.message}</span>
                  <span className={`shrink-0 ml-1 text-[10px] ${statusColor}`}>({status})</span>
                </span>
              </div>
            );
            });
          })()}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {!isActive && messages.length > 0 && (
        <div className="px-4 py-2 border-t border-emerald-800/50 bg-white/5 shrink-0">
          <p className="text-xs text-zinc-500">Розыгрыш завершён. Новые сообщения не учитываются.</p>
        </div>
      )}
    </div>
  );
};

export default Chat;
