import { useSocket } from '../hooks/useSocket';
import { useTranslation } from 'react-i18next';
import { glassPanel } from './streamer-dashboard/dashboardUi';
import { ChatHeader } from './chat/ChatHeader';
import { ChatRulesHint } from './chat/ChatRulesHint';
import { ChatMessagesList } from './chat/ChatMessagesList';
import { useChatRoomSubscription } from './chat/hooks/useChatRoomSubscription';
import { useFrozenMessages } from './chat/hooks/useFrozenMessages';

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

const Chat = ({
  unifiedChat = false,
  giveawayId,
  isActive,
  entryMode = 'any_message',
  keyword = '+',
  initialParticipantCount,
  isRestarting = false,
}: ChatProps) => {
  const { t } = useTranslation();
  const { messages, participantCount, isConnected, joinRoom, leaveRoom } = useSocket();

  useChatRoomSubscription({ unifiedChat, giveawayId, isConnected, joinRoom, leaveRoom });
  const displayList = useFrozenMessages(messages, isRestarting);

  const displayParticipantCount = Math.max(participantCount, initialParticipantCount ?? 0);

  return (
    <div className={`relative flex min-h-0 flex-1 flex-col overflow-hidden ${glassPanel}`}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(145,70,255,0.03),transparent_70%)]" />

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
      />

      {!isActive && messages.length > 0 && (
        <div className="shrink-0 border-t border-mist/[0.07] bg-plum px-4 py-2">
          <p className="text-xs text-shade">{t('chat.endedBanner')}</p>
        </div>
      )}
    </div>
  );
};

export default Chat;
