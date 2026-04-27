import { useEffect } from 'react';

interface UseChatRoomSubscriptionParams {
  unifiedChat: boolean;
  giveawayId: string | undefined;
  isConnected: boolean;
  joinRoom: (giveawayId: string) => void;
  leaveRoom: (giveawayId: string) => void;
}

/**
 * Подписывается на комнату конкретного розыгрыша при монтировании
 * и отписывается при размонтировании. В режиме unifiedChat подписка
 * управляется родительским дашбордом — здесь ничего не делаем.
 */
export function useChatRoomSubscription({
  unifiedChat,
  giveawayId,
  isConnected,
  joinRoom,
  leaveRoom,
}: UseChatRoomSubscriptionParams): void {
  useEffect(() => {
    if (unifiedChat || !giveawayId) return;
    if (isConnected) joinRoom(giveawayId);
    return () => leaveRoom(giveawayId);
  }, [unifiedChat, giveawayId, isConnected, joinRoom, leaveRoom]);
}
