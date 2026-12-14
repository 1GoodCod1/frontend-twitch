import {
  createContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';
import { CONNECT_DELAY_MS } from './socket/constants';
import { createGiveawaysSocket } from './socket/socketFactory';
import { useMessageBatcher } from './socket/useMessageBatcher';
import type { ChatMessage, SocketContextValue } from './socket/types';

// Реэкспорт типов и контекста для обратной совместимости с потребителями.
export type { ChatMessage, ChatMessagePart, SocketContextValue, GiveawayParticipantStats } from './socket/types';

export const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  // === Сокет и его lifecycle ===
  const socketRef = useRef<Socket | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  // === Колбэки от потребителей (устанавливаются через useSocket) ===
  const onWinnerRespondedRef = useRef<((data: { winnerId: string }) => void) | undefined>(undefined);
  const onGiveawayEndedRef = useRef<((data: { giveawayId: string }) => void) | undefined>(undefined);
  const onWinnerSelectedRef = useRef<((data: { winner: unknown }) => void) | undefined>(undefined);

  // === Авторизация ===
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);

  // === Счётчики участников ===
  const [participantCount, setParticipantCount] = useState(0);
  const [participantCountByGiveaway, setParticipantCountByGiveaway] = useState<Record<string, number>>({});
  const [participantStatsByGiveaway, setParticipantStatsByGiveaway] = useState<
    Record<string, { joined: number; eligible: number; rejected?: number }>
  >({});

  // === Сообщения чата (батчинг + дедупликация + sliding window) ===
  const batcher = useMessageBatcher();
  const {
    messages,
    ingestMessage,
    replaceWithHistory,
    reset: resetBatcher,
    clearMessages: clearBatcherMessages,
    cancelPendingFlush,
  } = batcher;

  useEffect(() => {
    // Если пользователь не авторизован — отменяем отложенный коннект и закрываем сокет.
    if (!sessionChecked || !isAuthenticated) {
      if (connectTimeoutRef.current) {
        clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      const sock = socketRef.current;
      if (sock) {
        sock.removeAllListeners();
        sock.io.opts.reconnection = false;
        sock.disconnect();
        socketRef.current = null;
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    connectTimeoutRef.current = setTimeout(() => {
      connectTimeoutRef.current = null;
      const s = createGiveawaysSocket();
      socketRef.current = s;
      setSocket(s);

      // --- Базовые connect/disconnect ---
      s.on('connect', () => setIsConnected(true));
      s.on('disconnect', () => setIsConnected(false));
      s.on('connect_error', (err) => {
        const message = (err as { message?: string })?.message || '';
        if (message.toLowerCase().includes('unauthorized')) {
          s.removeAllListeners();
          s.io.opts.reconnection = false;
          s.disconnect();
          socketRef.current = null;
          setSocket(null);
          setIsConnected(false);
        }
      });
      s.on('joined', () => {});
      s.on('left', () => {});

      // --- Сообщения чата ---
      s.on('chat-message', ingestMessage);
      s.on('chat-history', (data: { messages: ChatMessage[] }) => {
        const list = Array.isArray(data.messages) ? data.messages : [];
        replaceWithHistory(list);
      });

      // --- Участники ---
      s.on('participant-joined', () => {});
      s.on('participants-joined-batch', () => {});
      s.on(
        'participant-count',
        (data: { count?: number; eligible?: number; joined?: number; rejected?: number; giveawayId?: string }) => {
          const eligibleVal =
            typeof data.eligible === 'number'
              ? data.eligible
              : typeof data.count === 'number'
                ? data.count
                : 0;
          const joinedVal = typeof data.joined === 'number' ? data.joined : eligibleVal;
          if (data.giveawayId != null) {
            const gid = String(data.giveawayId);
            setParticipantCountByGiveaway((prev) => ({ ...prev, [gid]: eligibleVal }));
            setParticipantStatsByGiveaway((prev) => ({
              ...prev,
              [gid]: {
                eligible: eligibleVal,
                joined: Math.max(joinedVal, eligibleVal),
                // Старые события без поля rejected не сбрасывают уже известный счётчик
                rejected: typeof data.rejected === 'number' ? data.rejected : prev[gid]?.rejected,
              },
            }));
          } else {
            setParticipantCount(eligibleVal);
          }
        },
      );

      // --- Жизненный цикл розыгрыша ---
      s.on('giveaway-started', () => {
        clearBatcherMessages();
      });
      s.on('giveaway-ended', (data: { giveawayId?: string }) => {
        // Очищаем счётчик завершённого розыгрыша
        if (data?.giveawayId) {
          const gid = data.giveawayId;
          setParticipantCountByGiveaway((prev) => {
            const { [gid]: _, ...rest } = prev;
            return rest;
          });
          setParticipantStatsByGiveaway((prev) => {
            const { [gid]: __, ...statsRest } = prev;
            return statsRest;
          });
        }
        onGiveawayEndedRef.current?.({ giveawayId: data?.giveawayId ?? '' });
      });
      s.on('winner-selected', (winner: unknown) => {
        onWinnerSelectedRef.current?.({ winner });
      });
      s.on('winner-responded', (data: { winnerId: string }) => {
        onWinnerRespondedRef.current?.(data);
      });
    }, CONNECT_DELAY_MS);

    return () => {
      if (connectTimeoutRef.current) {
        clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      // Отменяем неотрисованный батч сообщений — иначе после размонтирования
      // setMessages из rAF выстрелит в уже отвязанный setState (warning) и впустую.
      cancelPendingFlush();
      const sock = socketRef.current;
      if (sock) {
        sock.removeAllListeners();
        sock.io.opts.reconnection = false;
        sock.disconnect();
        socketRef.current = null;
        setSocket(null);
        setIsConnected(false);
      }
    };
  }, [
    isAuthenticated,
    sessionChecked,
    ingestMessage,
    replaceWithHistory,
    clearBatcherMessages,
    cancelPendingFlush,
  ]);

  // === Действия наружу ===

  const joinRoom = useCallback((giveawayId: string) => {
    const sock = socketRef.current;
    if (!sock) return;
    if (sock.connected) {
      sock.emit('join-giveaway', { giveawayId });
    } else {
      sock.once('connect', () => sock.emit('join-giveaway', { giveawayId }));
    }
  }, []);

  const leaveRoom = useCallback((giveawayId: string) => {
    socketRef.current?.emit('leave-giveaway', { giveawayId });
  }, []);

  const joinStreamerChat = useCallback(() => {
    const sock = socketRef.current;
    if (!sock) return;
    resetBatcher();
    setParticipantCountByGiveaway({});
    setParticipantStatsByGiveaway({});
    clearBatcherMessages();
    if (sock.connected) {
      sock.emit('join-streamer-chat');
    } else {
      sock.once('connect', () => sock.emit('join-streamer-chat'));
    }
  }, [resetBatcher, clearBatcherMessages]);

  const leaveStreamerChat = useCallback(() => {
    socketRef.current?.emit('leave-streamer-chat');
  }, []);

  const clearMessages = useCallback(() => {
    clearBatcherMessages();
  }, [clearBatcherMessages]);

  const disconnect = useCallback(() => {
    const sock = socketRef.current;
    if (!sock) return;
    sock.removeAllListeners();
    sock.io.opts.reconnection = false;
    sock.disconnect();
    socketRef.current = null;
    setSocket(null);
    setIsConnected(false);
    clearBatcherMessages();
    setParticipantCount(0);
    setParticipantCountByGiveaway({});
    setParticipantStatsByGiveaway({});
  }, [clearBatcherMessages]);

  // === Контекст-значение ===

  const value = useMemo<SocketContextValue>(
    () => ({
      socket,
      isConnected,
      messages,
      participantCount,
      participantCountByGiveaway,
      participantStatsByGiveaway,
      joinRoom,
      leaveRoom,
      joinStreamerChat,
      leaveStreamerChat,
      disconnect,
      clearMessages,
      onWinnerRespondedRef,
      onGiveawayEndedRef,
      onWinnerSelectedRef,
    }),
    [
      socket,
      isConnected,
      messages,
      participantCount,
      participantCountByGiveaway,
      participantStatsByGiveaway,
      joinRoom,
      leaveRoom,
      joinStreamerChat,
      leaveStreamerChat,
      disconnect,
      clearMessages,
    ],
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
