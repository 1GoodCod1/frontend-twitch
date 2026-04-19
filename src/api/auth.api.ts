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

export interface InviteStatus {
  valid: boolean;
  reason?: 'not_found' | 'expired';
  expiresAt?: string;
  /** Уже использовано для регистрации — повторный вход тем же стримером возможен до expiresAt */
  used?: boolean;
}

const INVITE_TOKEN_REGEX = /^[a-f0-9]{64}$/i;

export const authApi = {
  /**
   * Редирект на Twitch OAuth.
   * С токеном — стример по приглашению; без токена — только если ваш Twitch id в ADMIN_TWITCH_IDS (проверка на бэкенде).
   */
  login: (inviteToken?: string | null) => {
    const apiUrl = import.meta.env.VITE_API_URL || '';
    const base = apiUrl ? `${apiUrl}/auth/twitch` : '/auth/twitch';
    const token = typeof inviteToken === 'string' ? inviteToken.trim() : '';
    if (token && INVITE_TOKEN_REGEX.test(token)) {
      window.location.href = `${base}?invite=${encodeURIComponent(token)}`;
    } else {
      window.location.href = base;
    }
  },

  getInviteStatus: async (token: string): Promise<InviteStatus> => {
    const response = await api.get(`/public/streamer-invites/${token}/status`);
    return response.data;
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
