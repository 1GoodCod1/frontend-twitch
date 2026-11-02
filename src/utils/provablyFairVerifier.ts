import type {
  PublicFairnessCertificate,
  PublicFairnessPoolResponse,
} from '../api/fairness.api';

const encoder = new TextEncoder();

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

/**
 * Вычисляет SHA-256 строки UTF-8 средствами браузерного Web Crypto API.
 */
export async function sha256HexBrowser(input: string): Promise<string> {
  const digest = await window.crypto.subtle.digest('SHA-256', encoder.encode(input));
  return bufferToHex(digest);
}

/**
 * Вычисляет HMAC-SHA256(keyString, message) средствами браузерного Web Crypto API.
 */
export async function hmacSha256HexBrowser(keyString: string, message: string): Promise<string> {
  const cryptoKey = await window.crypto.subtle.importKey(
    'raw',
    encoder.encode(keyString),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await window.crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
  return bufferToHex(sig);
}

export function buildCanonicalPoolPayload(
  entries: ReadonlyArray<{ twitchUserId: string; entryWeight: number }>,
): string {
  return entries.map((e) => `${e.twitchUserId}:${Math.max(1, Math.floor(e.entryWeight || 1))}`).join('|');
}

export interface BrowserRollVerificationItem {
  rollIndex: number;
  expectedHmac: string;
  computedHmac: string;
  hmacMatches: boolean;
  sliceHex: string;
  computedDecimal: string;
  expectedTicket: number;
  computedTicket: number;
  ticketMatches: boolean;
  ticketInsideWinnerRange: boolean;
  passed: boolean;
}

export interface BrowserVerificationReport {
  overallStatus: 'VERIFIED' | 'COMMITTED_LOCKED' | 'MISMATCH';
  durationMs: number;
  checkedAtIso: string;
  seedCheck: {
    status: 'PASSED' | 'LOCKED' | 'FAILED';
    expectedHash: string;
    computedHash: string | null;
  };
  poolCheck: {
    status: 'PASSED' | 'NOT_LOADED' | 'TRUNCATED' | 'EMPTY' | 'FAILED';
    expectedHash: string | null;
    computedHash: string | null;
    ticketsContiguous: boolean;
    checkedEntriesCount: number;
  };
  rollChecks: BrowserRollVerificationItem[];
}

/**
 * Независимая криптографическая проверка сертификата розыгрыша прямо в браузере зрителя (без участия сервера).
 */
export async function verifyCertificateInBrowser(
  cert: PublicFairnessCertificate,
  poolData?: PublicFairnessPoolResponse | null,
): Promise<BrowserVerificationReport> {
  const started = performance.now();
  const { fairness } = cert;

  // Шаг 1: Проверка SHA-256(serverSeed) === serverSeedHash
  let seedStatus: 'PASSED' | 'LOCKED' | 'FAILED' = 'LOCKED';
  let computedSeedHash: string | null = null;

  if (fairness.seedRevealed && fairness.serverSeed) {
    computedSeedHash = await sha256HexBrowser(fairness.serverSeed);
    seedStatus =
      computedSeedHash.toLowerCase() === fairness.serverSeedHash.toLowerCase()
        ? 'PASSED'
        : 'FAILED';
  }

  // Шаг 2: Проверка канонического пула билетов SHA-256("twitchUserId:weight|...")
  let poolStatus: BrowserVerificationReport['poolCheck']['status'] = 'NOT_LOADED';
  let computedPoolHash: string | null = null;
  let expectedPoolHash: string | null =
    fairness.rolls[0]?.participantsHash ?? fairness.participantsHash ?? null;
  let ticketsContiguous = true;
  let checkedEntriesCount = 0;

  if (poolData) {
    expectedPoolHash = poolData.participantsHash ?? expectedPoolHash;
    checkedEntriesCount = poolData.entries.length;
    if (poolData.truncated) {
      poolStatus = 'TRUNCATED';
    } else if (poolData.entries.length === 0) {
      poolStatus = 'EMPTY';
    } else {
      let cursor = 1;
      for (const e of poolData.entries) {
        const w = Math.max(1, Math.floor(e.entryWeight || 1));
        if (e.ticketFrom !== cursor || e.ticketTo !== cursor + w - 1) {
          ticketsContiguous = false;
          break;
        }
        cursor += w;
      }
      const canonical = buildCanonicalPoolPayload(poolData.entries);
      computedPoolHash = await sha256HexBrowser(canonical);
      poolStatus =
        ticketsContiguous &&
        !!expectedPoolHash &&
        computedPoolHash.toLowerCase() === expectedPoolHash.toLowerCase()
          ? 'PASSED'
          : 'FAILED';
    }
  }

  // Шаг 3: Пересчёт каждого броска через HMAC-SHA256 и 52-битный срез
  const rollChecks: BrowserRollVerificationItem[] = [];
  if (fairness.seedRevealed && fairness.serverSeed) {
    for (const r of fairness.rolls) {
      const payload = `${cert.giveawayId}:${r.participantsHash}:${r.rollIndex}`;
      const computedHmac = await hmacSha256HexBrowser(fairness.serverSeed, payload);
      const sliceHex = computedHmac.slice(0, 13);
      const decimalNum = Number.parseInt(sliceHex, 16);
      const computedTicket = (decimalNum % Math.max(1, r.totalTickets)) + 1;

      const hmacMatches = computedHmac.toLowerCase() === r.hmacHex.toLowerCase();
      const ticketMatches = computedTicket === r.winningTicket;
      const ticketInsideWinnerRange =
        r.winningTicket >= r.winnerTicketFrom && r.winningTicket <= r.winnerTicketTo;

      rollChecks.push({
        rollIndex: r.rollIndex,
        expectedHmac: r.hmacHex,
        computedHmac,
        hmacMatches,
        sliceHex,
        computedDecimal: decimalNum.toString(10),
        expectedTicket: r.winningTicket,
        computedTicket,
        ticketMatches,
        ticketInsideWinnerRange,
        passed: hmacMatches && ticketMatches && ticketInsideWinnerRange,
      });
    }
  }

  const anyRollFailed = rollChecks.some((c) => !c.passed);
  const poolFailed = poolStatus === 'FAILED';

  let overallStatus: BrowserVerificationReport['overallStatus'] = 'COMMITTED_LOCKED';
  if (seedStatus === 'FAILED' || anyRollFailed || poolFailed) {
    overallStatus = 'MISMATCH';
  } else if (seedStatus === 'PASSED') {
    overallStatus = 'VERIFIED';
  }

  return {
    overallStatus,
    durationMs: Math.max(1, Math.round((performance.now() - started) * 10) / 10),
    checkedAtIso: new Date().toISOString(),
    seedCheck: {
      status: seedStatus,
      expectedHash: fairness.serverSeedHash,
      computedHash: computedSeedHash,
    },
    poolCheck: {
      status: poolStatus,
      expectedHash: expectedPoolHash,
      computedHash: computedPoolHash,
      ticketsContiguous,
      checkedEntriesCount,
    },
    rollChecks,
  };
}

/**
 * Симулятор формулы рандома для интерактивного обучающего окна «От А до Я».
 */
export async function simulateRollInBrowser(params: {
  serverSeed: string;
  giveawayId: string;
  participantsHash: string;
  rollIndex: number;
  totalTickets: number;
}): Promise<{
  serverSeedHash: string;
  payload: string;
  hmacHex: string;
  sliceHex: string;
  rollDecimal: string;
  winningTicket: number;
}> {
  const safeTotal = Math.max(1, Math.min(10_000_000, Math.floor(params.totalTickets || 1)));
  const safeIndex = Math.max(1, Math.floor(params.rollIndex || 1));
  const serverSeedHash = await sha256HexBrowser(params.serverSeed);
  const payload = `${params.giveawayId}:${params.participantsHash}:${safeIndex}`;
  const hmacHex = await hmacSha256HexBrowser(params.serverSeed, payload);
  const sliceHex = hmacHex.slice(0, 13);
  const dec = Number.parseInt(sliceHex, 16);
  const winningTicket = (dec % safeTotal) + 1;
  return {
    serverSeedHash,
    payload,
    hmacHex,
    sliceHex,
    rollDecimal: dec.toString(10),
    winningTicket,
  };
}

export function randomHexSeedBrowser(byteLength = 32): string {
  const arr = new Uint8Array(byteLength);
  window.crypto.getRandomValues(arr);
  return bufferToHex(arr.buffer);
}

