import { api } from './axios';

export interface ChannelBotStatus {
  ready: boolean;
  botLogin: string | null;
  enabled: boolean;
  moderator: boolean | null;
  checkError: 'scope' | 'twitch' | null;
  watchtime: boolean;
  streak: boolean;
  commands: boolean;
  /** Бот может писать в чат (иначе свои команды молчат, нужна переавторизация бота) */
  canSend?: boolean;
  watchtimeStatus?: WatchtimeStatus;
}

export type ChatCommandAccess = 'everyone' | 'sub' | 'vip' | 'mod';

export interface ChatCommand {
  id: string;
  name: string;
  response: string;
  access: ChatCommandAccess;
  cooldownSec: number;
  userCooldownSec: number;
  enabled: boolean;
  uses: number;
}

export type ChatCommandInput = Partial<Omit<ChatCommand, 'id' | 'uses'>>;

export interface ChatCommandsList {
  commands: ChatCommand[];
  presets: { name: string; response: string; access: ChatCommandAccess }[];
  limits: { maxCommands: number; responseMax: number };
}

/** ok — считается; offline — стример не в эфире; noscope — нужно перезайти; error — Twitch не отдал список чата */
export type WatchtimeStatus = 'ok' | 'offline' | 'noscope' | 'error' | 'unknown';

export interface ChannelViewerFacts {
  watchtimeMinutes: number;
  currentStreak: number;
  bestStreak: number;
  messagesCount: number;
  /** Telegram, привязанный зрителем командой «!тг» в чате канала */
  telegram?: string | null;
  telegramAt?: string | null;
}

export const channelBotApi = {
  status: async (): Promise<ChannelBotStatus> => {
    const response = await api.get<ChannelBotStatus>('/channel-bot');
    return response.data;
  },
  update: async (body: Partial<Pick<ChannelBotStatus, 'enabled' | 'watchtime' | 'streak' | 'commands'>>): Promise<ChannelBotStatus> => {
    const response = await api.patch<ChannelBotStatus>('/channel-bot', body);
    return response.data;
  },
  watchtime: async (): Promise<WatchtimeStatus> => (await api.get<{ status: WatchtimeStatus }>('/channel-bot/watchtime')).data.status,
  commands: async (): Promise<ChatCommandsList> => (await api.get<ChatCommandsList>('/channel-bot/commands')).data,
  createCommand: async (body: ChatCommandInput): Promise<ChatCommand> =>
    (await api.post<ChatCommand>('/channel-bot/commands', body)).data,
  updateCommand: async (id: string, body: ChatCommandInput): Promise<ChatCommand> =>
    (await api.patch<ChatCommand>(`/channel-bot/commands/${encodeURIComponent(id)}`, body)).data,
  deleteCommand: async (id: string): Promise<void> => {
    await api.delete(`/channel-bot/commands/${encodeURIComponent(id)}`);
  },
  viewer: async (twitchUserId: string): Promise<ChannelViewerFacts> => {
    const response = await api.get<ChannelViewerFacts>(`/channel-bot/viewer/${encodeURIComponent(twitchUserId)}`);
    return response.data;
  },
};
