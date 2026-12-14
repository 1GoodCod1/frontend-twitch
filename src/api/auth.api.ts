import { api } from './axios';
import type { AssistantPermissions } from './assistant.api';

export interface SessionAssistantActor {
  isAssistant: true;
  twitchUserId: string;
  twitchUsername: string;
  displayName: string;
  twitchAvatar: string | null;
  permissions: AssistantPermissions;
}

export interface AccessibleWorkspace {
  streamerId: string;
  twitchChannelId: string;
  twitchChannelName: string;
  twitchUsername: string;
  twitchAvatar: string | null;
  accessRole: 'OWNER' | 'ASSISTANT';
  permissions: AssistantPermissions;
}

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
  role?: 'STREAMER' | 'ADMIN' | string;
  accessRole?: 'OWNER' | 'ASSISTANT';
  actor?: SessionAssistantActor | null;
  permissions?: AssistantPermissions;
  workspaces?: AccessibleWorkspace[];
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

  loginAsAssistant: () => {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    const base = apiUrl ? `${apiUrl}/auth/twitch-assistant` : '/auth/twitch-assistant';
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

  switchWorkspace: async (streamerId: string): Promise<RefreshResponse> => {
    const response = await api.post('/auth/switch-workspace', { streamerId });
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/logout');
  },
};
