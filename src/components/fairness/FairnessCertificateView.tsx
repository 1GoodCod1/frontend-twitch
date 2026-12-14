import React, { useCallback, useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  fairnessApi,
  type FairnessRollPublicView,
  type PublicFairnessCertificate,
  type PublicFairnessPoolResponse,
} from '../../api/fairness.api';
import {
  isV2Roll,
  verifyCertificateInBrowser,
  type BrowserRollVerificationItem,
  type BrowserVerificationReport,
} from '../../utils/provablyFairVerifier';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { buildFairnessVerifyScript } from '../../utils/fairnessVerifyScript';
import { LuckBalancePanel } from './LuckBalancePanel';

export interface FairnessCertificateViewProps {
  giveawayId: string;
  rollIndex?: number | null;
  viewerTwitchId?: string | null;
  compactHeader?: boolean;
}

const PAGE_LIMIT = 100;

function entryModeTitle(mode: string, keywords: string[]): string {
  if (mode === 'channel_points') return 'Баллы канала';
  if (mode === 'any_message') return 'Любое сообщение в чате';
  if (keywords.length > 0) return `Ключевое слово: ${keywords.join(', ')}`;
  return 'Ключевое слово';
}

function drandRoundUrl(chainHash: string, round: number): string {
  return `https://api.drand.sh/${chainHash}/public/${round}`;
}

type CheckRow = {
  key: string;
  label: string;
  status: 'ok' | 'fail' | 'warn' | 'pending';
  reason: string;
};

function buildCheckRows(
  cert: PublicFairnessCertificate,
  won: FairnessRollPublicView | null,
  report: BrowserVerificationReport | null,
  wonCheck: BrowserRollVerificationItem | null,
): CheckRow[] {
  const { fairness } = cert;
  const rows: CheckRow[] = [];

  // 1. Seed commit
  if (!report) {
    rows.push({
      key: 'seed',
      label: 'Сид зафиксирован заранее',
      status: 'pending',
      reason: 'проверяем…',
    });
  } else if (report.seedCheck.status === 'PASSED') {
    rows.push({
      key: 'seed',
      label: 'Сид зафиксирован заранее',
      status: 'ok',
      reason: 'sha256(seed) совпал с commit',
    });
  } else if (report.seedCheck.status === 'LOCKED') {
    rows.push({
      key: 'seed',
      label: 'Сид зафиксирован заранее',
      status: 'pending',
      reason: 'сид раскроется после розыгрыша',
    });
  } else {
    rows.push({
      key: 'seed',
      label: 'Сид зафиксирован заранее',
      status: 'fail',
      reason: 'sha256(seed) не совпадает с commit',
    });
  }

  // 2. Pool hash
  if (!report) {
    rows.push({
      key: 'pool',
      label: 'Список участников',
      status: 'pending',
      reason: 'проверяем…',
    });
  } else if (report.poolCheck.status === 'PASSED') {
    rows.push({
      key: 'pool',
      label: 'Список участников',
      status: 'ok',
      reason: `хэш пула совпал (${report.poolCheck.checkedEntriesCount})`,
    });
  } else if (report.poolCheck.status === 'TRUNCATED') {
    rows.push({
      key: 'pool',
      label: 'Список участников',
      status: 'pending',
      reason: 'пул больше 15 000 записей',
    });
  } else if (report.poolCheck.status === 'NOT_LOADED' || report.poolCheck.status === 'EMPTY') {
    rows.push({
      key: 'pool',
      label: 'Список участников',
      status: 'pending',
      reason: 'пул не загружен',
    });
  } else {
    rows.push({
      key: 'pool',
      label: 'Список участников',
      status: 'fail',
      reason: 'хэш пула не совпадает',
    });
  }

  if (!won) {
    return rows;
  }

  // 3. Randomness source (V2 drand vs legacy V1)
  if (isV2Roll(won)) {
    const dc = wonCheck?.drandCheck;
    if (!report || !dc) {
      rows.push({
        key: 'drand',
        label: won.drand ? `drand раунд #${won.drand.round}` : 'Маяк drand',
        status: 'pending',
        reason: 'проверяем подпись BLS…',
      });
    } else {
      rows.push({
        key: 'drand',
        label: won.drand ? `drand раунд #${won.drand.round}` : 'Маяк drand',
        status: dc.status === 'PASSED' ? 'ok' : 'fail',
        reason: dc.reason,
      });
    }

    // Пул и номер раунда зафиксированы до выхода раунда (метка RFC 3161)
    const cc = wonCheck?.commitCheck;
    rows.push(
      !report || !cc
        ? { key: 'commit', label: 'Зафиксировано до раунда', status: 'pending', reason: 'проверяем…' }
        : cc.status === 'PASSED'
          ? {
              key: 'commit',
              label: 'Зафиксировано до раунда',
              status: 'ok',
              reason: cc.reason,
            }
          : {
              key: 'commit',
              label: 'Зафиксировано до раунда',
              status: cc.status === 'FAILED' ? 'fail' : 'warn',
              reason: cc.reason,
            },
    );

    // 4. Formula recomputation
    if (!report || !wonCheck) {
      rows.push({
        key: 'formula',
        label: 'Пересчёт формулы',
        status: 'pending',
        reason: 'проверяем…',
      });
    } else if (!fairness.seedRevealed) {
      rows.push({
        key: 'formula',
        label: 'Пересчёт формулы',
        status: 'pending',
        reason: 'ждёт раскрытия сида',
      });
    } else if (wonCheck.hmacMatches && wonCheck.ticketMatches) {
      rows.push({
        key: 'formula',
        label: 'Пересчёт формулы',
        status: 'ok',
        reason: `билет #${wonCheck.computedTicket} совпал`,
      });
    } else {
      rows.push({
        key: 'formula',
        label: 'Пересчёт формулы',
        status: 'fail',
        reason: `получился #${wonCheck.computedTicket}, записан #${wonCheck.expectedTicket}`,
      });
    }
  } else {
    // Legacy V1
    if (won.randomOrg) {
      if (wonCheck?.randomOrgWarning) {
        rows.push({
          key: 'legacy-source',
          label: `RANDOM.ORG #${won.randomOrg.serialNumber}`,
          status: 'fail',
          reason: wonCheck.randomOrgWarning,
        });
      } else {
        rows.push({
          key: 'legacy-source',
          label: `RANDOM.ORG #${won.randomOrg.serialNumber}`,
          status: 'ok',
          reason: 'старый формат, userData совпадает',
        });
      }
      rows.push({
        key: 'legacy-ticket',
        label: 'Сверка числа RANDOM.ORG',
        status: !wonCheck ? 'pending' : wonCheck.ticketMatches ? 'ok' : 'fail',
        reason: !wonCheck
          ? 'проверяем…'
          : wonCheck.ticketMatches
            ? `билет #${won.winningTicket} совпал`
            : `в подписи #${wonCheck.computedTicket}, а записан #${wonCheck.expectedTicket}`,
      });
    } else {
      rows.push({
        key: 'legacy-hmac',
        label: 'Локальный расчёт (старый формат)',
        status: !wonCheck ? 'pending' : wonCheck.hmacMatches && wonCheck.ticketMatches ? 'ok' : 'fail',
        reason: !wonCheck
          ? 'проверяем…'
          : wonCheck.hmacMatches && wonCheck.ticketMatches
            ? `билет #${won.winningTicket} совпал`
            : 'HMAC или билет не совпали',
      });
    }
  }

  // 5. Владелец билета — ищется в проверенном пуле, а не берётся из записи броска
  const oc = report?.ownerCheck;
  const range = (from: number | null, to: number | null) =>
    from == null || to == null ? '' : from === to ? ` (билет ${from})` : ` (билеты ${from}–${to})`;
  if (!report || !oc || oc.status === 'NOT_LOADED') {
    rows.push({ key: 'owner', label: 'Владелец билета', status: 'pending', reason: report ? 'пул не загружен' : 'проверяем…' });
  } else if (oc.status === 'PASSED') {
    rows.push({
      key: 'owner',
      label: 'Владелец билета',
      status: 'ok',
      reason: `@${oc.ownerUsername ?? won.winnerUsername}${range(oc.ticketFrom, oc.ticketTo)}`,
    });
  } else {
    rows.push({
      key: 'owner',
      label: 'Владелец билета',
      status: 'fail',
      reason: oc.ownerUsername
        ? `в пуле билет #${won.winningTicket} у @${oc.ownerUsername}`
        : `билета #${won.winningTicket} нет в пуле`,
    });
  }

  // 6. Сорванные попытки — открыто: каким был бы билет, если бы бросок досчитали
  const failed = report?.failedAttempts ?? [];
  if ((fairness.failedAttempts?.length ?? 0) > 0) {
    const parts = failed.map((a) =>
      a.wouldBeTicket != null
        ? `#${a.rollIndex}: был бы билет ${a.wouldBeTicket}`
        : `#${a.rollIndex}: ${a.reason ?? 'не завершён'}`,
    );
    rows.push({
      key: 'failed',
      label: `Сорванные броски: ${fairness.failedAttempts?.length ?? 0}`,
      status: 'warn',
      reason: parts.length > 0 ? parts.join(' · ') : 'проверяем…',
    });
  }

  return rows;
}

export const FairnessCertificateView: React.FC<FairnessCertificateViewProps> = ({
  giveawayId,
  rollIndex: requestedRollIndex = null,
  viewerTwitchId,
}) => {
  const { i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);

  const [cert, setCert] = useState<PublicFairnessCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const winnerPagePinned = useRef<string | null>(null);
  const [tableLoading, setTableLoading] = useState(false);

  const [poolData, setPoolData] = useState<PublicFairnessPoolResponse | null>(null);
  const [poolRollLoaded, setPoolRollLoaded] = useState<number | null>(null);
  const [report, setReport] = useState<BrowserVerificationReport | null>(null);
  /** Чей вес по балансу удачи разбираем (по умолчанию — победителя) */
  const [luckUser, setLuckUser] = useState<string | null>(null);
  const luckRef = useRef<HTMLDivElement | null>(null);
  /**
   * Номера билетов в выбранном броске. После перебросов список броска другой (без выбывших,
   * без зашедших позже), поэтому номера в списке берём из него, а не из общего порядка входа.
   */
  const [rollTickets, setRollTickets] = useState<{ rollIndex: number; byUser: Map<string, { from: number; to: number }> } | null>(null);
  const viewedRoll = cert
    ? ((requestedRollIndex ? cert.fairness.rolls.find((r) => r.rollIndex === requestedRollIndex) : null) ??
      [...cert.fairness.rolls].reverse().find((r) => r.outcome === 'WON') ??
      null)
    : null;
  const viewedRollIndex = viewedRoll?.rollIndex ?? null;
  const needRollNumbers = !!viewedRoll && !!cert && viewedRoll.participantsCount !== cert.totalParticipants;
  useEffect(() => {
    if (!needRollNumbers || viewedRollIndex == null) {
      setRollTickets(null);
      return;
    }
    const ctrl = new AbortController();
    fairnessApi
      .getPublicPool(giveawayId, viewedRollIndex, ctrl.signal)
      .then((pool) => {
        if (pool.truncated) return setRollTickets(null);
        setRollTickets({
          rollIndex: viewedRollIndex,
          byUser: new Map(pool.entries.map((e) => [e.twitchUserId, { from: e.ticketFrom, to: e.ticketTo }])),
        });
      })
      .catch(() => setRollTickets(null));
    return () => ctrl.abort();
  }, [giveawayId, viewedRollIndex, needRollNumbers]);

  useEffect(() => {
    const t = setTimeout(() => {
      setOffset(0);
      setDebouncedSearch(searchInput.trim());
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadCert = useCallback(
    async (isInitial: boolean, signal?: AbortSignal) => {
      if (isInitial) {
        setLoading(true);
        setError(null);
      } else {
        setTableLoading(true);
      }
      try {
        const data = await fairnessApi.getPublicCertificate(giveawayId, {
          viewerTwitchId: viewerTwitchId || undefined,
          search: debouncedSearch || undefined,
          limit: PAGE_LIMIT,
          offset,
          signal,
        });
        setCert(data);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Не удалось загрузить сертификат честности');
      } finally {
        setLoading(false);
        setTableLoading(false);
      }
    },
    [giveawayId, viewerTwitchId, debouncedSearch, offset],
  );

  useEffect(() => {
    const ctrl = new AbortController();
    void loadCert(cert === null, ctrl.signal);
    return () => ctrl.abort();
  }, [giveawayId, viewerTwitchId, debouncedSearch, offset]);

  useEffect(() => {
    winnerPagePinned.current = null;
    setOffset(0);
    setPoolData(null);
    setPoolRollLoaded(null);
    setReport(null);
  }, [giveawayId]);

  useEffect(() => {
    if (!cert || cert.giveawayId !== giveawayId || debouncedSearch) return;
    if (winnerPagePinned.current === giveawayId) return;
    const roll = [...cert.fairness.rolls].reverse().find((item) => item.outcome === 'WON');
    if (!roll) return;
    const start = roll.winnerTicketFrom > 0 ? roll.winnerTicketFrom : roll.winningTicket;
    const next = Math.floor(Math.max(0, start - 1) / PAGE_LIMIT) * PAGE_LIMIT;
    winnerPagePinned.current = giveawayId;
    if (next !== offset) setOffset(next);
  }, [cert, giveawayId, debouncedSearch, offset]);

  // Автоматическая крипто-проверка в браузере (включая drand BLS и пул для активного броска)
  useEffect(() => {
    if (!cert) return;
    let cancelled = false;
    const wonRoll =
      (requestedRollIndex
        ? cert.fairness.rolls.find((item) => item.rollIndex === requestedRollIndex)
        : null) ??
      [...cert.fairness.rolls].reverse().find((item) => item.outcome === 'WON') ??
      cert.fairness.rolls[0];
    const targetRollIndex = wonRoll?.rollIndex ?? 1;

    (async () => {
      try {
        let currentPool = poolRollLoaded === targetRollIndex ? poolData : null;
        if (!currentPool && cert.totalParticipants > 0 && cert.totalParticipants <= 15000) {
          currentPool = await fairnessApi.getPublicPool(giveawayId, targetRollIndex).catch(() => null);
          if (currentPool && !cancelled) {
            setPoolData(currentPool);
            setPoolRollLoaded(targetRollIndex);
          }
        }
        const rep = await verifyCertificateInBrowser(cert, currentPool, { targetRollIndex });
        if (!cancelled) setReport(rep);
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cert, poolData, poolRollLoaded, giveawayId, requestedRollIndex]);

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label}: скопировано`);
    } catch {
      toast.error('Не удалось скопировать');
    }
  };

  if (loading && !cert) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-kick" />
      </div>
    );
  }

  if (error || !cert) {
    return (
      <div className="rounded-xl bg-[var(--hud-bg-solid)] p-8 text-center">
        <h3 className="text-base font-bold text-mist">Сертификат не найден</h3>
        <p className="mt-1.5 text-xs text-haze">
          {error || 'Для этого розыгрыша ещё нет данных честности или срок хранения истёк.'}
        </p>
      </div>
    );
  }

  const { fairness } = cert;
  const won =
    (requestedRollIndex
      ? fairness.rolls.find((roll) => roll.rollIndex === requestedRollIndex)
      : null) ??
    [...fairness.rolls].reverse().find((roll) => roll.outcome === 'WON') ??
    null;
  // Кто чем закончил по всем броскам: победа или переброс (победа важнее, если человек выпадал дважды)
  const statusByUser = new Map<string, 'won' | 'rerolled'>();
  for (const r of fairness.rolls) {
    if (r.outcome === 'WON') statusByUser.set(r.winnerTwitchUserId, 'won');
    else if ((r.outcome === 'REROLLED' || r.outcome === 'BLOCKED') && !statusByUser.has(r.winnerTwitchUserId))
      statusByUser.set(r.winnerTwitchUserId, 'rerolled');
  }
  // Номера в броске пересчитаны, если его список не совпадает с общим (были выбывшие или дозаходили позже)
  const renumbered = Boolean(won && won.participantsCount !== cert.totalParticipants);
  const roll = rollTickets && won && rollTickets.rollIndex === won.rollIndex ? rollTickets.byUser : null;
  const precedingRolls = won
    ? fairness.rolls.filter(
        (roll) => roll.rollIndex < won.rollIndex && roll.outcome !== 'REJECTED_BY_RULES',
      )
    : [];
  const immediatePrevRoll =
    precedingRolls.length > 0 ? precedingRolls[precedingRolls.length - 1] : null;
  const replaced =
    immediatePrevRoll && immediatePrevRoll.outcome === 'REROLLED' ? immediatePrevRoll : null;
  const wonCheck = won ? report?.rollChecks.find((c) => c.rollIndex === won.rollIndex) ?? null : null;
  const isLegacy = Boolean(won && !isV2Roll(won));
  const place = entryModeTitle(cert.entryMode, cert.keywords);
  const checks = buildCheckRows(cert, won, report, wonCheck);
  const targetRollIndex = won?.rollIndex ?? 1;
  const activePool = poolRollLoaded === targetRollIndex ? poolData : null;
  const scriptPoolPending = cert.totalParticipants > 0 && cert.totalParticipants <= 15000 && !activePool;
  const scriptText = buildFairnessVerifyScript(cert, won, activePool);

  const downloadVerifyScript = () => {
    const url = URL.createObjectURL(new Blob([scriptText], { type: 'text/x-python;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `verify-${cert.giveawayId.slice(0, 8)}.py`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadCommitStamp = (token: string, rollIndex: number) => {
    const binary = atob(token);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/timestamp-reply' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `commit-${cert.giveawayId.slice(0, 8)}-${rollIndex}.tsr`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadTsr = () => {
    if (!cert.timestampToken) return;
    const binary = atob(cert.timestampToken);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/timestamp-reply' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = '1mpstudio-fairness.tsr';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 font-sans">
      {won && (
        <section className="rounded-xl bg-[var(--hud-bg-solid)] px-5 py-6 sm:px-7">
          <p className="text-sm font-medium text-haze">{cert.channel.displayName || cert.channel.login}</p>
          <h2 className="mt-1.5 truncate text-3xl font-bold tracking-tight text-mist sm:text-4xl">
            {won.winnerUsername}
          </h2>
          <p className="font-num mt-2.5 text-2xl font-bold text-peach">
            #{won.winningTicket}
            <span className="font-normal text-haze"> / {won.totalTickets}</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {won.outcome === 'WON' && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-mint-soft px-2.5 py-1 text-xs font-semibold text-mint">
                <svg className="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M5 3h14v2h2a1 1 0 011 1v3a5 5 0 01-4.1 4.92A6 6 0 0113 17.92V20h4v2H7v-2h4v-2.08a6 6 0 01-4.9-4A5 5 0 012 9V6a1 1 0 011-1h2V3zm-1 4v2a3 3 0 002.1 2.86A6 6 0 016 11V7H4zm16 0h-2v4a6 6 0 01-.1.86A3 3 0 0020 9V7z" />
                </svg>
                Победа
              </span>
            )}
            <span className="rounded-lg bg-lilac/15 px-2.5 py-1 text-xs font-medium text-lilac">
              @{cert.channel.displayName || cert.channel.login}
            </span>
            <span className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-xs text-mist">{place}</span>
            <span className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-xs text-haze">
              {won.participantsCount.toLocaleString('ru-RU')} в пуле
            </span>
            {isV2Roll(won) && won.drand ? (
              <a
                href={drandRoundUrl(won.drand.chainHash, won.drand.round)}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-mint-soft px-2.5 py-1 text-xs font-medium text-mint transition-opacity hover:opacity-85"
              >
                drand раунд #{won.drand.round}
              </a>
            ) : (
              <span className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-xs text-haze">
                старый формат
              </span>
            )}
            {won.outcome === 'REROLLED' ? (
              <span className="rounded-lg bg-kick-soft px-2.5 py-1 text-xs font-medium text-peach">
                Реролл
              </span>
            ) : (
              replaced && (
                <span className="rounded-lg bg-kick-soft px-2.5 py-1 text-xs font-medium text-peach">
                  вместо {replaced.winnerUsername}
                </span>
              )
            )}
          </div>
        </section>
      )}

      <section className="grid gap-2 sm:grid-cols-2">
        {checks.map((item) => (
          <div
            key={item.key}
            className="flex items-start gap-3 rounded-xl bg-[var(--hud-bg-solid)] px-4 py-3.5"
          >
            <span
              className={`mt-0.5 text-sm font-bold leading-none ${
                item.status === 'ok'
                  ? 'text-mint'
                  : item.status === 'fail'
                    ? 'text-rose'
                    : item.status === 'warn'
                      ? 'text-amber-400'
                      : 'text-shade'
              }`}
              aria-hidden
            >
              {item.status === 'pending' ? '○' : '●'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-mist">{item.label}</div>
              <div
                className={`mt-0.5 text-xs ${
                  item.status === 'fail' ? 'text-rose' : item.status === 'warn' ? 'text-amber-300' : 'text-haze'
                }`}
              >
                {item.reason}
              </div>
            </div>
          </div>
        ))}
      </section>

      <div className="flex flex-col gap-2">
        <details className="group rounded-xl bg-[var(--hud-bg-solid)]">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm font-medium text-mist">
            <span className="text-haze transition-transform group-open:rotate-90">›</span>
            Технические данные
          </summary>
          <div className="space-y-3 px-5 pb-5 text-xs text-haze">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Алгоритм</span>
              <span className="font-mono text-mist">
                {won?.algorithm || fairness.algorithm}
                {isLegacy ? ' (старый формат)' : ''}
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span>Commit (sha256 сида)</span>
                <button
                  type="button"
                  onClick={() => void copyText(fairness.serverSeedHash, 'Commit')}
                  className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist transition-opacity hover:opacity-85"
                >
                  Копировать
                </button>
              </div>
              <p className="break-all rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[11px] text-mist">
                {fairness.serverSeedHash}
              </p>
            </div>

            {fairness.serverSeed && (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span>Серверный сид</span>
                  <button
                    type="button"
                    onClick={() => void copyText(fairness.serverSeed!, 'Сид')}
                    className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist transition-opacity hover:opacity-85"
                  >
                    Копировать
                  </button>
                </div>
                <p className="break-all rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[11px] text-mist">
                  {fairness.serverSeed}
                </p>
              </div>
            )}

            <div className="space-y-1">
              <span>Хэш участников</span>
              <p className="break-all rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[11px] text-mist">
                {won?.participantsHash || fairness.participantsHash || '—'}
              </p>
            </div>

            {won?.drand && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span>drand раунд #{won.drand.round}</span>
                  <a
                    href={drandRoundUrl(won.drand.chainHash, won.drand.round)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all font-mono text-[11px] text-peach hover:underline"
                  >
                    {drandRoundUrl(won.drand.chainHash, won.drand.round)}
                  </a>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>Randomness</span>
                    <button
                      type="button"
                      onClick={() => void copyText(won.drand!.randomness, 'Randomness')}
                      className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist transition-opacity hover:opacity-85"
                    >
                      Копировать
                    </button>
                  </div>
                  <p className="break-all rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[11px] text-mist">
                    {won.drand.randomness}
                  </p>
                </div>

                <details className="rounded-lg bg-[var(--hud-bg-3)]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs text-mist">
                    <span>Подпись BLS</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        void copyText(won.drand!.signature, 'Подпись BLS');
                      }}
                      className="rounded-md bg-[var(--hud-bg-solid)] px-2.5 py-1 text-[11px] text-mist transition-opacity hover:opacity-85"
                    >
                      Копировать
                    </button>
                  </summary>
                  <p className="break-all px-3 pb-3 font-mono text-[11px] text-haze">
                    {won.drand.signature}
                  </p>
                </details>

                {won.commit && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        Фиксация до раунда
                        {won.commit.stampedAt && won.commit.tsa
                          ? ` · ${won.commit.tsa}, ${new Date(won.commit.stampedAt).toLocaleTimeString('ru-RU')}`
                          : ''}
                      </span>
                      {won.commit.stampToken && (
                        <button
                          type="button"
                          onClick={() => downloadCommitStamp(won.commit!.stampToken!, won.rollIndex)}
                          className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist transition-opacity hover:opacity-85"
                        >
                          Метка .tsr
                        </button>
                      )}
                    </div>
                    <p className="break-all rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[11px] text-mist">
                      {won.commit.payload}
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <span>Формула</span>
                  <div className="rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[11px] leading-relaxed text-mist">
                    <div>payload = giveawayId:participantsHash:rollIndex:round:randomness</div>
                    <div>hmac = HMAC-SHA256(seed, payload)</div>
                    <div>limit = floor(2^52 / totalTickets) * totalTickets</div>
                    <div>ticket = (x % totalTickets) + 1, первый 52-битный кусок x &lt; limit</div>
                  </div>
                </div>
              </>
            )}

            {isLegacy && won?.randomOrg && (
              <>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span>RANDOM.ORG (старый формат)</span>
                  <span className="font-mono text-mist">#{won.randomOrg.serialNumber}</span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>Данные (JSON)</span>
                    <button
                      type="button"
                      onClick={() => void copyText(JSON.stringify(won.randomOrg!.random), 'Данные')}
                      className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist"
                    >
                      Копировать
                    </button>
                  </div>
                  <p className="break-all rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 font-mono text-[11px] text-mist">
                    {JSON.stringify(won.randomOrg.random)}
                  </p>
                </div>
                <details className="rounded-lg bg-[var(--hud-bg-3)]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs text-mist">
                    <span>Подпись RANDOM.ORG</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        void copyText(won.randomOrg!.signature, 'Подпись');
                      }}
                      className="rounded-md bg-[var(--hud-bg-solid)] px-2.5 py-1 text-[11px] text-mist"
                    >
                      Копировать
                    </button>
                  </summary>
                  <p className="break-all px-3 pb-3 font-mono text-[11px] text-haze">
                    {won.randomOrg.signature}
                  </p>
                </details>
              </>
            )}
          </div>
        </details>

        {fairness.luckBalance && (
          <div ref={luckRef}>
            <LuckBalancePanel
              giveawayId={cert.giveawayId}
              config={fairness.luckBalance}
              selected={luckUser ?? won?.winnerTwitchUserId ?? cert.viewerEntry?.twitchUserId ?? null}
              selectedName={
                cert.entriesPreview.items.find((r) => r.twitchUserId === luckUser)?.username ??
                (luckUser ? null : won?.winnerUsername)
              }
            />
          </div>
        )}

        <details className="group rounded-xl bg-[var(--hud-bg-solid)]">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm font-medium text-mist">
            <span className="text-haze transition-transform group-open:rotate-90">›</span>
            Все участники ({cert.entriesPreview.total.toLocaleString('ru-RU')})
          </summary>
          <div className="px-5 pb-5">
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Поиск ника"
              className="mb-3 w-full rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 text-xs text-mist outline-none placeholder:text-shade"
            />
            {tableLoading ? (
              <p className="py-6 text-center text-xs text-haze">Загрузка…</p>
            ) : cert.entriesPreview.items.length === 0 ? (
              <p className="py-6 text-center text-xs text-haze">Никого не нашли</p>
            ) : (
              <>
              {won && renumbered && (
                <p className="mb-2.5 rounded-lg bg-[var(--hud-bg-3)] px-3 py-2 text-[11px] leading-relaxed text-haze">
                  {roll
                    ? <>Номера билетов — как в броске №{won.rollIndex}: выбывшие до него и зашедшие позже в нём не участвовали.</>
                    : <>В броске №{won.rollIndex} билеты считались заново, без уже выбывших: у @{won.winnerUsername} там билет №{won.winningTicket}.</>}
                </p>
              )}
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {cert.entriesPreview.items.map((row) => {
                  // Только по нику: номер билета в броске считается по списку того броска (без выбывших),
                  // и он не совпадает с номером в общем списке
                  const rowStatus = statusByUser.get(row.twitchUserId);
                  const isWinner = rowStatus === 'won';
                  const isRerolled = rowStatus === 'rerolled';
                  // Номер в выбранном броске; null — в нём не участвовал (выбыл раньше или зашёл позже)
                  const inRoll = roll
                    ? (roll.get(row.twitchUserId) ?? null)
                    : { from: row.ticketFrom, to: row.ticketTo };
                  const lateJoiner = inRoll === null && !isRerolled && !isWinner;
                  return (
                    <li
                      key={`${row.twitchUserId}-${row.ticketFrom}`}
                      onClick={
                        row.luck
                          ? () => {
                              setLuckUser(row.twitchUserId);
                              luckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }
                          : undefined
                      }
                      className={`min-w-0 rounded-lg px-2.5 py-2 ${isWinner ? 'bg-kick-soft' : 'bg-[var(--hud-bg-3)]'} ${isRerolled ? 'opacity-60' : ''} ${
                        row.luck ? 'cursor-pointer transition-opacity hover:opacity-80' : ''
                      } ${luckUser === row.twitchUserId ? 'ring-1 ring-[var(--color-kick)]' : ''}`}
                    >
                      <div className="flex items-baseline gap-1.5">
                        <span className={`font-num shrink-0 text-[11px] ${inRoll === null ? 'text-shade' : 'text-peach'}`}>
                          {inRoll === null ? '—' : inRoll.from === inRoll.to ? `#${inRoll.from}` : `#${inRoll.from}–${inRoll.to}`}
                        </span>
                        <span
                          className={`truncate text-xs ${isWinner ? 'font-semibold text-peach' : isRerolled ? 'text-haze line-through decoration-shade/60' : 'text-mist'}`}
                        >
                          @{row.username}
                        </span>
                      </div>
                      <p className="font-num mt-0.5 text-[11px] text-haze">
                        {format(new Date(row.entryTimestamp), 'HH:mm:ss.SSS', { locale: dfLocale })}
                        {isWinner ? ' · победитель' : isRerolled ? ' · переброшен' : lateJoiner ? ' · зашёл после броска' : ''}
                      </p>
                      {row.luck && (
                        <p className="font-num mt-0.5 text-[11px] text-shade">
                          {row.entryWeight} бил. ·{' '}
                          <span
                            className={
                              row.luck.factorPermille < 1000
                                ? 'text-peach'
                                : row.luck.factorPermille > 1000
                                  ? 'text-mint'
                                  : ''
                            }
                          >
                            ×{(row.luck.factorPermille / 1000).toFixed(2)}
                          </span>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
              </>
            )}
            {cert.entriesPreview.total > PAGE_LIMIT && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-num text-[11px] text-haze">
                  {offset + 1}–{Math.min(offset + cert.entriesPreview.items.length, cert.entriesPreview.total)} из{' '}
                  {cert.entriesPreview.total.toLocaleString('ru-RU')}
                </p>
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    disabled={offset <= 0}
                    onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                    className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist disabled:opacity-40"
                  >
                    Назад
                  </button>
                  {Array.from({ length: Math.ceil(cert.entriesPreview.total / PAGE_LIMIT) }, (_, i) => i + 1)
                    .filter((n) => {
                      const current = Math.floor(offset / PAGE_LIMIT) + 1;
                      const last = Math.ceil(cert.entriesPreview.total / PAGE_LIMIT);
                      return n === 1 || n === last || Math.abs(n - current) <= 1;
                    })
                    .map((n, index, list) => {
                      const prev = list[index - 1];
                      const current = Math.floor(offset / PAGE_LIMIT) + 1;
                      return (
                        <span key={n} className="flex items-center gap-1">
                          {prev != null && n - prev > 1 && <span className="px-0.5 text-[11px] text-shade">…</span>}
                          <button
                            type="button"
                            onClick={() => setOffset((n - 1) * PAGE_LIMIT)}
                            className={
                              n === current
                                ? 'rounded-lg bg-kick px-2.5 py-1 text-[11px] font-semibold text-[#141414]'
                                : 'rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist'
                            }
                          >
                            {n}
                          </button>
                        </span>
                      );
                    })}
                  <button
                    type="button"
                    disabled={offset + PAGE_LIMIT >= cert.entriesPreview.total}
                    onClick={() => setOffset(offset + PAGE_LIMIT)}
                    className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-[11px] text-mist disabled:opacity-40"
                  >
                    Дальше
                  </button>
                </div>
              </div>
            )}
          </div>
        </details>

        <details className="group rounded-xl bg-[var(--hud-bg-solid)]">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm font-medium text-mist">
            <span className="text-haze transition-transform group-open:rotate-90">›</span>
            Проверить самому (Python)
          </summary>
          <div className="px-5 pb-5">
            {scriptPoolPending ? (
              <p className="py-4 text-xs text-haze">Загружаем полный пул участников для скрипта…</p>
            ) : (
              <>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyText(scriptText, 'Python-скрипт')}
                      className="rounded-lg bg-[var(--hud-bg-3)] px-3 py-1.5 text-xs font-medium text-mist transition-opacity hover:opacity-85"
                    >
                      Скопировать код
                    </button>
                    <button
                      type="button"
                      onClick={downloadVerifyScript}
                      className="rounded-lg bg-[var(--hud-bg-3)] px-3 py-1.5 text-xs font-medium text-haze transition-colors hover:text-mist"
                    >
                      Скачать .py
                    </button>
                  </div>
                  <span className="text-[11px] text-haze">
                    Python 3 · без библиотек · пул броска #{targetRollIndex}
                    {activePool && !activePool.truncated ? ` (${activePool.entries.length})` : ''}
                  </span>
                </div>
                <pre className="max-h-72 overflow-auto whitespace-pre rounded-lg bg-[var(--hud-bg-3)] p-3 font-mono text-[11px] leading-relaxed text-haze">
                  {scriptText}
                </pre>
              </>
            )}
          </div>
        </details>

        {cert.timestampedAt && cert.timestampToken && (
          <details className="group rounded-xl bg-[var(--hud-bg-solid)]">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-4 text-sm font-medium text-mist">
              <span className="text-haze transition-transform group-open:rotate-90">›</span>
              Метка времени итога
            </summary>
            <div className="flex items-center justify-between gap-3 px-5 pb-5 text-xs text-haze">
              <span>{format(new Date(cert.timestampedAt), 'd MMM yyyy, HH:mm:ss', { locale: dfLocale })}</span>
              <button
                type="button"
                onClick={downloadTsr}
                className="rounded-lg bg-[var(--hud-bg-3)] px-3 py-1.5 text-xs text-mist transition-opacity hover:opacity-85"
              >
                Скачать .tsr
              </button>
            </div>
          </details>
        )}
      </div>
    </div>
  );
};
