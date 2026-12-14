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

function dayStart(iso: string): number | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function dayInput(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export function inSpan(iso: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  const day = dayStart(iso);
  if (day == null) return false;
  if (from) {
    const start = dayInput(from);
    if (start != null && day < start) return false;
  }
  if (to) {
    const end = dayInput(to);
    if (end != null && day > end) return false;
  }
  return true;
}

function when(at: string, fallback: string): string {
  return dayStart(at) != null ? at : fallback;
}

export function rangedDeposit(item: DepositCase, from: string, to: string): number {
  return inSpan(item.createdAt, from, to) ? item.deposit : 0;
}

export function rangedTopups(item: DepositCase, from: string, to: string): number {
  return item.topups.reduce((sum, row) => {
    return sum + (inSpan(when(row.at, item.createdAt), from, to) ? row.amount : 0);
  }, 0);
}

export function rangedIn(item: DepositCase, from: string, to: string): number {
  return rangedDeposit(item, from, to) + rangedTopups(item, from, to);
}

export function rangedOut(item: DepositCase, countStreamer: boolean, from: string, to: string): number {
  return item.withdrawals.reduce((sum, row) => {
    if (!countStreamer && row.who === 'streamer') return sum;
    if (!inSpan(when(row.at, item.createdAt), from, to)) return sum;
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

const DEPOSITS_CHANGED = 'strogo-deposits-changed';

/** Правая колонка кабинета слушает это и обновляет деп/вывод без перезагрузки страницы. */
export function notifyDepositsChanged(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(DEPOSITS_CHANGED));
}

export function subscribeDepositsChanged(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(DEPOSITS_CHANGED, onChange);
  return () => window.removeEventListener(DEPOSITS_CHANGED, onChange);
}

const USD_RUB_KEY = 'vl-deposit-usd-rub';

export function loadUsdRubRate(): number | null {
  try {
    const raw = localStorage.getItem(USD_RUB_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function saveUsdRubRate(rate: number) {
  try {
    localStorage.setItem(USD_RUB_KEY, String(rate));
  } catch {
    /* private mode */
  }
}

/** Сводит сумму к рублям. Доллары умножаются на курс ₽ за 1 $. */
export function toRub(amount: number, currency: DepositCurrency, usdRub: number): number {
  return currency === 'USD' ? amount * usdRub : amount;
}

export async function fetchUsdRubRate(): Promise<number | null> {
  const response = await fetch('https://www.cbr-xml-daily.ru/daily_json.js');
  if (!response.ok) return null;
  const data = (await response.json()) as { Valute?: { USD?: { Value?: number } } };
  const value = data.Valute?.USD?.Value;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}
