import { api } from './axios';

export type StreamerRole = 'STREAMER' | 'ADMIN';
export type GiveawayStatus = 'PENDING' | 'ACTIVE' | 'ENDED' | 'CANCELLED';
export type WinnerStatus = 'WON' | 'REROLLED' | 'BLOCKED';

export interface HealthItem {
  ok: boolean;
  ms: number | null;
  detail: string;
}

export interface AdminOverview {
  streamers: { total: number; active: number; admins: number; new7d: number };
  giveaways: { active: number; last24h: number; publicDrawsActive: number };
  activity: { participants24h: number; winners24h: number; rerolls24h: number };
  viewers: { total: number; new24h: number };
  fairness: {
    rolls24h: number;
    failed24h: number;
    failedRecent: {
      giveawayId: string;
      rollIndex: number;
      reason: string | null;
      at: string;
      title: string;
      channel: string;
      source: 'STREAMER' | 'PUBLIC_DRAW';
    }[];
  };
  invitesActive: number;
  days: { day: string; giveaways: number; winners: number }[];
  security: { adminIdsConfigured: boolean; fingerprintValidation: boolean; production: boolean };
}

export interface AdminStreamer {
  id: string;
  twitchChannelId: string;
  twitchChannelName: string;
  twitchUsername: string;
  twitchAvatar: string | null;
  email: string | null;
  role: StreamerRole;
  isActive: boolean;
  botEnabled: boolean;
  botWatchtime: boolean;
  botStreak: boolean;
  botCommands: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminStreamerRow extends AdminStreamer {
  giveawaysCount: number;
  winnersCount: number;
  activeGiveaways: number;
  lastGiveawayAt: string | null;
}

export interface AdminAuditEntry {
  id: string;
  actorId: string;
  actorTwitchId: string;
  actorName: string;
  action: string;
  resource: string;
  resourceId: string | null;
  summary: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AdminSession {
  id: string;
  who: 'owner' | 'assistant';
  ip: string;
  userAgent: string;
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
}

export interface AdminGiveawayBrief {
  id: string;
  title: string;
  status: GiveawayStatus;
  type: string;
  createdAt: string;
  participants: number;
  winners: number;
}

export interface AdminStreamerDetail {
  streamer: AdminStreamer;
  assistant: {
    twitchUserId: string;
    twitchUsername: string;
    displayName: string;
    twitchAvatar: string | null;
    permissions: { manageGiveaways: boolean; manageDeposits: boolean; manageBot: boolean; manageBlocklist: boolean };
    since: string;
  } | null;
  invite: {
    id: string;
    createdAt: string;
    usedAt: string | null;
    note: string | null;
    invitedBy: { id: string; twitchUsername: string } | null;
  } | null;
  stats: {
    giveawaysTotal: number;
    giveawaysActive: number;
    winnersTotal: number;
    participantsTotal: number;
    blockedTotal: number;
    sitesTotal: number;
    depositCases: number;
  };
  recentGiveaways: AdminGiveawayBrief[];
  sessions: AdminSession[];
  audit: AdminAuditEntry[];
}

export interface AdminViewerHit {
  twitchUserId: string;
  username: string;
  avatar: string | null;
  participations: number;
  wins: number;
  hasAccount: boolean;
}

export interface AdminViewerDetail {
  twitchUserId: string;
  username: string;
  account: { id: string; twitchUserId: string; twitchUsername: string; twitchAvatar: string | null; email: string | null; createdAt: string } | null;
  stats: { participations: number; giveaways: number; streamers: number; wins: number; rerolls: number; blocks: number };
  recentParticipations: {
    id: string;
    twitchUsername: string;
    isEligible: boolean;
    rejectionReason: string | null;
    entryTimestamp: string;
    giveaway: { id: string; title: string; status: GiveawayStatus; streamer: { id: string; twitchUsername: string } };
  }[];
  wins: {
    id: string;
    status: WinnerStatus;
    rerollReason: string | null;
    wonAt: string;
    responseMessage: string | null;
    giveaway: { id: string; title: string };
    streamer: { id: string; twitchUsername: string };
    /** По одному делу на сайт (если на первом не вышло — второй, третий) */
    payouts: { site: string; currency: string; put: number; out: number }[];
  }[];
  blocks: { reason: string | null; blockedAt: string; streamer: { id: string; twitchUsername: string } }[];
  channels: {
    watchtimeMinutes: number;
    messagesCount: number;
    currentStreak: number;
    bestStreak: number;
    telegram: string | null;
    telegramAt: string | null;
    streamer: { id: string; twitchUsername: string };
  }[];
}

export interface AdminGiveawayRow extends AdminGiveawayBrief {
  winnersCount: number;
  startedAt: string | null;
  endedAt: string | null;
  streamer: { id: string; twitchUsername: string };
}

export interface AdminGiveawayDetail {
  giveaway: {
    id: string;
    title: string;
    description: string | null;
    status: GiveawayStatus;
    type: string;
    duration: number;
    winnersCount: number;
    settings: Record<string, unknown> | null;
    startedAt: string | null;
    endedAt: string | null;
    createdAt: string;
    streamer: { id: string; twitchUsername: string; twitchAvatar: string | null };
    rules: Record<string, unknown> | null;
  };
  stats: { participantsTotal: number; eligibleTotal: number };
  participants: {
    twitchUserId: string;
    twitchUsername: string;
    isEligible: boolean;
    rejectionReason: string | null;
    entryTimestamp: string;
    entryWeight: number;
  }[];
  winners: {
    id: string;
    twitchUserId: string;
    twitchUsername: string;
    status: WinnerStatus;
    rerollReason: string | null;
    wonAt: string;
    responseMessage: string | null;
    respondedAt: string | null;
  }[];
  fairness: { seedRevealed: boolean; status: string; rolls: number; failedRolls: number } | null;
}

export interface AdminInvite {
  id: string;
  token: string;
  note: string | null;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
  createdBy: string | null;
  usedByStreamer: { id: string; twitchUsername: string; twitchAvatar: string | null } | null;
  state: 'active' | 'used' | 'revoked' | 'expired';
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  perPage: number;
}

const P = '/admin/panel';

export const adminPanelApi = {
  overview: async () => (await api.get<AdminOverview>(`${P}/overview`)).data,
  health: async (force = false) =>
    (await api.get<Record<'database' | 'redis' | 'drand' | 'tsa', HealthItem>>(`${P}/health`, { params: force ? { force: 1 } : {} })).data,

  streamers: async (params: { search?: string; filter?: string; page?: number; perPage?: number }) =>
    (await api.get<Paged<AdminStreamerRow>>(`${P}/streamers`, { params })).data,
  streamer: async (id: string) => (await api.get<AdminStreamerDetail>(`${P}/streamers/${encodeURIComponent(id)}`)).data,
  setRole: async (id: string, role: StreamerRole, confirm: string) =>
    (await api.post<{ changed: boolean; warning?: string | null }>(`${P}/streamers/${encodeURIComponent(id)}/role`, { role, confirm })).data,
  setActive: async (id: string, isActive: boolean, confirm: string) =>
    (await api.post<{ terminated: number }>(`${P}/streamers/${encodeURIComponent(id)}/active`, { isActive, confirm })).data,
  logoutEverywhere: async (id: string) =>
    (await api.post<{ terminated: number }>(`${P}/streamers/${encodeURIComponent(id)}/logout`, {})).data,
  /** Флаги бота и email — через общий API (с журналом) */
  updateStreamer: async (id: string, patch: Partial<Pick<AdminStreamer, 'email' | 'botEnabled' | 'botWatchtime' | 'botStreak' | 'botCommands'>>) =>
    (await api.put<AdminStreamer>(`/admin/streamers/${encodeURIComponent(id)}`, patch)).data,

  viewers: async (q: string) => (await api.get<{ items: AdminViewerHit[] }>(`${P}/viewers`, { params: { q } })).data,
  viewer: async (twitchUserId: string) =>
    (await api.get<AdminViewerDetail>(`${P}/viewers/${encodeURIComponent(twitchUserId)}`)).data,

  giveaways: async (params: { search?: string; status?: string; streamerId?: string; page?: number; perPage?: number }) =>
    (await api.get<Paged<AdminGiveawayRow>>(`${P}/giveaways`, { params })).data,
  giveaway: async (id: string) => (await api.get<AdminGiveawayDetail>(`${P}/giveaways/${encodeURIComponent(id)}`)).data,
  endGiveaway: async (id: string) => (await api.post<{ status: GiveawayStatus }>(`${P}/giveaways/${encodeURIComponent(id)}/end`, {})).data,
  cancelGiveaway: async (id: string) =>
    (await api.post<{ status: GiveawayStatus }>(`${P}/giveaways/${encodeURIComponent(id)}/cancel`, {})).data,

  invites: async () => (await api.get<AdminInvite[]>(`${P}/invites`)).data,
  createInvite: async (ttlDays: number, note: string) =>
    (await api.post<{ id: string; token: string; expiresAt: string; url: string }>(`${P}/invites`, { ttlDays, note })).data,
  revokeInvite: async (id: string) => {
    await api.delete(`${P}/invites/${encodeURIComponent(id)}`);
  },

  audit: async (params: { search?: string; resource?: string; resourceId?: string; page?: number; perPage?: number }) =>
    (await api.get<Paged<AdminAuditEntry>>(`${P}/audit`, { params })).data,
};
