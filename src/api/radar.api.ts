import { api } from './axios';

export type RadarLevel = 'high' | 'medium' | 'low';
export type RadarGroupKind = 'ip' | 'steam' | 'twitch_steam' | 'steam_batch' | 'site' | 'nick' | 'wave';

export interface RadarFlag {
  code: string;
  text: string;
  points: number;
}

export interface RadarGroup {
  id: string;
  kind: RadarGroupKind;
  title: string;
  hint: string;
  level: RadarLevel;
  members: string[];
}

export interface RadarMember {
  uid: string;
  username: string;
  avatar: string | null;
  joinedAt: number;
  risk: number;
  level: RadarLevel | 'clean';
  flags: RadarFlag[];
  groups: string[];
  ageDays: number | null;
  /** Только маска «Steam ···1234» */
  steam: string | null;
  /** Только первые буквы логина */
  site: string | null;
  watchMinutes: number;
  messages: number;
  wins30: number;
  winner: boolean;
}

export interface RadarReport {
  generatedAt: number;
  total: number;
  excluded: number;
  canExclude: boolean;
  hasIp: boolean;
  summary: {
    high: number;
    medium: number;
    fresh7: number;
    fresh30: number;
    ageUnknown: number;
    sameIp: number;
    steamShared: number;
    steamMany: number;
    steamBatch: number;
    sameSite: number;
    similarNick: number;
    wave: number;
    noActivity: number;
    frequentWinners: number;
    peakPer10s: number;
  };
  groups: RadarGroup[];
  members: RadarMember[];
  clean: number;
}

const enc = encodeURIComponent;

export const radarApi = {
  skinDrop: async (id: string) => (await api.get<RadarReport>(`/skin-drops/${enc(id)}/radar`)).data,
  excludeSkinDrop: async (id: string, uids: string[], block: boolean) =>
    (await api.post<{ excluded: number }>(`/skin-drops/${enc(id)}/radar/exclude`, { uids, block })).data,
  giveaway: async (id: string) => (await api.get<RadarReport>(`/giveaways/${enc(id)}/radar`)).data,
  excludeGiveaway: async (id: string, uids: string[], block: boolean) =>
    (await api.post<{ excluded: number }>(`/giveaways/${enc(id)}/radar/exclude`, { uids, block })).data,
};
