export type DepositCurrency = 'RUB' | 'USD';
export type WithdrawWho = 'winner' | 'streamer';

export interface DepositTopup {
  id: string;
  amount: number;
  at: string;
}

export interface DepositWithdrawal {
  id: string;
  amount: number;
  who: WithdrawWho;
  at: string;
}

export interface DepositCase {
  id: string;
  winnerId: string | null;
  nick: string;
  site: string;
  currency: DepositCurrency;
  deposit: number;
  topups: DepositTopup[];
  withdrawals: DepositWithdrawal[];
  note: string;
  createdAt: string;
}

export function caseIn(item: DepositCase): number {
  return item.deposit + item.topups.reduce((sum, row) => sum + row.amount, 0);
}

export function caseTopups(item: DepositCase): number {
  return item.topups.reduce((sum, row) => sum + row.amount, 0);
}

export function caseOut(item: DepositCase, countStreamer: boolean): number {
  return item.withdrawals.reduce((sum, row) => {
    if (!countStreamer && row.who === 'streamer') return sum;
    return sum + row.amount;
  }, 0);
}

export function parseMoney(raw: string): number | null {
  const normalized = raw.replace(/\s/g, '').replace(',', '.');
  if (!normalized) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

export function formatMoney(amount: number, currency: DepositCurrency): string {
  const formatted = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 }).format(amount);
  return currency === 'RUB' ? `${formatted} ₽` : `$${formatted}`;
}
