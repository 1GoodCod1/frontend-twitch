import { api } from './axios';
import type { DepositCase, DepositCurrency, WithdrawWho } from '../utils/depositLedger';

export interface CreateDepositBody {
  winnerId?: string;
  nick: string;
  site?: string;
  currency: DepositCurrency;
  deposit: number;
  topups?: { amount: number }[];
  withdrawals?: { amount: number; who: WithdrawWho }[];
  note?: string;
}

export const depositsApi = {
  list: async (): Promise<DepositCase[]> => {
    const response = await api.get('/deposits');
    return response.data;
  },

  /** Все дела зрителя у стримера — история выводов в карточке победителя */
  byViewer: async (twitchUserId: string, nick?: string): Promise<DepositCase[]> => {
    const response = await api.get(`/deposits/viewer/${encodeURIComponent(twitchUserId)}`, { params: nick ? { nick } : undefined });
    return Array.isArray(response.data) ? response.data : [];
  },
  byWinner: async (winnerId: string): Promise<DepositCase | null> => {
    const response = await api.get(`/deposits/winner/${winnerId}`);
    return response.data ?? null;
  },

  create: async (body: CreateDepositBody): Promise<DepositCase> => {
    const response = await api.post('/deposits', body);
    return response.data;
  },

  patch: async (
    id: string,
    body: { site?: string; note?: string; addTopup?: number; addWithdrawal?: { amount: number; who: WithdrawWho } },
  ): Promise<DepositCase> => {
    const response = await api.patch(`/deposits/${id}`, body);
    return response.data;
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/deposits/${id}`);
  },
};
