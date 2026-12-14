import type { Socket } from 'socket.io-client';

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
  /** Не прошёл правила: причина по каждому розыгрышу (не зарегистрирован) */
  rejections?: Array<{ giveawayId: string; reason: string }>;
  /** При едином чате — id розыгрыша, к которому относится сообщение */
  giveawayId?: string;
  /** Hex из Twitch IRC; если нет — нейтральный цвет ника. */
  userColor?: string;
  /** Пары badge/version из IRC. */
  badges?: Array<{ name: string; version: string }>;
  /** Разобранный текст (эмодзи, bits); без поля — показываем `message`. */
  messageParts?: ChatMessagePart[];
}

/** rejected — писали, но не прошли правила / в чёрном списке (сервер считает каждого один раз) */
export type GiveawayParticipantStats = { joined: number; eligible: number; rejected?: number };

export interface SocketContextValue {
  socket: Socket | null;
  isConnected: boolean;
  messages: ChatMessage[];
  participantCount: number;
  /** Eligible count по giveawayId — для обратной совместимости; источник тот же, что participantStatsByGiveaway[].eligible */
  participantCountByGiveaway: Record<string, number>;
  /** joined vs eligible после варианта A (синхронные правила на draw). */
  participantStatsByGiveaway: Record<string, GiveawayParticipantStats>;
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
