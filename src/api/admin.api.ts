import { api } from './axios';

export type AdminResourceName =
  | 'streamers'
  | 'users'
  | 'giveaways'
  | 'giveawayRules'
  | 'participants'
  | 'winners'
  | 'streamerNotes'
  | 'chatMessages'
  | 'aiAnalysis';

export interface StreamerInviteRow {
  id: string;
  token: string;
  expiresAt: string;
  usedAt: string | null;
  usedByStreamerId: string | null;
  createdByUserId: string | null;
  createdAt: string;
}

export interface CreateInviteResponse {
  id: string;
  token: string;
  expiresAt: string;
  url: string;
}

export interface AdminListResult {
  data: Record<string, unknown>[];
  total: number;
}

export interface SiteBotStatus {
  configured: boolean;
  bound: boolean;
  login: string | null;
  botUserId: string | null;
  active: boolean;
  subscribedChannels: number;
}

function parseContentRangeTotal(header: unknown, fallbackLen: number): number {
  if (typeof header !== 'string') return fallbackLen;
  const match = header.match(/\/(\d+)$/);
  return match ? Number(match[1]) : fallbackLen;
}

export const adminApi = {
  // Приглашения стримеров
  listInvites: async (): Promise<StreamerInviteRow[]> => {
    const res = await api.get<StreamerInviteRow[]>('/admin/streamer-invites');
    return Array.isArray(res.data) ? res.data : [];
  },

  createInvite: async (ttlDays?: number): Promise<CreateInviteResponse> => {
    const body =
      typeof ttlDays === 'number' && Number.isFinite(ttlDays) && ttlDays >= 1 && ttlDays <= 90
        ? { ttlDays }
        : {};
    const res = await api.post<CreateInviteResponse>('/admin/streamer-invites', body);
    return res.data;
  },

  revokeInvite: async (id: string): Promise<void> => {
    await api.delete(`/admin/streamer-invites/${encodeURIComponent(id)}`);
  },

  // CRUD для всех ресурсов из React-Admin API
  listResource: async (
    resource: AdminResourceName,
    opts: { page: number; perPage: number; sortField: string; sortOrder: 'ASC' | 'DESC'; filter?: Record<string, unknown> },
  ): Promise<AdminListResult> => {
    const start = (opts.page - 1) * opts.perPage;
    const end = start + opts.perPage - 1;
    const res = await api.get<Record<string, unknown>[]>(`/admin/${resource}`, {
      params: {
        range: JSON.stringify([start, end]),
        sort: JSON.stringify([opts.sortField, opts.sortOrder]),
        filter: JSON.stringify(opts.filter ?? {}),
      },
    });
    const rows = Array.isArray(res.data) ? res.data : [];
    const total = parseContentRangeTotal(res.headers['content-range'], rows.length);
    return { data: rows, total };
  },

  getOne: async (resource: AdminResourceName, id: string): Promise<Record<string, unknown>> => {
    const res = await api.get<Record<string, unknown>>(`/admin/${resource}/${encodeURIComponent(id)}`);
    return res.data;
  },

  updateResource: async (
    resource: AdminResourceName,
    id: string,
    data: Record<string, unknown>,
  ): Promise<Record<string, unknown>> => {
    const res = await api.put<Record<string, unknown>>(
      `/admin/${resource}/${encodeURIComponent(id)}`,
      data,
    );
    return res.data;
  },

  deleteResource: async (resource: AdminResourceName, id: string): Promise<void> => {
    await api.delete(`/admin/${resource}/${encodeURIComponent(id)}`);
  },

  getSiteBotStatus: async (): Promise<SiteBotStatus | null> => {
    try {
      const res = await api.get<SiteBotStatus>('/auth/bot/twitch/status');
      return res.data;
    } catch {
      return null;
    }
  },
};
