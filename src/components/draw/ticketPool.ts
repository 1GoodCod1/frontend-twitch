import { fairnessApi } from '../../api/fairness.api';
import { loadLatestTicketRoll, type TicketRoll } from '../ticket/TicketDrawModal';

/**
 * Общее для розыгрышей по билетам (кейс, лототрон): пул «билет → ник»
 * на момент броска сервера и проверка, что он сходится с выпавшим билетом.
 */

/** Ник по номеру билета */
export type Board = {
  total: number;
  /** Номера настоящие (из пула честности), их можно показывать */
  numbered: boolean;
  at: (ticket: number) => string | null;
};

export type PoolRow = { username: string; ticketFrom: number; ticketTo: number };

export const EMPTY_BOARD: Board = { total: 0, numbered: true, at: () => null };

export function randomInt(max: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % Math.max(1, max);
}

export function boardFromRows(rows: PoolRow[], total: number): Board {
  const sorted = [...rows].sort((a, b) => a.ticketFrom - b.ticketFrom);
  return {
    total,
    numbered: true,
    at: (t) => {
      let lo = 0;
      let hi = sorted.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const r = sorted[mid];
        if (t < r.ticketFrom) hi = mid - 1;
        else if (t > r.ticketTo) lo = mid + 1;
        else return r.username;
      }
      return null;
    },
  };
}

export async function fetchPool(id: string, rollIndex?: number) {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), 5000);
  try {
    return await fairnessApi.getPublicPool(id, rollIndex, ctl.signal);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Точный пул на момент броска. Если ник на выпавшем билете не сходится, соседей не выдумываем. */
export async function boardForRoll(id: string | undefined, roll: TicketRoll): Promise<Board> {
  const total = Math.max(1, roll.totalTickets, roll.winningTicket);
  const winner = roll.winnerUsername.toLowerCase();
  if (id) {
    const tries = roll.rollIndex ? [roll.rollIndex, undefined] : [undefined];
    for (const idx of tries) {
      const res = await fetchPool(id, idx);
      if (!res || res.totalTickets !== total) continue;
      const b = boardFromRows(res.entries, total);
      if ((b.at(roll.winningTicket) ?? '').toLowerCase() === winner) return b;
    }
  }
  return { total, numbered: true, at: (t) => (t === roll.winningTicket ? roll.winnerUsername : null) };
}

/** Бросок для i-го победителя: из ответа сервера или из сертификата честности */
export async function resolveRoll(
  giveawayId: string | undefined,
  known: TicketRoll | null | undefined,
  nick: string,
  startedAt: number,
): Promise<TicketRoll | null> {
  if (known && known.winningTicket >= 1) return known;
  if (giveawayId && nick) return loadLatestTicketRoll(giveawayId, nick, startedAt);
  return null;
}

/** Ники прошлых победителей — они уже выбыли из пула */
export async function loadGoneWinners(giveawayId: string): Promise<Set<string>> {
  try {
    const cert = await fairnessApi.getPublicCertificate(giveawayId, { limit: 1 });
    return new Set(
      cert.fairness?.rolls?.filter((r) => r.outcome === 'WON').map((r) => r.winnerUsername.toLowerCase()) ?? [],
    );
  } catch {
    return new Set();
  }
}
