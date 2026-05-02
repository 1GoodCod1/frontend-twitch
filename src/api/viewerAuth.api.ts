import { api } from './axios';

export interface ViewerProfile {
  id: string;
  twitchUserId: string;
  twitchUsername: string;
  twitchAvatar: string | null;
  email: string | null;
}

export interface ViewerFollowedChannelLive {
  viewerCount: number;
  title: string;
  startedAt: string;
  gameName?: string;
}

export interface ViewerFollowedChannel {
  broadcasterId: string;
  broadcasterName: string;
  broadcasterLogin: string;
  followedAt: string;
  profileImageUrl?: string | null;
  /** Число фолловеров канала из Helix — если Twitch ответил без ошибки авторизации */
  followerTotal?: number;
  live?: ViewerFollowedChannelLive | null;
}

export interface ViewerFollowsResponse {
  follows: ViewerFollowedChannel[];
  total: number;
  needsFollowScopeConsent: boolean;
  hint?: string;
}

export const viewerAuthApi = {
  login: () => {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    window.location.href = `${apiUrl}/auth/viewer/twitch`;
  },

  getMe: async (): Promise<ViewerProfile> => {
    const response = await api.get('/auth/viewer/me');
    return response.data;
  },

  getFollowedChannels: async (): Promise<ViewerFollowsResponse> => {
    const response = await api.get('/auth/viewer/follows');
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/viewer/logout');
  },
};
