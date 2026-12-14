import { API_BASE_URL } from './axios';

export type LbMetric = 'wins' | 'participations' | 'winrate' | 'rerolls' | 'messages' | 'watchtime' | 'streak';
export type LbPeriod = 'all' | '30d' | '7d' | '1d';
export type LbSource = 'all' | 'streamer' | 'draw';

export interface LbRow {
  rank: number;
  twitchUserId: string;
  username: string;
  value: number;
  wins?: number;
  entries?: number;
  lastAt?: string | null;
}

export interface LbResult {
  metric: LbMetric;
  channel: string | null;
  period: LbPeriod;
  source: LbSource;
  periodApplies: boolean;
  total: number;
  rows: LbRow[];
  hasMore: boolean;
  generatedAt: string;
}

export interface LbChannel {
  login: string;
  name: string | null;
  avatar: string | null;
  draws: number;
  registered: boolean;
}

export interface PlatformStreamer {
  channelId: string;
  login: string;
  name: string;
  avatar: string | null;
  since: string;
  draws: number;
  wins: number;
  participants: number;
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export const leaderboardApi = {
  list(
    params: { metric: LbMetric; channel?: string | null; period: LbPeriod; source: LbSource; q?: string; offset?: number; limit?: number },
    signal?: AbortSignal,
  ) {
    const qs = new URLSearchParams({ metric: params.metric, period: params.period, source: params.source });
    if (params.channel) qs.set('channel', params.channel);
    if (params.q) qs.set('q', params.q);
    if (params.offset) qs.set('offset', String(params.offset));
    qs.set('limit', String(params.limit ?? 50));
    return get<LbResult>(`/public/leaderboard?${qs.toString()}`, signal);
  },
  channels(signal?: AbortSignal) {
    return get<{ channels: LbChannel[] }>('/public/leaderboard/channels', signal);
  },
  streamers(signal?: AbortSignal) {
    return get<{ streamers: PlatformStreamer[] }>('/public/streamers', signal);
  },

  /** Публичная страница стримера: сколько раздал, кому и насколько честно */
  profile(login: string, signal?: AbortSignal) {
    return get<StreamerProfile>(`/public/streamers/${encodeURIComponent(login)}`, signal);
  },
};

export interface StreamerProfileWin {
  giveawayId: string;
  rollIndex: number;
  source: 'STREAMER' | 'SKIN_DROP';
  title: string;
  username: string;
  twitchUserId: string;
  drawnAt: string;
  ticket: number;
  pool: number;
  drandRound: number | null;
  skin: { name: string; image: string; rarityColor: string; price: number | null; delivered: boolean } | null;
}

export interface StreamerProfile {
  login: string;
  name: string;
  avatar: string | null;
  channelId: string;
  since: string;
  stats: {
    giveaways: number;
    skinDrops: number;
    winners: number;
    uniqueWinners: number;
    skinsWon: number;
    skinsDelivered: number;
    valueWon: number;
    valueDelivered: number;
    drandVerified: number;
    lastDrawAt: string | null;
  };
  fairness: {
    days: number;
    wins: number;
    expectedWins: number;
    anomalies: number;
    topWinners: { username: string; wins: number; expected: number }[];
  } | null;
  recent: StreamerProfileWin[];
  generatedAt: string;
}
