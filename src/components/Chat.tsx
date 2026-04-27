import { useSocket } from '../hooks/useSocket';
import { glassPanelEmeraldAccent } from './streamer-dashboard/dashboardUi';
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
  const { messages, participantCount, isConnected, joinRoom, leaveRoom } = useSocket();

  useChatRoomSubscription({ unifiedChat, giveawayId, isConnected, joinRoom, leaveRoom });
  const displayList = useFrozenMessages(messages, isRestarting);

  const displayParticipantCount = Math.max(participantCount, initialParticipantCount ?? 0);

  return (
    <div className={`relative flex min-h-0 flex-1 flex-col overflow-hidden ${glassPanelEmeraldAccent}`}>
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/10 blur-3xl" />

      <ChatHeader
        isConnected={isConnected}
        isActive={isActive}
        unifiedChat={unifiedChat}
        participantCount={displayParticipantCount}
      />

      {isActive && <ChatRulesHint unifiedChat={unifiedChat} entryMode={entryMode} keyword={keyword} />}

      <ChatMessagesList
        messages={displayList}
        isConnected={isConnected}
        isActive={isActive}
        isRestarting={isRestarting}
      />

      {!isActive && messages.length > 0 && (
        <div className="shrink-0 border-t border-zinc-700/40 bg-zinc-900/45 px-4 py-2">
          <p className="text-xs text-zinc-500">Розыгрыш завершён. Новые сообщения не учитываются.</p>
        </div>
      )}
    </div>
  );
};

export default Chat;
