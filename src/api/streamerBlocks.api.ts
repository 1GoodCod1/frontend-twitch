import { api } from './axios';

export interface StreamerBlockedUser {
  streamerId: string;
  twitchUserId: string;
  twitchUsername: string;
  reason?: string | null;
  blockedAt: string;
}

export interface BlockUserPayload {
  twitchUserId: string;
  twitchUsername: string;
  reason?: string;
}

export const streamerBlocksApi = {
  list: async (): Promise<StreamerBlockedUser[]> => {
    const response = await api.get<StreamerBlockedUser[]>('/streamer-blocks');
    return response.data;
  },

  block: async (payload: BlockUserPayload): Promise<void> => {
    await api.post('/streamer-blocks', payload);
  },

  unblock: async (twitchUserId: string): Promise<void> => {
    await api.delete(`/streamer-blocks/${twitchUserId}`);
  },
};
