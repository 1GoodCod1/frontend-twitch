const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export interface HttpErrorWithResponse extends Error {
  response: { data: { message?: string }; status: number };
}

function createHttpError(message: string, status: number): HttpErrorWithResponse {
  const err = new Error(message) as HttpErrorWithResponse;
  err.response = { data: { message }, status };
  return err;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${baseUrl}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!response.ok) {
    let message = `HTTP error! status: ${response.status}`;
    try {
      const data = (await response.json()) as { message?: string | string[] };
      if (data?.message) message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    } catch {
      /* ignore */
    }
    throw createHttpError(message, response.status);
  }
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

export type PublicGiveawayStatus = 'active' | 'ended';

export interface PublicGiveawayWinner {
  twitchUserId: string;
  username: string;
}

export interface PublicGiveawayFairnessRollBrief {
  rollIndex: number;
  winningTicket: number;
  totalTickets: number;
  winnerUsername: string;
}

export interface PublicGiveawayDrawState {
  winners: PublicGiveawayWinner[];
  /** Только в ответе на розыгрыш владельцу: ники других участников для анимации Plinko */
  sample?: string[];
  wonAt: number;
  responseMessage: string | null;
  respondedAt: number | null;
  /** Ответ каждого победителя отдельно: ключ — twitchUserId (или ник в нижнем регистре) */
  responses?: Record<string, { message: string; respondedAt: number }>;
  stats?: {
    messages: number;
    duplicates: number;
  };
  fairness?: {
    giveawayId: string;
    serverSeedHash: string;
    serverSeed: string | null;
    rolls: PublicGiveawayFairnessRollBrief[];
  };
}

export interface CreatePublicGiveawayPayload {
  channel: string;
  keyword?: string;
  anyMessage?: boolean;
  durationSec?: number;
  winnersCount?: number;
  _hp?: string;
}

export interface CreatePublicGiveawayResult {
  id: string;
  ownerToken: string;
  channelId: string;
  channelLogin: string;
  keywords: string[];
  anyMessage: boolean;
  winnersCount: number;
  endsAt?: number;
  serverSeedHash?: string;
}

export interface PublicGiveawayView {
  id: string;
  channelId: string;
  channelLogin: string;
  keywords: string[];
  anyMessage: boolean;
  winnersCount: number;
  status: PublicGiveawayStatus;
  createdAt: number;
  endsAt?: number;
  serverSeedHash?: string;
  count: number;
  stats?: {
    messages: number;
    duplicates: number;
  };
}

export const publicGiveawayApi = {
  create(payload: CreatePublicGiveawayPayload): Promise<CreatePublicGiveawayResult> {
    return request('/public/quick', { method: 'POST', body: JSON.stringify(payload) });
  },
  get(id: string): Promise<PublicGiveawayView> {
    return request(`/public/quick/${id}`);
  },
  draw(
    id: string,
    ownerToken: string,
    opts?: { count?: number; reroll?: boolean },
  ): Promise<PublicGiveawayDrawState> {
    return request(`/public/quick/${id}/draw`, {
      method: 'POST',
      body: JSON.stringify({
        ownerToken,
        ...(opts?.count ? { count: opts.count } : {}),
        ...(opts?.reroll ? { reroll: true } : {}),
      }),
    });
  },
  getDrawState(id: string): Promise<PublicGiveawayDrawState | null> {
    return request(`/public/quick/${id}/draw`);
  },
  stop(id: string, ownerToken: string): Promise<{ ok: true }> {
    return request(`/public/quick/${id}/stop`, {
      method: 'POST',
      body: JSON.stringify({ ownerToken }),
    });
  },
};
