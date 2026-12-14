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

  /** Общий чёрный список: настройки и кого отметили несколько каналов */
  network: async (): Promise<BlocklistNetwork> => {
    const response = await api.get<BlocklistNetwork>('/streamer-blocks/network');
    return response.data;
  },

  setNetwork: async (share: boolean, min: number): Promise<BlocklistNetwork> => {
    const response = await api.post<BlocklistNetwork>('/streamer-blocks/network', { share, min });
    return response.data;
  },
};

export interface BlocklistNetworkFlagged {
  twitchUserId: string;
  twitchUsername: string;
  /** У скольких других каналов сети в чёрном списке */
  channels: number;
  lastAt: string | null;
  blockedByMe: boolean;
}

export interface BlocklistNetwork {
  /** Участвует ли канал в обмене */
  share: boolean;
  /** Не пускать от N каналов (0 — только показывать) */
  min: number;
  /** Сколько каналов в сети */
  members: number;
  flagged: BlocklistNetworkFlagged[];
}
