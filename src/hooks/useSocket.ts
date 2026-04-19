import { useEffect } from 'react';
import { useSocketContext } from '../context/useSocketContext';

export type { ChatMessage, ChatMessagePart } from '../context/SocketContext';

export interface UseSocketReturn {
  socket: ReturnType<typeof useSocketContext>['socket'];
  isConnected: boolean;
  messages: ReturnType<typeof useSocketContext>['messages'];
  participantCount: number;
  participantCountByGiveaway: Record<string, number>;
  joinRoom: (giveawayId: string) => void;
  leaveRoom: (giveawayId: string) => void;
  joinStreamerChat: () => void;
  leaveStreamerChat: () => void;
}

export interface UseSocketOptions {
  onWinnerResponded?: (data: { winnerId: string }) => void;
  /** Вызывается при авто-завершении розыгрыша по таймеру (событие giveaway-ended). */
  onGiveawayEnded?: (data: { giveawayId: string }) => void;
  /** Вызывается при выборе победителя (событие winner-selected, payload = объект победителя). */
  onWinnerSelected?: (data: { winner: unknown }) => void;
}

/**
 * Единый сокет для дашборда и чата (через SocketProvider).
 * Опция onWinnerResponded регистрируется в контексте и вызывается при событии winner-responded.
 * Опция onGiveawayEnded — при завершении розыгрыша по таймеру (обновить данные и показать победителя).
 */
export function useSocket(options?: UseSocketOptions): UseSocketReturn {
  const ctx = useSocketContext();

  useEffect(() => {
    if (options?.onWinnerResponded) {
      ctx.onWinnerRespondedRef.current = options.onWinnerResponded;
      return () => {
        ctx.onWinnerRespondedRef.current = undefined;
      };
    }
  }, [ctx.onWinnerRespondedRef, options?.onWinnerResponded]);

  useEffect(() => {
    if (options?.onGiveawayEnded) {
      ctx.onGiveawayEndedRef.current = options.onGiveawayEnded;
      return () => {
        ctx.onGiveawayEndedRef.current = undefined;
      };
    }
  }, [ctx.onGiveawayEndedRef, options?.onGiveawayEnded]);

  useEffect(() => {
    if (options?.onWinnerSelected) {
      ctx.onWinnerSelectedRef.current = options.onWinnerSelected;
      return () => {
        ctx.onWinnerSelectedRef.current = undefined;
      };
    }
  }, [ctx.onWinnerSelectedRef, options?.onWinnerSelected]);

  return {
    socket: ctx.socket,
    isConnected: ctx.isConnected,
    messages: ctx.messages,
    participantCount: ctx.participantCount,
    participantCountByGiveaway: ctx.participantCountByGiveaway,
    joinRoom: ctx.joinRoom,
    leaveRoom: ctx.leaveRoom,
    joinStreamerChat: ctx.joinStreamerChat,
    leaveStreamerChat: ctx.leaveStreamerChat,
  };
}
