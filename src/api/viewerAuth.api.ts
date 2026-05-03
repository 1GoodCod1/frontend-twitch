import { api } from './axios';

export interface ViewerProfile {
  id: string;
  twitchUserId: string;
  twitchUsername: string;
  twitchAvatar: string | null;
  email: string | null;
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

  logout: async (): Promise<void> => {
    await api.post('/auth/viewer/logout');
  },
};
