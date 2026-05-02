import { api } from './axios';

export interface Streamer {
  id: string;
  twitchId?: string;
  twitchChannelId?: string;
  twitchChannelName?: string;
  twitchUsername?: string;
  username?: string;
  displayName?: string;
  profileImageUrl?: string;
  twitchAvatar?: string;
  email?: string;
}

export interface AuthResponse {
  access_token: string;
  streamer: Streamer;
}

/** Ответ refresh — токен в httpOnly cookie, в теле только streamer */
export interface RefreshResponse {
  streamer: Streamer;
}

export const authApi = {
  login: () => {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    const base = apiUrl ? `${apiUrl}/auth/twitch` : '/auth/twitch';
    window.location.href = base;
  },

  getMe: async (): Promise<Streamer> => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  refresh: async (): Promise<RefreshResponse> => {
    const response = await api.post('/auth/refresh');
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },
};
