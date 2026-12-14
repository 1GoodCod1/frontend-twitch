// Публичный API (без авторизации)
const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/** Ошибка HTTP с полем response (совместимо с ожиданиями catch в UI) */
export interface HttpErrorWithResponse extends Error {
  response: { data: { message?: string }; status: number };
}

function createHttpError(message: string, status: number): HttpErrorWithResponse {
  const err = new Error(message) as HttpErrorWithResponse;
  err.response = { data: { message }, status };
  return err;
}

const publicFetch = async (url: string, init?: RequestInit) => {
  const response = await fetch(`${baseUrl}${url}`, init);
  if (!response.ok) {
    let errorMessage = `HTTP error! status: ${response.status}`;
    try {
      const errorData = (await response.json()) as { message?: string };
      errorMessage = errorData.message ?? errorMessage;
    } catch {
      // ignore
    }
    throw createHttpError(errorMessage, response.status);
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
      const errorData = (await response.json()) as { message?: string };
      errorMessage = errorData.message ?? errorMessage;
    } catch {
      // ignore
    }
    throw createHttpError(errorMessage, response.status);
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
  createdAt?: Date | string;
  followage?: number;
  followedAt?: string;
  winsHistory?: Array<{
    giveawayId: string;
    giveawayTitle: string;
    streamerName: string;
    wonAt: Date | string;
  }>;
  giveawayEvents?: Array<{
    giveawayId: string;
    giveawayTitle: string;
    streamerName: string;
    wonAt: Date | string;
    status: 'WON' | 'REROLLED' | 'BLOCKED';
    rerollReason: 'COOLDOWN' | 'TWINK' | 'NO_RESPONSE' | 'SUSPICIOUS' | null;
  }>;
  winFrequency?: number;
  participationCount?: number;
  winCount?: number;
  messageCount?: number;
  followersCount?: number;
  /** No longer returned by the API — kept for UI compatibility */
  followingCount?: number;
  badges?: { setID: string; version: string; title: string; imageURL: string }[];
}

/** Helix-based followed channel  */
export interface FollowedChannel {
  channelId: string;
  channelLogin: string;
  channelName: string;
  followedAt: string;
  avatarUrl?: string;
}


export interface GlobalStats {
  usersCount: number;
  giveawaysCount: number;
  streamersCount: number;
  accuracy: number;
}

export const publicApi = {
  // Получить активные розыгрыши
  get: (url: string) => publicFetch(url),

  // Получить глобальную статистику сайта
  getGlobalStats: async (): Promise<GlobalStats> => {
    return publicFetch('/public/stats');
  },

  /** Значки чата Twitch (глобальные + канала): «set/version» → url */
  getChatBadges: async (channelId?: string): Promise<Record<string, string>> => {
    const q = channelId && /^[0-9]{1,20}$/.test(channelId) ? `?channelId=${channelId}` : '';
    return publicFetch(`/public/twitch/badges${q}`);
  },

  /** Аватарки по логинам (до 100): login в нижнем регистре → url */
  getTwitchAvatars: async (logins: string[]): Promise<Record<string, string>> => {
    const list = [...new Set(logins.map((l) => l.trim()).filter((l) => /^[a-zA-Z0-9_]{1,25}$/.test(l)))].slice(0, 100);
    if (list.length === 0) return {};
    return publicFetch(`/public/twitch/avatars?logins=${encodeURIComponent(list.join(','))}`);
  },

  // Поиск пользователя Twitch по username
  findTwitchUser: async (username: string): Promise<TwitchUser> => {
    return publicFetch(`/public/twitch/user/${username}`);
  },

  // Получить подписки пользователя (требует userId — стабильный ID Twitch)
  getTwitchUserFollows: async (userId: string, force = false): Promise<FollowedChannel[]> => {
    const q = force ? '?force=true' : '';
    return publicFetch(`/public/twitch/user/by-id/${userId}/follows${q}`);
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
        const data = (await res.json()) as { message?: string };
        msg = data.message ?? msg;
      } catch {
        // ignore
      }
      throw createHttpError(msg, res.status);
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

  // Статус нескольких стримов батчем (channelIds = массив twitch user id)
  getStreamsLiveBatch: async (channelIds: string[]): Promise<Record<string, {
    live: boolean;
    title?: string;
    viewerCount?: number;
    gameName?: string;
    startedAt?: string;
  }>> => {
    if (!channelIds.length) return {};
    try {
      return await publicFetch(`/public/streams/live?channelIds=${encodeURIComponent(channelIds.join(','))}`);
    } catch {
      return {};
    }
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
