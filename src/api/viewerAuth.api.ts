import { api } from './axios';

export interface ViewerAssistedChannel {
  streamerId: string;
  twitchChannelName: string;
  twitchUsername: string;
  twitchAvatar: string | null;
}

export interface ViewerProfile {
  id: string;
  twitchUserId: string;
  twitchUsername: string;
  twitchAvatar: string | null;
  email: string | null;
  /** Маска трейд-ссылки («Steam ···6789»): целиком ссылка на клиент не приходит */
  steamTrade?: string | null;
  assistedChannel?: ViewerAssistedChannel | null;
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

  enterAssistantDashboard: async (): Promise<{ ok: true }> => {
    const response = await api.post('/auth/viewer/enter-assistant');
    return response.data;
  },

  logout: async (): Promise<void> => {
    await api.post('/auth/viewer/logout');
  },
};

/** Сводка кабинета зрителя: что требует действия, раздачи скинов, статистика по каналам */
export interface ViewerStreamerRef {
  login: string;
  name: string;
  avatar: string | null;
}
export interface ViewerSkinDropItem {
  slug: string;
  title: string | null;
  skinName: string;
  skinImage: string;
  rarityColor: string;
  exterior: 'FN' | 'MW' | 'FT' | 'WW' | 'BS' | null;
  statTrak: boolean;
  price: number | null;
  copies: number;
  status: 'OPEN' | 'DRAWING' | 'FINISHED' | 'CANCELLED';
  endsAt: string;
  entriesCount: number;
  joinedAt: string;
  streamer: ViewerStreamerRef;
  won: { copyIndex: number; delivered: boolean; deliveredAt: string | null } | null;
}
export interface ViewerOverview {
  trade: string | null;
  twitchCreatedAt: string | null;
  attention: {
    responses: { id: string; title: string; wonAt: string; deadline: string | null; token: string; streamer: ViewerStreamerRef }[];
    skinsOnTheWay: ViewerSkinDropItem[];
  };
  skinDrops: ViewerSkinDropItem[];
  channels: {
    watchMinutes: number;
    messages: number;
    currentStreak: number;
    bestStreak: number;
    updatedAt: string;
    streamer: ViewerStreamerRef;
  }[];
  totals: { skinEntered: number; skinWon: number; watchMinutes: number; messages: number; bestStreak: number; channels: number };
}

export const viewerHubApi = {
  overview: async (): Promise<ViewerOverview> => (await api.get<ViewerOverview>('/auth/viewer/overview')).data,
};

export interface ViewerStats {
  totals: {
    entries: number;
    wins: number;
    rerolls: number;
    winRate: number;
    watchMinutes: number;
    messages: number;
    channels: number;
    bestStreak: number;
  };
  bySource: Partial<Record<'STREAMER' | 'PUBLIC_DRAW' | 'SKIN_DROP', number>>;
  channels: {
    login: string;
    name: string;
    avatar: string | null;
    entries: number;
    wins: number;
    rerolls: number;
    watchMinutes: number;
    messages: number;
    archivedMessages: number;
    currentStreak: number;
    bestStreak: number;
    lastSeen: string | null;
  }[];
  days: { day: string; entries: number; wins: number; messages: number }[];
  recentMessages: { id: string; message: string; timestamp: string; channel: ViewerStreamerRef | null }[];
}

export interface ViewerWatchingItem {
  channelId: string;
  login: string;
  name: string;
  avatar: string | null;
  title: string;
  /** С какого момента зритель в чате этого эфира (мс, время сервера) */
  since: number;
  streamStartedAt: string;
  /** Всего на канале, секунд (база + ещё не перенесённое) */
  totalSec: number;
  streak: number;
}

export const viewerWatchingApi = {
  get: async (): Promise<{ serverNow: number; items: ViewerWatchingItem[] }> =>
    (await api.get<{ serverNow: number; items: ViewerWatchingItem[] }>('/auth/viewer/watching')).data,
};

export const viewerStatsApi = {
  get: async (): Promise<ViewerStats> => (await api.get<ViewerStats>('/auth/viewer/stats')).data,
};
