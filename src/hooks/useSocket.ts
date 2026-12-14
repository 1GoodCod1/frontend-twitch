import { useEffect } from 'react';
import { useSocketContext } from '../context/useSocketContext';

export type { ChatMessage, ChatMessagePart } from '../context/SocketContext';

export interface UseSocketReturn {
  socket: ReturnType<typeof useSocketContext>['socket'];
  isConnected: boolean;
  messages: ReturnType<typeof useSocketContext>['messages'];
  participantCount: number;
  participantCountByGiveaway: Record<string, number>;
  participantStatsByGiveaway: Record<string, { joined: number; eligible: number; rejected?: number }>;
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

  const onWinnerResponded = options?.onWinnerResponded;
  const onGiveawayEnded = options?.onGiveawayEnded;
  const onWinnerSelected = options?.onWinnerSelected;
  const onWinnerRespondedRef = ctx.onWinnerRespondedRef;
  const onGiveawayEndedRef = ctx.onGiveawayEndedRef;
  const onWinnerSelectedRef = ctx.onWinnerSelectedRef;

  useEffect(() => {
    if (!onWinnerResponded) return;
    onWinnerRespondedRef.current = onWinnerResponded;
    return () => {
      if (onWinnerRespondedRef.current === onWinnerResponded) {
        onWinnerRespondedRef.current = undefined;
      }
    };
  }, [onWinnerResponded, onWinnerRespondedRef]);

  useEffect(() => {
    if (!onGiveawayEnded) return;
    onGiveawayEndedRef.current = onGiveawayEnded;
    return () => {
      if (onGiveawayEndedRef.current === onGiveawayEnded) {
        onGiveawayEndedRef.current = undefined;
      }
    };
  }, [onGiveawayEnded, onGiveawayEndedRef]);

  useEffect(() => {
    if (!onWinnerSelected) return;
    onWinnerSelectedRef.current = onWinnerSelected;
    return () => {
      if (onWinnerSelectedRef.current === onWinnerSelected) {
        onWinnerSelectedRef.current = undefined;
      }
    };
  }, [onWinnerSelected, onWinnerSelectedRef]);

  return {
    socket: ctx.socket,
    isConnected: ctx.isConnected,
    messages: ctx.messages,
    participantCount: ctx.participantCount,
    participantCountByGiveaway: ctx.participantCountByGiveaway,
    participantStatsByGiveaway: ctx.participantStatsByGiveaway,
    joinRoom: ctx.joinRoom,
    leaveRoom: ctx.leaveRoom,
    joinStreamerChat: ctx.joinStreamerChat,
    leaveStreamerChat: ctx.leaveStreamerChat,
  };
}
