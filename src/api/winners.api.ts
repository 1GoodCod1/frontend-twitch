import { api } from './axios';

export type WinnerFollowedChannelLive = {
  viewerCount: number;
  title: string;
  startedAt: string;
  gameName?: string;
};

export type WinnerFollowRow = {
  broadcasterId: string;
  broadcasterName: string;
  broadcasterLogin: string;
  followedAt: string;
  profileImageUrl?: string | null;
  followerTotal?: number;
  live?: WinnerFollowedChannelLive | null;
};

export type WinnerFollowsResult =
  | {
      available: false;
      reason: 'not_registered' | 'no_token' | 'no_scope' | 'fetch_failed';
      message: string;
    }
  | { available: true; follows: WinnerFollowRow[]; total: number };

export enum WinnerStatus {
  WON = 'WON',
  REROLLED = 'REROLLED',
  BLOCKED = 'BLOCKED',
}

export interface Winner {
  id: string;
  giveawayId: string;
  userId: string;
  streamerId: string;
  twitchUserId: string;
  twitchUsername: string;
  status: WinnerStatus;
  wonAt: string;
  cooldownUntil?: string;
  rerolledAt?: string;
  rerollReason?: 'COOLDOWN' | 'TWINK' | 'NO_RESPONSE' | 'SUSPICIOUS' | null;
  blockedAt?: string;
  responseTimeout?: string;
  winnerToken?: string | null;
  responseMessage?: string | null;
  respondedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  // Relations (включаются через Prisma include)
  user?: {
    id: string;
    twitchUserId: string;
    twitchUsername: string;
    twitchAvatar?: string;
    email?: string;
  };
  streamer?: {
    id: string;
    twitchChannelId: string;
    twitchChannelName: string;
    twitchUsername: string;
  };
  giveaway?: {
    id: string;
    title: string;
    type: string;
    status: string;
    settings?: { entryMode?: string; keyword?: string };
  };
  aiAnalysis?: {
    id: string;
    trustScore: number;
    recommendation: string;
    suspiciousFactors: Array<{ type: string; description: string; severity: string }>;
  };
}

export interface WinnerMessage {
  id: string;
  message: string;
  timestamp: string;
  channelId: string;
  giveawayId?: string | null;
}

export const winnersApi = {
  getAll: async (streamerId?: string): Promise<Winner[]> => {
    const params = streamerId ? { streamerId } : {};
    const response = await api.get('/winners', { params });
    return response.data;
  },

  getById: async (id: string): Promise<Winner> => {
    const response = await api.get(`/winners/${id}`);
    return response.data;
  },

  getWinnerMessages: async (winnerId: string, limit = 50): Promise<WinnerMessage[]> => {
    const response = await api.get(`/winners/${winnerId}/messages`, { params: { limit } });
    return response.data;
  },

  getByGiveaway: async (giveawayId: string): Promise<Winner | null> => {
    const response = await api.get(`/winners/giveaway/${giveawayId}`);
    return response.data;
  },

  getHistory: async (userId: string): Promise<Winner[]> => {
    const response = await api.get(`/winners/history/${userId}`);
    return response.data;
  },

  reroll: async (
    id: string,
    reason: NonNullable<Winner['rerollReason']>,
    opts?: { pick?: boolean },
  ): Promise<Winner | null> => {
    const response = await api.post(`/winners/${id}/reroll`, { reason }, opts?.pick === false ? { params: { pick: 0 } } : undefined);
    if (opts?.pick === false) return null;
    return response.data;
  },

  block: async (id: string): Promise<Winner> => {
    const response = await api.post(`/winners/${id}/block`);
    return response.data;
  },

  getFollows: async (id: string): Promise<WinnerFollowsResult> => {
    const response = await api.get(`/winners/${id}/follows`);
    return response.data;
  },
};
