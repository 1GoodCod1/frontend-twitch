import { useSocket } from '../hooks/useSocket';
import { useTranslation } from 'react-i18next';
import { ChatHeader } from './chat/ChatHeader';
import { ChatRulesHint } from './chat/ChatRulesHint';
import { ChatMessagesList } from './chat/ChatMessagesList';
import { useChatRoomSubscription } from './chat/hooks/useChatRoomSubscription';
import { useFrozenMessages } from './chat/hooks/useFrozenMessages';
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import { useChatAssets } from '../utils/chatAssets';

interface ChatProps {
  /** При едином чате подписка на комнату делается с дашборда, не здесь. */
  unifiedChat?: boolean;
  giveawayId?: string;
  isActive: boolean;
  entryMode?: string;
  keyword?: string;
  initialParticipantCount?: number;
  isRestarting?: boolean;
  /** Кулдаун победителя в часах — плашка под сообщениями тех, кто ещё на кулдауне */
  cooldownHours?: number | null;
  /** Метка розыгрыша (A / B), когда их два */
  slotOf?: (giveawayId: string) => string;
  /** Прошлые победители канала (ник + когда выиграл) */
  cooldownWinners?: { username: string; wonAt: string }[];
}

const Chat = ({
  unifiedChat = false,
  giveawayId,
  isActive,
  entryMode = 'any_message',
  keyword = '+',
  initialParticipantCount,
  isRestarting = false,
  cooldownHours,
  cooldownWinners,
  slotOf,
}: ChatProps) => {
  const { t } = useTranslation();
  const { messages, participantCount, isConnected, joinRoom, leaveRoom } = useSocket();

  useChatRoomSubscription({ unifiedChat, giveawayId, isConnected, joinRoom, leaveRoom });
  const displayList = useFrozenMessages(messages, isRestarting);

  const displayParticipantCount = Math.max(participantCount, initialParticipantCount ?? 0);

  // Значки и сторонние эмоуты (7TV / BTTV / FFZ) канала стримера
  const channelId = useAuthStore((s) => s.user?.twitchChannelId);
  const { badges: badgeMap, emotes } = useChatAssets(channelId);

  // Последняя победа по нику → плашка кулдауна
  const lastWin = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of cooldownWinners ?? []) {
      const key = w.username.toLowerCase();
      const at = new Date(w.wonAt).getTime();
      if (Number.isFinite(at) && at > (map.get(key) ?? 0)) map.set(key, at);
    }
    return map;
  }, [cooldownWinners]);
  const lastWinOf = useCallback((username: string) => lastWin.get(username.toLowerCase()), [lastWin]);
  // Метка A / B: родитель передаёт новую функцию на каждый рендер — держим стабильную ссылку для memo строк
  const slotRef = useRef(slotOf);
  useLayoutEffect(() => {
    slotRef.current = slotOf;
  });
  const stableSlotOf = useCallback((id: string) => slotRef.current?.(id) ?? '', []);

  return (
    <div className="hud-panel flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <ChatHeader
        isConnected={isConnected}
        isActive={isActive}
        unifiedChat={unifiedChat}
        participantCount={displayParticipantCount}
      />

      {isActive && !unifiedChat && (
        <ChatRulesHint unifiedChat={unifiedChat} entryMode={entryMode} keyword={keyword} />
      )}

      <ChatMessagesList
        messages={displayList}
        isConnected={isConnected}
        isActive={isActive}
        isRestarting={isRestarting}
        badgeMap={badgeMap}
        emotes={emotes}
        lastWinOf={lastWinOf}
        cooldownHours={cooldownHours}
        slotOf={stableSlotOf}
      />

      {!isActive && messages.length > 0 && (
        <div className="shrink-0 border-t border-[var(--hud-line)] bg-[var(--hud-bg-2)] px-4 py-2">
          <p className="text-xs text-shade">{t('chat.endedBanner')}</p>
        </div>
      )}
    </div>
  );
};

export default Chat;
