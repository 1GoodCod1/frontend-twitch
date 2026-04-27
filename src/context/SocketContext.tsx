import {
  createContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '../store/authStore';

const API_URL = import.meta.env.VITE_API_URL || '';
const SOCKET_BASE_URL = import.meta.env.DEV ? '' : API_URL;


export type ChatMessagePart =
  | { type: 'text'; text: string }
  | { type: 'emote'; id: string; name: string }
  | { type: 'cheer'; name: string; amount: number };

export interface ChatMessage {
  userId: string;
  username: string;
  message: string;
  timestamp: string | Date;
  isParticipant?: boolean;
  eligible?: boolean;
  rejectionReason?: string;
  alreadyParticipated?: boolean;
  /** При едином чате — id розыгрыша, к которому относится сообщение */
  giveawayId?: string;
  /** Hex из Twitch IRC; если нет — нейтральный цвет ника. */
  userColor?: string;
  /** Пары badge/version из IRC. */
  badges?: Array<{ name: string; version: string }>;
  /** Разобранный текст (эмодзи, bits); без поля — показываем `message`. */
  messageParts?: ChatMessagePart[];
}

export interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  messages: ChatMessage[];
  participantCount: number;
  /** При едином чате (join-streamer-chat) — счётчики по розыгрышам */
  participantCountByGiveaway: Record<string, number>;
  joinRoom: (giveawayId: string) => void;
  leaveRoom: (giveawayId: string) => void;
  joinStreamerChat: () => void;
  leaveStreamerChat: () => void;
  /** Явное отключение сокета (для logout) */
  disconnect: () => void;
  /** Очистка сообщений (при переключении розыгрышей) */
  clearMessages: () => void;
  /** Ref для регистрации колбэка onWinnerResponded (устанавливается из useSocket) */
  onWinnerRespondedRef: React.RefObject<((data: { winnerId: string }) => void) | undefined>;
  /** Ref для колбэка при авто-завершении розыгрыша по таймеру (обновить список и победителя) */
  onGiveawayEndedRef: React.RefObject<((data: { giveawayId: string }) => void) | undefined>;
  /** Ref для колбэка при выборе победителя (payload = объект победителя, сразу открыть модалку) */
  onWinnerSelectedRef: React.RefObject<((data: { winner: unknown }) => void) | undefined>;
}

export const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const socketRef = useRef<Socket | null>(null);
  const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onWinnerRespondedRef = useRef<((data: { winnerId: string }) => void) | undefined>(undefined);
  const onGiveawayEndedRef = useRef<((data: { giveawayId: string }) => void) | undefined>(undefined);
  const onWinnerSelectedRef = useRef<((data: { winner: unknown }) => void) | undefined>(undefined);

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [participantCount, setParticipantCount] = useState(0);
  const [participantCountByGiveaway, setParticipantCountByGiveaway] = useState<Record<string, number>>({});
  // O(1) дедупликация: ключ → индекс в массиве messages
  const seenKeysRef = useRef(new Map<string, number>());
  // Ключи сообщений без статуса участника (могут быть обновлены когда придёт статус)
  const pendingStatusKeysRef = useRef(new Set<string>());
  /** Синхронная защита от двух chat-message подряд до обновления seenKeysRef (React batch / гонки). */
  const pendingAppendKeysRef = useRef(new Set<string>());

  useEffect(() => {
    // Если пользователь не авторизован - отменяем отложенное подключение и отключаем сокет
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

    // Задержка перед созданием сокета: при быстром logout/редиректе не создаём сокет — меньше "closed before established"
    const connectDelayMs = 120;
    connectTimeoutRef.current = setTimeout(() => {
      connectTimeoutRef.current = null;
      const socketUrl = SOCKET_BASE_URL ? `${SOCKET_BASE_URL}/giveaways` : '/giveaways';
      const s = io(socketUrl, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5,
        withCredentials: true,
        autoConnect: true,
      });

      socketRef.current = s;
      setSocket(s);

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

      const MAX_CHAT_MESSAGES = 500;

      const getMessageKey = (m: ChatMessage) => {
        const t = typeof m.timestamp === 'string'
          ? new Date(m.timestamp).getTime()
          : (m.timestamp as Date).getTime();
        return `${m.userId}\n${m.message}\n${Math.floor(t / 1000)}`;
      };

      const hasStatus = (m: ChatMessage) =>
        m.eligible !== undefined || m.alreadyParticipated !== undefined || m.isParticipant !== undefined;

      /** Сообщение ждёт финальной eligibility от async-валидатора правил.
       * Помечаем такие ключи, чтобы chat-message-update c финальным eligible/rejectionReason
       * смог замёрджиться даже если первое сообщение уже имело статус (isParticipant=true, rejectionReason=«Проверяем…»). */
      const isPendingValidation = (m: ChatMessage) =>
        m.isParticipant === true && m.eligible === undefined;

      s.on('chat-message', (message: ChatMessage) => {
        const key = getMessageKey(message);
        const existingIdx = seenKeysRef.current.get(key);

        if (existingIdx === undefined) {
          if (pendingAppendKeysRef.current.has(key)) {
            return;
          }
          pendingAppendKeysRef.current.add(key);
          // Новое сообщение
          if (!hasStatus(message) || isPendingValidation(message)) {
            pendingStatusKeysRef.current.add(key);
          }
          setMessages((prev) => {
            const idx = prev.length >= MAX_CHAT_MESSAGES ? 0 : prev.length;
            seenKeysRef.current.set(key, idx);
            const next = prev.length >= MAX_CHAT_MESSAGES ? [...prev.slice(1), message] : [...prev, message];
            // Пересчитываем индексы если сдвинули массив
            if (prev.length >= MAX_CHAT_MESSAGES) {
              seenKeysRef.current.forEach((v, k) => seenKeysRef.current.set(k, v - 1));
              seenKeysRef.current.set(key, MAX_CHAT_MESSAGES - 1);
            }
            pendingAppendKeysRef.current.delete(key);
            return next;
          });
        } else if (hasStatus(message) && pendingStatusKeysRef.current.has(key)) {
          // Пришёл статус для ранее показанного raw/pending сообщения — обновляем
          pendingStatusKeysRef.current.delete(key);
          setMessages((prev) => {
            const idx = seenKeysRef.current.get(key);
            if (idx === undefined || idx < 0 || idx >= prev.length) return prev;
            const next = [...prev];
            // Спец-случай: финальный апдейт от валидатора мог прийти с eligible=false и
            // без rejectionReason=«Проверяем…» — затираем прошлый плейсхолдер явно.
            next[idx] = {
              ...prev[idx],
              ...message,
              rejectionReason: message.rejectionReason,
            };
            return next;
          });
        }
        // Иначе — истинный дубликат, игнорируем
      });

      s.on('chat-history', (data: { messages: ChatMessage[] }) => {
        const list = Array.isArray(data.messages) ? data.messages : [];
        seenKeysRef.current.clear();
        pendingStatusKeysRef.current.clear();
        pendingAppendKeysRef.current.clear();
        const seen = new Set<string>();
        const deduped = list.filter((m) => {
          const key = getMessageKey(m);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        deduped.forEach((m, i) => seenKeysRef.current.set(getMessageKey(m), i));
        setMessages(deduped);
      });

      // Обработчики участников (данные используются только для счётчика)
      s.on('participant-joined', () => {});
      s.on('participants-joined-batch', () => {});
      s.on('participant-count', (data: { count: number; giveawayId?: string }) => {
        if (data.giveawayId != null) {
          setParticipantCountByGiveaway((prev) => ({ ...prev, [data.giveawayId!]: data.count }));
        } else {
          setParticipantCount(data.count);
        }
      });

      s.on('giveaway-started', () => {
        seenKeysRef.current.clear();
        pendingStatusKeysRef.current.clear();
        pendingAppendKeysRef.current.clear();
        setMessages([]);
      });
      s.on('giveaway-ended', (data: { giveawayId?: string }) => {
        // Очищаем счётчик завершённого розыгрыша
        if (data?.giveawayId) {
          setParticipantCountByGiveaway((prev) => {
            const { [data.giveawayId!]: _, ...rest } = prev;
            return rest;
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
    }, connectDelayMs);

    return () => {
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
    };
  }, [isAuthenticated, sessionChecked]);

  const joinRoom = useCallback((giveawayId: string) => {
    const sock = socketRef.current;
    if (sock) {
      if (sock.connected) {
        sock.emit('join-giveaway', { giveawayId });
      } else {
        sock.once('connect', () => {
          sock.emit('join-giveaway', { giveawayId });
        });
      }
    }
  }, []);

  const leaveRoom = useCallback((giveawayId: string) => {
    socketRef.current?.emit('leave-giveaway', { giveawayId });
  }, []);

  const joinStreamerChat = useCallback(() => {
    const sock = socketRef.current;
    if (sock) {
      seenKeysRef.current.clear();
      pendingStatusKeysRef.current.clear();
      pendingAppendKeysRef.current.clear();
      setParticipantCountByGiveaway({});
      setMessages([]);
      if (sock.connected) {
        sock.emit('join-streamer-chat');
      } else {
        sock.once('connect', () => sock.emit('join-streamer-chat'));
      }
    }
  }, []);

  const leaveStreamerChat = useCallback(() => {
    socketRef.current?.emit('leave-streamer-chat');
  }, []);

  const clearMessages = useCallback(() => {
    seenKeysRef.current.clear();
    pendingStatusKeysRef.current.clear();
    pendingAppendKeysRef.current.clear();
    setMessages([]);
  }, []);

  const disconnect = useCallback(() => {
    const sock = socketRef.current;
    if (sock) {
      sock.removeAllListeners();
      // Отключаем переподключение перед disconnect
      sock.io.opts.reconnection = false;
      sock.disconnect();
      socketRef.current = null;
      setSocket(null);
      setIsConnected(false);
      seenKeysRef.current.clear();
      pendingStatusKeysRef.current.clear();
      pendingAppendKeysRef.current.clear();
      setMessages([]);
      setParticipantCount(0);
      setParticipantCountByGiveaway({});
    }
  }, []);

  const value = useMemo<SocketContextValue>(
    () => ({
      socket,
      isConnected,
      messages,
      participantCount,
      participantCountByGiveaway,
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

