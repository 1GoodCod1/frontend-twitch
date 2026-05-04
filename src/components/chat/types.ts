import type { ChatMessage, ChatMessagePart } from '../../hooks/useSocket';

export type ChatStatus = 'participating' | 'not_participating';

export interface TwitchBadge {
  name: string;
  version: string;
}

export type { ChatMessage, ChatMessagePart };
