import { api } from './axios';

const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type FairnessSourceType = 'STREAMER' | 'PUBLIC_DRAW';

export type FairnessRollOutcome = 'WON' | 'REROLLED' | 'REJECTED_BY_RULES' | 'BLOCKED';

export interface FairnessRollPublicView {
  rollIndex: number;
  participantsCount: number;
  totalTickets: number;
  participantsHash: string;
  payload: string;
  hmacHex: string;
  sliceHex: string;
  rollDecimal: string;
  winningTicket: number;
  winnerTwitchUserId: string;
  winnerUsername: string;
  winnerTicketFrom: number;
  winnerTicketTo: number;
  winnerWeight: number;
  outcome: FairnessRollOutcome;
  rejectionReason: string | null;
  drawnAt: string;
}

export interface FairnessProofSummary {
  algorithm: string;
  serverSeedHash: string;
  seedRevealed: boolean;
  serverSeed: string | null;
  seedRevealedAt: string | null;
  participantsHash: string | null;
  winnersCount: number;
  rolls: FairnessRollPublicView[];
}

export interface FairnessWinnerView {
  twitchUserId: string;
  username: string;
  avatar?: string | null;
  status: 'WON' | 'REROLLED' | 'BLOCKED';
  rerollReason?: string | null;
  wonAt: string;
  winningTicket: number | null;
}

export type ViewerParticipationOutcome =
  | 'PENDING_DRAW'
  | 'WON'
  | 'REROLLED'
  | 'BLOCKED'
  | 'NOT_SELECTED'
  | 'REJECTED_RULES'
  | 'CANCELLED';

export interface ViewerParticipationItem {
  giveawayId: string;
  source: FairnessSourceType;
  title: string;
  status: 'ACTIVE' | 'ENDED' | 'CANCELLED';
  startedAt: string;
  endedAt: string | null;
  entryMode: string;
  keywords: string[];
  channel: {
    channelId: string;
    login: string;
    displayName: string;
    avatar: string | null;
  };
  myEntry: {
    entryTimestamp: string;
    entryMessage: string | null;
    entryWeight: number;
    ticketFrom: number | null;
    ticketTo: number | null;
    totalParticipants: number;
    totalTickets: number;
    winChancePercent: number | null;
    isEligible: boolean;
    rejectionReason: string | null;
    outcome: ViewerParticipationOutcome;
    rerollReason: string | null;
  };
  winners: FairnessWinnerView[];
  fairness: FairnessProofSummary | null;
}

export interface ViewerParticipationsResponse {
  total: number;
  activeCount: number;
  wonCount: number;
  items: ViewerParticipationItem[];
}

export interface FairnessEntryPublicRow {
  twitchUserId: string;
  username: string;
  entryWeight: number;
  ticketFrom: number;
  ticketTo: number;
  entryTimestamp: string;
  isEligible: boolean;
  rejectionReason: string | null;
}

export interface PublicFairnessCertificate {
  giveawayId: string;
  source: FairnessSourceType;
  title: string;
  status: 'ACTIVE' | 'ENDED' | 'CANCELLED';
  startedAt: string;
  endedAt: string | null;
  entryMode: string;
  keywords: string[];
  winnersCount: number;
  totalParticipants: number;
  totalTickets: number;
  channel: {
    channelId: string;
    login: string;
    displayName: string;
    avatar: string | null;
  };
  fairness: FairnessProofSummary;
  winners: FairnessWinnerView[];
  viewerEntry: FairnessEntryPublicRow | null;
  entriesPreview: {
    items: FairnessEntryPublicRow[];
    total: number;
    limit: number;
    offset: number;
  };
}

export interface PublicFairnessPoolResponse {
  giveawayId: string;
  totalParticipants: number;
  totalTickets: number;
  participantsHash: string | null;
  truncated: boolean;
  entries: Array<{
    twitchUserId: string;
    username: string;
    entryWeight: number;
    ticketFrom: number;
    ticketTo: number;
  }>;
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, { signal });
  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as { message?: string | string[] };
      if (errBody?.message) {
        msg = Array.isArray(errBody.message) ? errBody.message.join(', ') : errBody.message;
      }
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const fairnessApi = {
  /** Авторизованный запрос зрителя (через httpOnly viewer cookie) */
  async getMyParticipations(): Promise<ViewerParticipationsResponse> {
    const res = await api.get<ViewerParticipationsResponse>('/fairness/viewer/participations');
    return res.data;
  },

  /** Публичный сертификат честности любого розыгрыша */
  async getPublicCertificate(
    giveawayId: string,
    opts?: {
      viewerTwitchId?: string;
      search?: string;
      limit?: number;
      offset?: number;
      signal?: AbortSignal;
    },
  ): Promise<PublicFairnessCertificate> {
    const params = new URLSearchParams();
    if (opts?.viewerTwitchId) params.set('viewerTwitchId', opts.viewerTwitchId);
    if (opts?.search) params.set('search', opts.search);
    if (opts?.limit !== undefined) params.set('limit', String(opts.limit));
    if (opts?.offset !== undefined) params.set('offset', String(opts.offset));
    const qs = params.toString();
    return fetchJson<PublicFairnessCertificate>(
      `/public/fairness/${encodeURIComponent(giveawayId)}${qs ? `?${qs}` : ''}`,
      opts?.signal,
    );
  },

  /** Полный канонический пул билетов для пересчёта SHA-256 пула в браузере */
  async getPublicPool(
    giveawayId: string,
    rollIndex?: number,
    signal?: AbortSignal,
  ): Promise<PublicFairnessPoolResponse> {
    const qs = rollIndex !== undefined ? `?rollIndex=${encodeURIComponent(String(rollIndex))}` : '';
    return fetchJson<PublicFairnessPoolResponse>(
      `/public/fairness/${encodeURIComponent(giveawayId)}/pool${qs}`,
      signal,
    );
  },

  /** Публичный список участий пользователя по его Twitch User ID */
  async getPublicUserParticipations(
    twitchUserId: string,
    signal?: AbortSignal,
  ): Promise<ViewerParticipationsResponse> {
    return fetchJson<ViewerParticipationsResponse>(
      `/public/fairness/user/${encodeURIComponent(twitchUserId)}/participations`,
      signal,
    );
  },
};

