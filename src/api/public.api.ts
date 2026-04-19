// Публичный API (без авторизации)
const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const publicFetch = async (url: string, init?: RequestInit) => {
  const response = await fetch(`${baseUrl}${url}`, init);
  if (!response.ok) {
    let errorMessage = `HTTP error! status: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorMessage;
    } catch {
      // ignore
    }
    const error: any = new Error(errorMessage);
    error.response = { data: { message: errorMessage }, status: response.status };
    throw error;
  }
  return response.json();
};

const publicPost = async (url: string, body: object) => {
  const response = await fetch(`${baseUrl}${url}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    let errorMessage = `HTTP error! status: ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.message || errorMessage;
    } catch {
      // ignore
    }
    const error: any = new Error(errorMessage);
    error.response = { data: { message: errorMessage }, status: response.status };
    throw error;
  }
  return response.json();
};

export interface TwitchUser {
  id: string;
  login: string;
  display_name: string;
  profile_image_url?: string;
  email?: string;
}

export interface TwitchUserStats {
  id: string;
  username: string;
  displayName: string;
  avatar?: string;
  accountAgeDays: number;
  /** Дата создания аккаунта Twitch (до минут) */
  createdAt?: Date | string;
  followage?: number;
  /** Дата подписки на канал (ISO), для отображения "отслеживает X г Y мес ... мин" */
  followedAt?: string;
  winsHistory?: Array<{
    giveawayId: string;
    giveawayTitle: string;
    streamerName: string;
    wonAt: Date | string;
  }>;
  winFrequency?: number;
  participationCount?: number;
  winCount?: number;
  messageCount?: number;
}

export const publicApi = {
  // Получить активные розыгрыши
  get: (url: string) => publicFetch(url),

  // Поиск пользователя Twitch по username
  findTwitchUser: async (username: string): Promise<TwitchUser> => {
    return publicFetch(`/public/twitch/user/${username}`);
  },

  // Получить статистику пользователя Twitch (signal — для отмены при размонтировании/смене победителя)
  getTwitchUserStats: async (
    userId: string,
    streamerChannelId?: string,
    signal?: AbortSignal,
  ): Promise<TwitchUserStats> => {
    const params = streamerChannelId ? `?streamerChannelId=${streamerChannelId}` : '';
    return publicFetch(`/public/twitch/user/${userId}/stats${params}`, { signal });
  },

  /** То же, но с JWT — чтобы не попадать под лимит 429 при вызове из дашборда стримера. При 404 возвращает null (статы недоступны). */
  getTwitchUserStatsWithAuth: async (
    userId: string,
    streamerChannelId: string | undefined,
    signal: AbortSignal | undefined,
    token: string | null,
  ): Promise<TwitchUserStats | null> => {
    const params = streamerChannelId ? `?streamerChannelId=${streamerChannelId}` : '';
    const headers: HeadersInit = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}/public/twitch/user/${userId}/stats${params}`, { signal, headers });
    if (res.status === 404 || res.status === 503) return null;
    if (!res.ok) {
      let msg = `HTTP error! status: ${res.status}`;
      try {
        const data = await res.json();
        msg = data.message || msg;
      } catch {
        // ignore
      }
      const err: any = new Error(msg);
      err.response = { data: { message: msg }, status: res.status };
      throw err;
    }
    return res.json();
  },

  // Поиск пользователей Twitch
  searchTwitchUsers: async (query: string): Promise<TwitchUser[]> => {
    if (!query || query.length < 3) {
      return [];
    }
    return publicFetch(`/public/twitch/search?q=${encodeURIComponent(query)}`);
  },

  // Статус стрима: онлайн/офлайн (channelId = twitch user id стримера)
  getStreamLive: async (channelId: string): Promise<{
    live: boolean;
    title?: string;
    viewerCount?: number;
    gameName?: string;
    startedAt?: string;
  }> => {
    return publicFetch(`/public/stream/${encodeURIComponent(channelId)}/live`);
  },

  // Победитель по токену (для страницы ответа)
  getWinnerByToken: async (token: string): Promise<{ twitchUsername: string; giveawayTitle: string } | null> => {
    return publicFetch(`/public/winner/${encodeURIComponent(token)}`);
  },

  winnerRespond: async (token: string, message: string): Promise<{ success: boolean }> => {
    return publicPost(`/public/winner/${encodeURIComponent(token)}/respond`, { message });
  },
};
