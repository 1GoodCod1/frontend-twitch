import { api } from './axios';

export enum GiveawayType {
  CHAT = 'CHAT',
  FM = 'FM',
}

export enum GiveawayStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  ENDED = 'ENDED',
  CANCELLED = 'CANCELLED',
}

export interface Giveaway {
  id: string;
  title: string;
  description?: string;
  duration: number;
  type: GiveawayType;
  status: GiveawayStatus;
  settings?: Record<string, unknown>;
  /** Сколько всего победителей нужно выбрать (1..3). На бэке default 1. */
  winnersCount?: number;
  streamerId: string;
  startedAt?: string;
  endedAt?: string;
  winnerSelectedAt?: string;
  createdAt: string;
  updatedAt: string;
  streamer?: {
    id: string;
    twitchChannelId: string;
    twitchChannelName: string;
    twitchUsername: string;
    twitchAvatar?: string;
  };
  rules?: {
    id: string;
    followerDaysMin?: number;
    followWithinDays?: number | null;
    accountAgeDaysMin?: number;
    subOnly: boolean;
    excludeVip: boolean;
    excludeMod: boolean;
    neverWonOnly?: boolean;
    messagesMin?: number;
    watchtimeMinMinutes?: number;
    cooldownHours?: number | null;
  };
  _count?: {
    participants: number;
    winners: number;
  };
  participants?: unknown[]; // Для детальной страницы
  winners?: unknown[]; // Для детальной страницы
}

export interface GiveawayRulesDto {
  accountAgeDaysMin?: number;
  followWithinDays?: number; // только фолловеры за последние N дней
  subOnly?: boolean;
  excludeVip?: boolean;
  excludeMod?: boolean;
  /** Только кто ни разу не выигрывал на этом канале */
  neverWonOnly?: boolean;
  messagesMin?: number;
  /** В чате не меньше N минут (от первого сообщения на стриме) */
  watchtimeMin?: number;
  /** Кулдаун победителя, часов */
  cooldownHours?: number;
}

export interface CreateGiveawayDto {
  title: string;
  description?: string;
  duration?: number;
  type: GiveawayType;
  /** 1..3, см. бэк (CreateGiveawayDto.winnersCount). */
  winnersCount?: number;
  settings?: Record<string, unknown>;
  rules?: GiveawayRulesDto;
}

export interface UpdateGiveawayDto {
  title?: string;
  description?: string;
  duration?: number;
  type?: GiveawayType;
  winnersCount?: number;
  settings?: Record<string, unknown>;
  rules?: GiveawayRulesDto;
}

function asGiveawayList(data: unknown): Giveaway[] {
  if (Array.isArray(data)) return data;
  return [];
}

export const giveawaysApi = {
  getAll: async (): Promise<Giveaway[]> => {
    const response = await api.get('/giveaways');
    return asGiveawayList(response.data);
  },

  getById: async (id: string): Promise<Giveaway> => {
    const response = await api.get(`/giveaways/${id}`);
    return response.data;
  },

  create: async (data: CreateGiveawayDto): Promise<Giveaway> => {
    const response = await api.post('/giveaways', data);
    return response.data;
  },

  update: async (id: string, data: UpdateGiveawayDto): Promise<Giveaway> => {
    const response = await api.patch(`/giveaways/${id}`, data);
    return response.data;
  },

  start: async (id: string): Promise<Giveaway> => {
    const response = await api.post(`/giveaways/${id}/start`);
    return response.data;
  },

  end: async (id: string): Promise<Giveaway> => {
    const response = await api.post(`/giveaways/${id}/end`);
    return response.data;
  },

  /** Завершить все активные розыгрыши текущего стримера (при выходе). */
  endAll: async (): Promise<{ ended: number }> => {
    const response = await api.post<{ ended: number }>('/giveaways/end-all');
    return response.data;
  },

  selectWinner: async (id: string): Promise<Giveaway> => {
    const response = await api.post(`/giveaways/${id}/select-winner`);
    return response.data;
  },

  cancel: async (id: string): Promise<Giveaway> => {
    const response = await api.post(`/giveaways/${id}/cancel`);
    return response.data;
  },

  restart: async (id: string): Promise<Giveaway> => {
    const response = await api.post(`/giveaways/${id}/restart`);
    return response.data;
  },

  extend: async (id: string, additionalMinutes: number): Promise<Giveaway> => {
    const response = await api.post(`/giveaways/${id}/extend`, { additionalMinutes });
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/giveaways/${id}`);
  },
};
