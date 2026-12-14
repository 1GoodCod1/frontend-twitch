import { fetchBeacon, type ChainClient, type ChainInfo, type RandomnessBeacon } from 'drand-client';
import type {
  FairnessCommitProof,
  FairnessDrandProof,
  FairnessRollPublicView,
  PublicFairnessCertificate,
  PublicFairnessPoolResponse,
} from '../api/fairness.api';

export const FAIRNESS_ALGORITHM_V1 = 'HMAC-SHA256-52BIT-V1' as const;
export const FAIRNESS_ALGORITHM_V2 = 'DRAND-HMAC-SHA256-V2' as const;

export const TWO_POW_52 = 2 ** 52; // 4503599627370496

/**
 * Закреплённые параметры сети drand quicknet (League of Entropy, раунд каждые 3 сек).
 * Проверены по GET https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/info
 */
export const DRAND_QUICKNET_CHAIN_INFO: ChainInfo = {
  public_key:
    '83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a',
  period: 3,
  genesis_time: 1692803367,
  hash: '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971',
  groupHash: 'f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e',
  schemeID: 'bls-unchained-g1-rfc9380',
  metadata: {
    beaconID: 'quicknet',
  },
};

export const DRAND_QUICKNET_MIRRORS: readonly string[] = [
  'https://api.drand.sh',
  'https://api2.drand.sh',
  'https://api3.drand.sh',
  'https://drand.cloudflare.com',
];

const encoder = new TextEncoder();

function getSubtleCrypto(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error('Web Crypto API недоступен');
  }
  return cryptoObj.subtle;
}

function bufferToHex(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

/**
 * Вычисляет SHA-256 строки UTF-8 средствами Web Crypto API.
 */
export async function sha256HexBrowser(input: string): Promise<string> {
  const digest = await getSubtleCrypto().digest('SHA-256', encoder.encode(input));
  return bufferToHex(digest);
}

/**
 * Вычисляет HMAC-SHA256(keyString, message) средствами Web Crypto API.
 */
export async function hmacSha256HexBrowser(keyString: string, message: string): Promise<string> {
  const subtle = getSubtleCrypto();
  const cryptoKey = await subtle.importKey(
    'raw',
    encoder.encode(keyString),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await subtle.sign('HMAC', cryptoKey, encoder.encode(message));
  return bufferToHex(sig);
}

export function buildCanonicalPoolPayload(
  entries: ReadonlyArray<{ twitchUserId: string; entryWeight: number }>,
): string {
  return entries.map((e) => `${e.twitchUserId}:${Math.max(1, Math.floor(e.entryWeight || 1))}`).join('|');
}

export interface ProvablyFairRollComputationV2Browser {
  payload: string;
  hmacHex: string;
  sliceHex: string;
  rollDecimal: string;
  winningTicket: number;
  continuationIndex: number;
  chunkIndex: number;
}

/**
 * Полный браузерный эквивалент серверной функции computeProvablyFairRollV2:
 *   payload = "${giveawayId}:${participantsHash}:${rollIndex}:${drandRound}:${drandRandomness}"
 *   hmacHex = HMAC-SHA256(serverSeed, payload)
 *   Берём по 4 52-битных куска (13 hex) из каждого дайджеста, limit = floor(2^52 / totalTickets) * totalTickets.
 *   Первый кусок x < limit -> ticket = (x % totalTickets) + 1.
 *   Если куски кончились — продолжаем с HMAC-SHA256(serverSeed, payload + ":" + n), n = 1, 2, ...
 */
export async function computeProvablyFairRollV2Browser(params: {
  serverSeed: string;
  giveawayId: string;
  participantsHash: string;
  rollIndex: number;
  drandRound: number;
  drandRandomness: string;
  totalTickets: number;
}): Promise<ProvablyFairRollComputationV2Browser> {
  const { serverSeed, giveawayId, participantsHash, drandRound, drandRandomness, totalTickets } = params;
  if (!Number.isInteger(totalTickets) || totalTickets < 1 || totalTickets > TWO_POW_52) {
    throw new Error('totalTickets must be an integer in [1, 2^52]');
  }
  const safeRollIndex = Math.max(1, Math.floor(params.rollIndex));
  const payload = `${giveawayId}:${participantsHash}:${safeRollIndex}:${drandRound}:${drandRandomness}`;
  const baseHmacHex = await hmacSha256HexBrowser(serverSeed, payload);
  const limit = Math.floor(TWO_POW_52 / totalTickets) * totalTickets;

  for (let n = 0; n < 10_000; n++) {
    const digestHex = n === 0 ? baseHmacHex : await hmacSha256HexBrowser(serverSeed, `${payload}:${n}`);
    for (let chunkIndex = 0; chunkIndex < 4; chunkIndex++) {
      const start = chunkIndex * 13;
      const sliceHex = digestHex.slice(start, start + 13);
      const x = Number.parseInt(sliceHex, 16);
      if (x < limit) {
        return {
          payload,
          hmacHex: baseHmacHex,
          sliceHex,
          rollDecimal: String(x),
          winningTicket: (x % totalTickets) + 1,
          continuationIndex: n,
          chunkIndex,
        };
      }
    }
  }

  throw new Error('Rejection sampling exceeded maximum iterations');
}

export interface DrandVerificationResult {
  status: 'PASSED' | 'FAILED';
  blsValid: boolean;
  mirrorMatched: boolean;
  mirrorUrl: string | null;
  reason: string;
}

/**
 * Проверяет BLS-подпись маяка drand локально через drand-client с закреплённым публичным ключом quicknet.
 */
export async function verifyDrandBlsLocal(
  beacon: { round: number; randomness: string; signature: string },
  expectedRound: number,
  chainInfo: ChainInfo = DRAND_QUICKNET_CHAIN_INFO,
): Promise<boolean> {
  if (
    !beacon ||
    beacon.round !== expectedRound ||
    !beacon.randomness ||
    !beacon.signature
  ) {
    return false;
  }

  const staticClient: ChainClient = {
    options: {
      disableBeaconVerification: false,
      noCache: true,
      chainVerificationParams: {
        chainHash: chainInfo.hash,
        publicKey: chainInfo.public_key,
      },
    },
    chain: () => ({
      baseUrl: DRAND_QUICKNET_MIRRORS[0],
      info: async () => chainInfo,
    }),
    latest: async () => beacon as RandomnessBeacon,
    get: async () => beacon as RandomnessBeacon,
  };

  try {
    await fetchBeacon(staticClient, expectedRound);
    return true;
  } catch {
    return false;
  }
}

/**
 * Скачивает раунд drand с зеркала, сверяет randomness/signature и проверяет BLS-подпись через drand-client.
 */
export async function verifyDrandRoundInBrowser(
  drand: FairnessDrandProof,
  opts?: { fetchFn?: typeof fetch; mirrors?: readonly string[] },
): Promise<DrandVerificationResult> {
  if (drand.chainHash.toLowerCase() !== DRAND_QUICKNET_CHAIN_INFO.hash.toLowerCase()) {
    return {
      status: 'FAILED',
      blsValid: false,
      mirrorMatched: false,
      mirrorUrl: null,
      reason: 'неизвестная сеть drand',
    };
  }

  const fetchFn = opts?.fetchFn ?? fetch;
  const mirrors = opts?.mirrors ?? DRAND_QUICKNET_MIRRORS;

  let fetchedBeacon: { round: number; randomness: string; signature: string } | null = null;
  let mirrorUrl: string | null = null;

  for (const mirror of mirrors) {
    const url = `${mirror.replace(/\/+$/, '')}/${DRAND_QUICKNET_CHAIN_INFO.hash}/public/${drand.round}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetchFn(url, { headers: { accept: 'application/json' }, signal: ctrl.signal });
      if (!res.ok) continue;
      const data = (await res.json()) as { round?: unknown; randomness?: unknown; signature?: unknown };
      if (
        typeof data.round === 'number' &&
        typeof data.randomness === 'string' &&
        typeof data.signature === 'string'
      ) {
        fetchedBeacon = {
          round: data.round,
          randomness: data.randomness.toLowerCase(),
          signature: data.signature.toLowerCase(),
        };
        mirrorUrl = url;
        break;
      }
    } catch {
      // try next mirror
    } finally {
      clearTimeout(timer);
    }
  }

  const localBlsValid = await verifyDrandBlsLocal(
    {
      round: drand.round,
      randomness: drand.randomness.toLowerCase(),
      signature: drand.signature.toLowerCase(),
    },
    drand.round,
  );

  if (!localBlsValid) {
    return {
      status: 'FAILED',
      blsValid: false,
      mirrorMatched: false,
      mirrorUrl,
      reason: 'подпись BLS не сошлась',
    };
  }

  if (!fetchedBeacon) {
    return {
      status: 'PASSED',
      blsValid: true,
      mirrorMatched: false,
      mirrorUrl: null,
      reason: 'подпись BLS проверена локально (зеркало недоступно)',
    };
  }

  const mirrorMatched =
    fetchedBeacon.round === drand.round &&
    fetchedBeacon.randomness === drand.randomness.toLowerCase() &&
    fetchedBeacon.signature === drand.signature.toLowerCase();

  if (!mirrorMatched) {
    return {
      status: 'FAILED',
      blsValid: true,
      mirrorMatched: false,
      mirrorUrl,
      reason: 'раунд drand на зеркале отличается от записанного',
    };
  }

  return {
    status: 'PASSED',
    blsValid: true,
    mirrorMatched: true,
    mirrorUrl,
    reason: 'раунд сверен с drand, подпись BLS верна',
  };
}

export interface BrowserRollVerificationItem {
  rollIndex: number;
  algorithm: string;
  isV2: boolean;
  expectedHmac: string;
  computedHmac: string;
  hmacMatches: boolean;
  sliceHex: string;
  computedDecimal: string;
  expectedTicket: number;
  computedTicket: number;
  ticketMatches: boolean;
  ticketInsideWinnerRange: boolean;
  drandCheck: DrandVerificationResult | null;
  /** V2: пул и номер раунда зафиксированы до выхода раунда (метка RFC 3161). null для V1. */
  commitCheck: CommitVerification | null;
  /** Для старых V1 бросков RANDOM.ORG: предупреждение если userData отсутствует или не совпадает */
  randomOrgWarning: string | null;
  passed: boolean;
}

/**
 * Проверка фиксации броска до выхода раунда drand.
 * PASSED — метка поставлена раньше раунда; LATE — метка позже раунда (фиксацию не доказывает);
 * MISSING — метки нет (служба меток не ответила); FAILED — данные фиксации не сходятся с броском.
 */
export interface CommitVerification {
  status: 'PASSED' | 'LATE' | 'MISSING' | 'FAILED';
  payload: string | null;
  tsa: string | null;
  stampedAt: string | null;
  roundAt: string | null;
  /** На сколько секунд метка раньше раунда (может быть отрицательным) */
  leadSec: number | null;
  reason: string;
}

/** Незавершённая попытка: каким был бы билет, если бы бросок досчитали. */
export interface FailedAttemptVerification {
  rollIndex: number;
  drandRound: number | null;
  reason: string | null;
  commitCheck: CommitVerification;
  /** null — seed ещё не раскрыт или раунд не получен */
  wouldBeTicket: number | null;
  totalTickets: number;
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
  /** Владелец выпавшего билета по проверенному пулу совпадает с записанным победителем */
  ownerCheck: {
    status: 'PASSED' | 'FAILED' | 'NOT_LOADED';
    rollIndex: number | null;
    ownerUsername: string | null;
    ticketFrom: number | null;
    ticketTo: number | null;
  };
  rollChecks: BrowserRollVerificationItem[];
  failedAttempts: FailedAttemptVerification[];
}

/**
 * Раунд по метке: первый, который выходит не раньше genTime + 1 с
 * (метка округляет время вниз до секунды, настоящий момент меньше genTime + 1 с).
 */
export function drandRoundForStampMs(stampedAtMs: number): number {
  const sec = (stampedAtMs + 1000) / 1000 - DRAND_QUICKNET_CHAIN_INFO.genesis_time;
  if (sec <= 0) return 1;
  return Math.ceil(sec / DRAND_QUICKNET_CHAIN_INFO.period) + 1;
}

/** Время публикации раунда drand quicknet, мс */
export function drandRoundTimeMs(round: number): number {
  return (DRAND_QUICKNET_CHAIN_INFO.genesis_time + (round - 1) * DRAND_QUICKNET_CHAIN_INFO.period) * 1000;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesInclude(haystack: Uint8Array, needle: Uint8Array): boolean {
  outer: for (let i = 0; i + needle.length <= haystack.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return true;
  }
  return false;
}

/** genTime (GeneralizedTime) из ответа TSA; точность — секунда, округлено вниз */
function readStampGenTime(bytes: Uint8Array): Date | null {
  let text = '';
  for (let i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
  const m = text.match(/(20\d{12})(?:\.\d+)?Z/);
  if (!m) return null;
  const raw = m[1];
  const d = new Date(
    `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}T${raw.slice(8, 10)}:${raw.slice(10, 12)}:${raw.slice(12, 14)}Z`,
  );
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Проверяет, что строка фиксации описывает именно этот бросок и что метка времени на неё
 * поставлена раньше, чем вышел раунд drand. Подлинность подписи TSA проверяется openssl (скрипт).
 */
export async function verifyCommitInBrowser(
  giveawayId: string,
  roll: {
    rollIndex: number;
    participantsHash: string;
    drandRound: number | null | undefined;
    commit?: FairnessCommitProof | null;
  },
): Promise<CommitVerification> {
  const round = roll.drandRound ?? null;
  const roundAt = round ? drandRoundTimeMs(round) : null;
  const base: Omit<CommitVerification, 'status' | 'reason'> = {
    payload: roll.commit?.payload ?? null,
    tsa: roll.commit?.tsa ?? null,
    stampedAt: null,
    roundAt: roundAt ? new Date(roundAt).toISOString() : null,
    leadSec: null,
  };
  if (!roll.commit || !round) return { ...base, status: 'MISSING', reason: 'фиксация не записана' };

  // Новый формат: раунд не входит в строку, а выводится из метки по правилу.
  // Старый формат: раунд вписан в строку, метка должна быть раньше его выхода.
  const roundFromStamp = roll.commit.payload.split(':').length === 3;
  const expected = roundFromStamp
    ? `${giveawayId}:${roll.participantsHash}:${roll.rollIndex}`
    : `${giveawayId}:${roll.participantsHash}:${roll.rollIndex}:${round}`;
  if (roll.commit.payload !== expected) {
    return { ...base, status: 'FAILED', reason: 'строка фиксации не совпадает с броском' };
  }
  if (!roll.commit.stampToken) {
    return { ...base, status: 'MISSING', reason: 'служба меток времени не ответила' };
  }

  let bytes: Uint8Array;
  try {
    bytes = base64ToBytes(roll.commit.stampToken);
  } catch {
    return { ...base, status: 'FAILED', reason: 'метка времени повреждена' };
  }
  const digest = new Uint8Array(await getSubtleCrypto().digest('SHA-256', encoder.encode(expected)));
  if (!bytesInclude(bytes, digest)) {
    return { ...base, status: 'FAILED', reason: 'метка поставлена на другие данные' };
  }
  const genTime = readStampGenTime(bytes);
  if (!genTime || roundAt == null) {
    return { ...base, status: 'FAILED', reason: 'в метке нет времени' };
  }
  // genTime округлено вниз до секунды: реальный момент < genTime + 1 с
  const leadSec = Math.round((roundAt - (genTime.getTime() + 1000)) / 100) / 10;
  const withTime = { ...base, stampedAt: genTime.toISOString(), leadSec };
  if (roundFromStamp) {
    const ruleRound = drandRoundForStampMs(genTime.getTime());
    if (ruleRound !== round) {
      return { ...withTime, status: 'FAILED', reason: `по метке положен раунд #${ruleRound}, а взят #${round}` };
    }
    return { ...withTime, status: 'PASSED', reason: `раунд выбран по метке ${roll.commit.tsa ?? 'TSA'}` };
  }
  if (genTime.getTime() + 1000 <= roundAt) {
    return { ...withTime, status: 'PASSED', reason: `метка ${roll.commit.tsa ?? 'TSA'} раньше раунда` };
  }
  return { ...withTime, status: 'LATE', reason: 'метка поставлена позже выхода раунда' };
}

/** Раунд drand, скачанный с зеркала и проверенный по подписи BLS (для незавершённых попыток). */
export async function fetchVerifiedDrandRound(
  round: number,
  opts?: { fetchFn?: typeof fetch; mirrors?: readonly string[] },
): Promise<{ round: number; randomness: string; signature: string } | null> {
  const fetchFn = opts?.fetchFn ?? fetch;
  const mirrors = opts?.mirrors ?? DRAND_QUICKNET_MIRRORS;
  for (const mirror of mirrors) {
    const url = `${mirror.replace(/\/+$/, '')}/${DRAND_QUICKNET_CHAIN_INFO.hash}/public/${round}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const res = await fetchFn(url, { headers: { accept: 'application/json' }, signal: ctrl.signal });
      if (!res.ok) continue;
      const data = (await res.json()) as { round?: unknown; randomness?: unknown; signature?: unknown };
      if (typeof data.round !== 'number' || typeof data.randomness !== 'string' || typeof data.signature !== 'string') {
        continue;
      }
      const beacon = {
        round: data.round,
        randomness: data.randomness.toLowerCase(),
        signature: data.signature.toLowerCase(),
      };
      if (await verifyDrandBlsLocal(beacon, round)) return beacon;
    } catch {
      // следующее зеркало
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

/**
 * Билет из подписанного ответа RANDOM.ORG (только для старых бросков V1).
 */
export function signedTicketOf(
  proof: { random: Record<string, unknown> } | null | undefined,
): { value: number; min: number; max: number } | null {
  const random = proof?.random;
  if (!random) return null;
  const data = random.data;
  const min = random.min;
  const max = random.max;
  const value = Array.isArray(data) ? data[0] : undefined;
  if (typeof value !== 'number' || typeof min !== 'number' || typeof max !== 'number') return null;
  return { value, min, max };
}

export function isV2Roll(roll: FairnessRollPublicView): boolean {
  return roll.algorithm === FAIRNESS_ALGORITHM_V2 || roll.drand != null;
}

function checkLegacyRandomOrgBinding(
  roll: FairnessRollPublicView,
  giveawayId: string,
  serverSeedHash: string,
): string | null {
  if (!roll.randomOrg) return null;
  const userData = roll.randomOrg.random?.userData as
    | { draw_id?: unknown; commit?: unknown }
    | null
    | undefined;
  if (!userData || typeof userData !== 'object' || !userData.draw_id || !userData.commit) {
    return 'ответ RANDOM.ORG не привязан к розыгрышу (нет userData)';
  }
  if (
    String(userData.draw_id) !== giveawayId ||
    String(userData.commit).toLowerCase() !== serverSeedHash.toLowerCase()
  ) {
    return 'ответ RANDOM.ORG привязан к другому розыгрышу или сиду';
  }
  return null;
}

/**
 * Независимая криптографическая проверка сертификата розыгрыша прямо в браузере зрителя.
 */
export async function verifyCertificateInBrowser(
  cert: PublicFairnessCertificate,
  poolData?: PublicFairnessPoolResponse | null,
  opts?: { fetchFn?: typeof fetch; mirrors?: readonly string[]; targetRollIndex?: number },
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
  const activeWonRoll =
    (opts?.targetRollIndex
      ? fairness.rolls.find((r) => r.rollIndex === opts.targetRollIndex)
      : null) ??
    [...fairness.rolls].reverse().find((r) => r.outcome === 'WON') ??
    fairness.rolls[0];
  let poolStatus: BrowserVerificationReport['poolCheck']['status'] = 'NOT_LOADED';
  let computedPoolHash: string | null = null;
  const expectedPoolHash: string | null =
    activeWonRoll?.participantsHash ?? fairness.participantsHash ?? null;
  let ticketsContiguous = true;
  let checkedEntriesCount = 0;

  if (poolData) {
    // Сверяем только с хешем из самого броска: именно он вошёл в формулу HMAC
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

  // Владелец выпавшего билета ищется в проверенном пуле, а не берётся из записи броска
  const ownerCheck: BrowserVerificationReport['ownerCheck'] = {
    status: 'NOT_LOADED',
    rollIndex: activeWonRoll?.rollIndex ?? null,
    ownerUsername: null,
    ticketFrom: null,
    ticketTo: null,
  };
  if (poolStatus === 'PASSED' && poolData && activeWonRoll) {
    const t = activeWonRoll.winningTicket;
    const owner = poolData.entries.find((e) => t >= e.ticketFrom && t <= e.ticketTo) ?? null;
    const sameId =
      !!owner &&
      (owner.twitchUserId
        ? owner.twitchUserId === activeWonRoll.winnerTwitchUserId
        : owner.username.toLowerCase() === activeWonRoll.winnerUsername.toLowerCase());
    ownerCheck.status = sameId ? 'PASSED' : 'FAILED';
    ownerCheck.ownerUsername = owner?.username ?? null;
    ownerCheck.ticketFrom = owner?.ticketFrom ?? null;
    ownerCheck.ticketTo = owner?.ticketTo ?? null;
  }

  // Шаг 3: Проверка каждого броска (V2 drand + rejection sampling или legacy V1)
  const rollChecks: BrowserRollVerificationItem[] = [];
  for (const r of fairness.rolls) {
    const v2 = isV2Roll(r);
    const ticketInsideWinnerRange =
      r.winningTicket >= r.winnerTicketFrom && r.winningTicket <= r.winnerTicketTo;

    if (v2) {
      const drandCheck = r.drand
        ? await verifyDrandRoundInBrowser(r.drand, opts)
        : {
            status: 'FAILED' as const,
            blsValid: false,
            mirrorMatched: false,
            mirrorUrl: null,
            reason: 'данные раунда drand отсутствуют',
          };
      const commitCheck = await verifyCommitInBrowser(cert.giveawayId, {
        rollIndex: r.rollIndex,
        participantsHash: r.participantsHash,
        drandRound: r.drand?.round,
        commit: r.commit,
      });

      if (fairness.seedRevealed && fairness.serverSeed && r.drand) {
        const computed = await computeProvablyFairRollV2Browser({
          serverSeed: fairness.serverSeed,
          giveawayId: cert.giveawayId,
          participantsHash: r.participantsHash,
          rollIndex: r.rollIndex,
          drandRound: r.drand.round,
          drandRandomness: r.drand.randomness,
          totalTickets: Math.max(1, r.totalTickets),
        });
        const hmacMatches = computed.hmacHex.toLowerCase() === r.hmacHex.toLowerCase();
        const ticketMatches = computed.winningTicket === r.winningTicket;

        rollChecks.push({
          rollIndex: r.rollIndex,
          algorithm: FAIRNESS_ALGORITHM_V2,
          isV2: true,
          expectedHmac: r.hmacHex,
          computedHmac: computed.hmacHex,
          hmacMatches,
          sliceHex: computed.sliceHex,
          computedDecimal: computed.rollDecimal,
          expectedTicket: r.winningTicket,
          computedTicket: computed.winningTicket,
          ticketMatches,
          ticketInsideWinnerRange,
          drandCheck,
          commitCheck,
          randomOrgWarning: null,
          passed:
            drandCheck.status === 'PASSED' &&
            commitCheck.status !== 'FAILED' &&
            hmacMatches &&
            ticketMatches &&
            ticketInsideWinnerRange,
        });
      } else {
        rollChecks.push({
          rollIndex: r.rollIndex,
          algorithm: FAIRNESS_ALGORITHM_V2,
          isV2: true,
          expectedHmac: r.hmacHex,
          computedHmac: '',
          hmacMatches: false,
          sliceHex: r.sliceHex,
          computedDecimal: r.rollDecimal,
          expectedTicket: r.winningTicket,
          computedTicket: 0,
          ticketMatches: false,
          ticketInsideWinnerRange,
          drandCheck,
          commitCheck,
          randomOrgWarning: null,
          passed: false,
        });
      }
      continue;
    }

    // Legacy V1 (HMAC-SHA256-52BIT-V1, с RANDOM.ORG или без)
    if (fairness.seedRevealed && fairness.serverSeed) {
      const payload = `${cert.giveawayId}:${r.participantsHash}:${r.rollIndex}`;
      const computedHmac = await hmacSha256HexBrowser(fairness.serverSeed, payload);
      const sliceHex = computedHmac.slice(0, 13);
      const decimalNum = Number.parseInt(sliceHex, 16);
      const computedTicket = (decimalNum % Math.max(1, r.totalTickets)) + 1;

      const signed = signedTicketOf(r.randomOrg);
      const randomOrgWarning = checkLegacyRandomOrgBinding(r, cert.giveawayId, fairness.serverSeedHash);
      const hmacMatches = computedHmac.toLowerCase() === r.hmacHex.toLowerCase();
      const ticketMatches = signed
        ? signed.value === r.winningTicket && signed.min === 1 && signed.max === r.totalTickets
        : computedTicket === r.winningTicket;

      rollChecks.push({
        rollIndex: r.rollIndex,
        algorithm: r.algorithm || FAIRNESS_ALGORITHM_V1,
        isV2: false,
        expectedHmac: r.hmacHex,
        computedHmac,
        hmacMatches,
        sliceHex,
        computedDecimal: decimalNum.toString(10),
        expectedTicket: r.winningTicket,
        computedTicket: signed ? signed.value : computedTicket,
        ticketMatches,
        ticketInsideWinnerRange,
        drandCheck: null,
        commitCheck: null,
        randomOrgWarning,
        passed: signed
          ? ticketMatches && ticketInsideWinnerRange && !randomOrgWarning
          : hmacMatches && ticketMatches && ticketInsideWinnerRange,
      });
    }
  }

  // Шаг 4: незавершённые попытки — каким был бы билет, если бы бросок досчитали
  const failedAttempts: FailedAttemptVerification[] = [];
  for (const a of fairness.failedAttempts ?? []) {
    const commitCheck = await verifyCommitInBrowser(cert.giveawayId, {
      rollIndex: a.rollIndex,
      participantsHash: a.participantsHash,
      drandRound: a.drandRound,
      commit: a.commit,
    });
    let wouldBeTicket: number | null = null;
    if (fairness.seedRevealed && fairness.serverSeed && a.drandRound && a.totalTickets > 0) {
      const beacon = await fetchVerifiedDrandRound(a.drandRound, opts);
      if (beacon) {
        const computed = await computeProvablyFairRollV2Browser({
          serverSeed: fairness.serverSeed,
          giveawayId: cert.giveawayId,
          participantsHash: a.participantsHash,
          rollIndex: a.rollIndex,
          drandRound: a.drandRound,
          drandRandomness: beacon.randomness,
          totalTickets: a.totalTickets,
        });
        wouldBeTicket = computed.winningTicket;
      }
    }
    failedAttempts.push({
      rollIndex: a.rollIndex,
      drandRound: a.drandRound,
      reason: a.reason,
      commitCheck,
      wouldBeTicket,
      totalTickets: a.totalTickets,
    });
  }

  const anyRollFailed =
    fairness.seedRevealed && rollChecks.some((c) => !c.passed);
  const poolFailed = poolStatus === 'FAILED' || ownerCheck.status === 'FAILED';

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
    ownerCheck,
    rollChecks,
    failedAttempts,
  };
}

export function randomHexSeedBrowser(byteLength = 32): string {
  const arr = new Uint8Array(byteLength);
  window.crypto.getRandomValues(arr);
  return bufferToHex(arr.buffer);
}
