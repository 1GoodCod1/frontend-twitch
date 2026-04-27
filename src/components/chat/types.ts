import type { ChatMessage, ChatMessagePart } from '../../hooks/useSocket';

export type ChatStatus = 'Участвует' | 'Не участвует';

export interface TwitchBadge {
  name: string;
  version: string;
}

export type { ChatMessage, ChatMessagePart };
