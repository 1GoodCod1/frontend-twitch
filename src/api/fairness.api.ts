import { API_BASE_URL, api } from './axios';

const baseUrl = API_BASE_URL;

export type FairnessSourceType = 'STREAMER' | 'PUBLIC_DRAW' | 'SKIN_DROP';

export type FairnessRollOutcome = 'WON' | 'REROLLED' | 'REJECTED_BY_RULES' | 'BLOCKED';

export interface FairnessDrandProof {
  round: number;
  randomness: string;
  signature: string;
  chainHash: string;
}

/** Фиксация броска до выхода раунда drand + метка времени RFC 3161 на sha256(payload). */
export interface FairnessCommitProof {
  /** "giveawayId:participantsHash:rollIndex:drandRound" */
  payload: string;
  committedAt: string | null;
  /** Ответ TSA (DER, base64) */
  stampToken: string | null;
  stampedAt: string | null;
  tsa: string | null;
}

/** Незавершённая попытка броска */
export interface FairnessFailedAttemptView {
  rollIndex: number;
  participantsCount: number;
  totalTickets: number;
  participantsHash: string;
  drandRound: number | null;
  reason: string | null;
  commit: FairnessCommitProof | null;
}

export interface FairnessRollPublicView {
  rollIndex: number;
  algorithm?: string;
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
  drand?: FairnessDrandProof | null;
  commit?: FairnessCommitProof | null;
  randomOrg?: {
    serialNumber: number;
    signature: string;
    random: Record<string, unknown>;
  } | null;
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
  failedAttempts?: FairnessFailedAttemptView[];
  /** Баланс удачи (null — выключен или розыгрыш старый) */
  luckBalance?: FairnessLuckBalanceView | null;
}

/** Мои билеты по балансу удачи — для карточки «Твои билеты» */
export interface ViewerLuck {
  mode: 'off' | 'soft' | 'standard' | 'strict';
  /** true — список закрыт, цифры окончательные */
  final: boolean;
  baseWeight: number;
  /** Сколько было бы без баланса (обычно 100) */
  normalWeight: number;
  weight: number;
  factorPermille: number;
  recentWins: number;
  lastWinAt: string | null;
  /** Когда билеты вернутся к обычным */
  normalAt: string | null;
  windowDays: number;
}

/** Параметры баланса удачи, зафиксированные в розыгрыше */
export interface FairnessLuckBalanceView {
  version: string;
  mode: 'soft' | 'standard' | 'strict';
  windowHours: number;
  penaltyPermille: number;
  bonusPermille: number;
  minPermille: number;
  maxPermille: number;
  ticketUnit: number;
}

export interface FairnessLuckBreakdown {
  giveawayId: string;
  twitchUserId: string;
  username: string;
  config: FairnessLuckBalanceView;
  baseWeight: number;
  factorPermille: number;
  scoreMilli: number;
  entryWeight: number;
  asOf: number;
  events: Array<{ g: string; t: number; c: number; w: 0 | 1; title: string | null }>;
}

export interface FairnessCalibrationViewer {
  twitchUserId: string;
  username: string;
  participations: number;
  wins: number;
  expected: number;
  pValue: number;
  anomaly: boolean;
}

export interface FairnessCalibration {
  channel: string | null;
  days: number;
  sessions: number;
  balancedSessions: number;
  viewers: number;
  wins: number;
  expectedWins: number;
  histogram: Array<{ k: number; actual: number; expected: number }>;
  topWinners: FairnessCalibrationViewer[];
  anomalies: number;
  worstPValue: number;
  generatedAt: string;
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
    /** Баланс удачи: сколько билетов и почему (null — баланс выключен) */
    luck?: ViewerLuck | null;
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
  /** Разбор веса по балансу удачи: билеты = база × 100 × множитель / 1000 */
  luck?: { baseWeight: number; factorPermille: number; scoreMilli: number } | null;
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
  timestampedAt?: string | null;
  timestampToken?: string | null;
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

export interface FairnessRecentItem {
  giveawayId: string;
  rollIndex?: number;
  outcome?: 'WON' | 'REROLLED';
  drawnAt: string;
  winnerUsername: string;
  replacedUsername: string | null;
  channelLogin: string;
  channelDisplayName: string;
  placeLabel: string;
}

export interface FairnessRecentResponse {
  items: FairnessRecentItem[];
  channels: string[];
}

export const fairnessApi = {
  /** Последние розыгрыши для главной страницы честности */
  async listRecent(opts?: { channel?: string; date?: string; signal?: AbortSignal }): Promise<FairnessRecentResponse> {
    const params = new URLSearchParams();
    if (opts?.channel) params.set('channel', opts.channel);
    if (opts?.date) params.set('date', opts.date);
    const qs = params.toString();
    return fetchJson<FairnessRecentResponse>(`/public/fairness${qs ? `?${qs}` : ''}`, opts?.signal);
  },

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

  /** Мои билеты в розыгрыше или раздаче (нужен вход зрителя) */
  async getMyLuck(giveawayId: string): Promise<ViewerLuck | null> {
    const res = await api.get<{ luck: ViewerLuck | null }>(
      `/fairness/viewer/luck/${encodeURIComponent(giveawayId)}`,
    );
    return res.data.luck;
  },

  /** Разбор веса участника по балансу удачи — все входные события */
  async getLuckBreakdown(
    giveawayId: string,
    twitchUserId: string,
    signal?: AbortSignal,
  ): Promise<FairnessLuckBreakdown> {
    return fetchJson<FairnessLuckBreakdown>(
      `/public/fairness/${encodeURIComponent(giveawayId)}/luck/${encodeURIComponent(twitchUserId)}`,
      signal,
    );
  },

  /** Калибровка: сколько побед на самом деле и сколько полагалось по шансам */
  async getCalibration(opts?: { channel?: string; days?: number; signal?: AbortSignal }): Promise<FairnessCalibration> {
    const params = new URLSearchParams();
    if (opts?.channel) params.set('channel', opts.channel);
    if (opts?.days) params.set('days', String(opts.days));
    const qs = params.toString();
    return fetchJson<FairnessCalibration>(`/public/fairness/calibration${qs ? `?${qs}` : ''}`, opts?.signal);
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

