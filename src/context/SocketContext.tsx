import {
  createContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { io, Socket } from 'socket.io-client';
import { useAppSelector } from '../store/hooks';

const API_URL = import.meta.env.VITE_API_URL || '';
const SOCKET_BASE_URL = import.meta.env.DEV ? '' : API_URL;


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

  const { isAuthenticated, sessionChecked } = useAppSelector((state) => state.auth);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [participantCount, setParticipantCount] = useState(0);
  const [participantCountByGiveaway, setParticipantCountByGiveaway] = useState<Record<string, number>>({});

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
      
      // Функция для создания ключа дедупликации
      const getMessageKey = (m: ChatMessage) => {
        const t = typeof m.timestamp === 'string' 
          ? new Date(m.timestamp).getTime() 
          : (m.timestamp as Date).getTime();
        return `${m.userId}\n${m.message}\n${Math.floor(t / 1000)}`;
      };
      
      s.on('chat-message', (message: ChatMessage) => {
        setMessages((prev) => {
          // Дедупликация: проверяем, нет ли уже такого сообщения
          const newKey = getMessageKey(message);
          const isDuplicate = prev.some((m) => getMessageKey(m) === newKey);
          if (isDuplicate) return prev;
          
          const next = [...prev, message];
          return next.length > MAX_CHAT_MESSAGES ? next.slice(-MAX_CHAT_MESSAGES) : next;
        });
      });

      s.on('chat-history', (data: { messages: ChatMessage[] }) => {
        const list = Array.isArray(data.messages) ? data.messages : [];
        const seen = new Set<string>();
        const deduped = list.filter((m) => {
          const t = typeof m.timestamp === 'string' ? new Date(m.timestamp).getTime() : (m.timestamp as Date).getTime();
          const key = `${m.userId}\n${m.message}\n${Math.floor(t / 1000)}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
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

      s.on('giveaway-started', () => setMessages([]));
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
      // Очищаем старые данные при переподключении к единому чату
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

  /** Очистка сообщений (при переключении между розыгрышами) */
  const clearMessages = useCallback(() => {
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
      setMessages([]);
      setParticipantCount(0);
      setParticipantCountByGiveaway({});
    }
  }, []);

  const value: SocketContextValue = {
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
  };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

