import { api } from './axios';

export interface AssistantPermissions {
  manageGiveaways: boolean;
  manageDeposits: boolean;
  manageBot: boolean;
  manageBlocklist: boolean;
}

export interface StreamerAssistant {
  id: string;
  streamerId: string;
  twitchUserId: string;
  twitchUsername: string;
  displayName: string;
  twitchAvatar: string | null;
  permissions: AssistantPermissions;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantLookupCandidate {
  twitchUserId: string;
  twitchUsername: string;
  displayName: string;
  twitchAvatar: string | null;
}

export const assistantApi = {
  get: async (): Promise<{ assistant: StreamerAssistant | null }> => {
    const res = await api.get('/streamer-assistant');
    if (!res.data || typeof res.data !== 'object') {
      return { assistant: null };
    }
    return { assistant: res.data.assistant ?? null };
  },

  lookup: async (nick: string): Promise<AssistantLookupCandidate> => {
    const res = await api.get('/streamer-assistant/lookup', { params: { nick } });
    if (!res.data || typeof res.data !== 'object' || !res.data.twitchUserId) {
      throw new Error('Пользователь Twitch не найден');
    }
    return res.data;
  },

  bind: async (
    twitchUsername: string,
    permissions: AssistantPermissions,
  ): Promise<{ assistant: StreamerAssistant }> => {
    const res = await api.post('/streamer-assistant', { twitchUsername, permissions });
    if (!res.data || typeof res.data !== 'object' || !res.data.assistant?.twitchUserId) {
      throw new Error('Ошибка ответа сервера при привязке ассистента');
    }
    return res.data;
  },

  updatePermissions: async (
    permissions: Partial<AssistantPermissions>,
  ): Promise<{ assistant: StreamerAssistant }> => {
    const res = await api.patch('/streamer-assistant', { permissions });
    if (!res.data || typeof res.data !== 'object' || !res.data.assistant?.twitchUserId) {
      throw new Error('Ошибка ответа сервера');
    }
    return res.data;
  },

  unbind: async (): Promise<{ ok: true }> => {
    const res = await api.delete('/streamer-assistant');
    return res.data;
  },
};
