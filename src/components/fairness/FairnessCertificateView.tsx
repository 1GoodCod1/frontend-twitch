import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  fairnessApi,
  type FairnessRollOutcome,
  type PublicFairnessCertificate,
  type PublicFairnessPoolResponse,
} from '../../api/fairness.api';
import {
  verifyCertificateInBrowser,
  type BrowserVerificationReport,
} from '../../utils/provablyFairVerifier';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { UserAvatar } from '../common/UserAvatar';
import { glassNested, glassPanel } from '../streamer-dashboard/dashboardUi';
import { TicketPoolBar, type TicketMarker } from './TicketPoolBar';

export interface FairnessCertificateViewProps {
  giveawayId: string;
  viewerTwitchId?: string | null;
  compactHeader?: boolean;
}

const PAGE_LIMIT = 50;

function rollOutcomeBadge(outcome: FairnessRollOutcome, reason: string | null) {
  switch (outcome) {
    case 'WON':
      return {
        label: 'Победитель',
        cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400',
      };
    case 'REROLLED':
      return {
        label: reason === 'NO_RESPONSE' ? 'Реролл · не ответил' : 'Реролл',
        cls: 'border-amber-500/30 bg-amber-500/10 text-amber-400',
      };
    case 'REJECTED_BY_RULES':
      return {
        label: reason ? `Отклонён (${reason})` : 'Не прошёл правила',
        cls: 'border-orange-500/30 bg-orange-500/10 text-orange-400',
      };
    case 'BLOCKED':
      return {
        label: 'Заблокирован',
        cls: 'border-rose/30 bg-rose/10 text-rose',
      };
  }
}

function entryModeTitle(mode: string, keywords: string[]): string {
  if (mode === 'channel_points') return 'Баллы канала';
  if (mode === 'any_message') return 'Любое сообщение в чате';
  if (keywords.length > 0) return `Ключевое слово: ${keywords.join(', ')}`;
  return 'Ключевое слово';
}

export const FairnessCertificateView: React.FC<FairnessCertificateViewProps> = ({
  giveawayId,
  viewerTwitchId,
  compactHeader = false,
}) => {
  const { i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);

  const [cert, setCert] = useState<PublicFairnessCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [tableLoading, setTableLoading] = useState(false);

  const [poolData, setPoolData] = useState<PublicFairnessPoolResponse | null>(null);
  const [loadingPool, setLoadingPool] = useState(false);
  const [report, setReport] = useState<BrowserVerificationReport | null>(null);
  const [scanning, setScanning] = useState(false);
  const [expandedRolls, setExpandedRolls] = useState<Record<number, boolean>>({});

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
        if (isInitial && data.fairness.rolls.length > 0) {
          const firstIdx = data.fairness.rolls[data.fairness.rolls.length - 1].rollIndex;
          setExpandedRolls({ [firstIdx]: true });
        }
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

  // Автоматическая крипто-проверка в браузере при получении данных
  useEffect(() => {
    if (!cert) return;
    let cancelled = false;
    (async () => {
      try {
        let currentPool = poolData;
        if (!currentPool && cert.totalParticipants > 0 && cert.totalParticipants <= 2000) {
          currentPool = await fairnessApi.getPublicPool(giveawayId, 1).catch(() => null);
          if (currentPool && !cancelled) setPoolData(currentPool);
        }
        const rep = await verifyCertificateInBrowser(cert, currentPool);
        if (!cancelled) setReport(rep);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cert, poolData, giveawayId]);

  const handleRunFullVerify = async () => {
    if (!cert) return;
    setScanning(true);
    setLoadingPool(true);
    try {
      let currentPool = poolData;
      if (!currentPool && cert.totalParticipants > 0) {
        currentPool = await fairnessApi.getPublicPool(giveawayId, 1).catch(() => null);
        if (currentPool) setPoolData(currentPool);
      }
      const [rep] = await Promise.all([
        verifyCertificateInBrowser(cert, currentPool),
        new Promise((r) => setTimeout(r, 420)),
      ]);
      setReport(rep);
      if (rep.overallStatus === 'VERIFIED') {
        toast.success('Криптографическая проверка пройдена в вашем браузере!');
      } else if (rep.overallStatus === 'COMMITTED_LOCKED') {
        toast('Хэш сида зафиксирован. Полная проверка откроется сразу после ролла.', {
          icon: '🔒',
        });
      } else {
        toast.error('Обнаружено несовпадение контрольной суммы!');
      }
    } finally {
      setScanning(false);
      setLoadingPool(false);
    }
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label}: скопировано`);
    } catch {
      toast.error('Не удалось скопировать');
    }
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/fairness/${encodeURIComponent(giveawayId)}`
      : `/fairness/${giveawayId}`;

  const ticketMarkers: TicketMarker[] = useMemo(() => {
    if (!cert) return [];
    return cert.fairness.rolls.map((r) => ({
      ticket: r.winningTicket,
      username: r.winnerUsername,
      kind: r.outcome === 'WON' ? 'won' : 'rerolled',
    }));
  }, [cert]);

  const wonSet = useMemo(() => {
    const s = new Set<string>();
    cert?.winners.forEach((w) => {
      if (w.status === 'WON') s.add(w.twitchUserId || w.username.toLowerCase());
    });
    return s;
  }, [cert]);

  if (loading && !cert) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-kick" />
        <p className="mt-4 font-num text-xs uppercase tracking-wider text-shade">
          Загрузка сертификата…
        </p>
      </div>
    );
  }

  if (error || !cert) {
    return (
      <div className={`${glassPanel} border-rose/30 bg-rose/5 p-8 text-center`}>
        <h3 className="text-base font-bold text-mist">Сертификат не найден</h3>
        <p className="mt-1.5 text-xs text-haze">
          {error || 'Для этого розыгрыша ещё нет данных Provably Fair или срок хранения истёк.'}
        </p>
      </div>
    );
  }

  const { fairness } = cert;
  const myChance =
    cert.viewerEntry && cert.totalTickets > 0
      ? Math.round((cert.viewerEntry.entryWeight / cert.totalTickets) * 10000) / 100
      : null;

  return (
    <div className="space-y-4">
      {/* 1. Шапка розыгрыша */}
      <div className={`${glassPanel} p-4 sm:p-5`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
            <UserAvatar
              url={cert.channel.avatar}
              username={cert.channel.displayName || cert.channel.login}
              size="md"
              className="!h-12 !w-12 shrink-0 rounded-xl ring-1 ring-line"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${
                    cert.status === 'ACTIVE'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                      : cert.status === 'CANCELLED'
                        ? 'border-rose/30 bg-rose/10 text-rose'
                        : 'border-line bg-veil/60 text-shade'
                  }`}
                >
                  {cert.status === 'ACTIVE' && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                  {cert.status === 'ACTIVE'
                    ? 'Идёт сейчас'
                    : cert.status === 'CANCELLED'
                      ? 'Отменён'
                      : 'Завершён'}
                </span>

                <span className="rounded-md border border-peach/30 bg-kick-soft px-2.5 py-0.5 text-[11px] font-semibold text-peach">
                  {cert.source === 'PUBLIC_DRAW' ? 'Быстрый отбор' : 'Розыгрыш стримера'}
                </span>

                <span className="font-num text-xs text-shade">
                  {format(new Date(cert.startedAt), 'd MMM yyyy, HH:mm', { locale: dfLocale })}
                </span>
              </div>

              <h2
                className={`mt-1.5 truncate font-bold text-mist tracking-tight ${
                  compactHeader ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                }`}
              >
                {cert.title}
              </h2>

              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-haze">
                <a
                  href={`https://twitch.tv/${cert.channel.login}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-peach transition-colors hover:text-lilac"
                >
                  @{cert.channel.login}
                </a>
                <span className="text-shade/40">·</span>
                <span>{entryModeTitle(cert.entryMode, cert.keywords)}</span>
                <span className="text-shade/40">·</span>
                <span className="font-num">
                  Участников: <strong className="text-mist font-semibold">{cert.totalParticipants.toLocaleString('ru-RU')}</strong>
                  {' · '}Билетов: <strong className="text-mist font-semibold">{cert.totalTickets.toLocaleString('ru-RU')}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => void copyText(shareUrl, 'Ссылка на проверку')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-veil/60 px-3 py-1.5 text-xs font-medium text-mist transition-colors hover:border-kick/50 hover:bg-kick-soft"
            >
              <svg className="h-3.5 w-3.5 text-peach" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              <span>Поделиться</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Статус верификации */}
      <div className={`${glassPanel} p-4 sm:p-5`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg border ${
                report?.overallStatus === 'VERIFIED'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                  : report?.overallStatus === 'MISMATCH'
                    ? 'border-rose/30 bg-rose/10 text-rose'
                    : 'border-peach/30 bg-kick-soft text-peach'
              }`}
            >
              {report?.overallStatus === 'VERIFIED' ? (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              ) : report?.overallStatus === 'MISMATCH' ? (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold text-mist sm:text-base">
                  {report?.overallStatus === 'VERIFIED'
                    ? 'Криптографическая проверка пройдена'
                    : report?.overallStatus === 'MISMATCH'
                      ? 'Внимание: контрольная сумма не совпала'
                      : 'Исход зафиксирован до старта'}
                </h3>
                {report && (
                  <span className="rounded-md border border-line bg-dusk/80 px-2 py-0.5 font-num text-[10px] text-shade">
                    Web Crypto · {report.durationMs} мс
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-haze leading-relaxed">
                {report?.overallStatus === 'VERIFIED'
                  ? 'SHA-256 сида сервера, канонический хэш участников и HMAC бросков проверены в вашем браузере. Подмена результата исключена.'
                  : report?.overallStatus === 'MISMATCH'
                    ? 'Контрольная сумма броска или сида не совпала с зафиксированными данными.'
                    : 'Секретный сид зафиксирован до выбора победителя. Полная проверка откроется сразу после ролла.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRunFullVerify()}
            disabled={scanning || loadingPool}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-kick hover:bg-kick-hover px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
          >
            <svg
              className={`h-3.5 w-3.5 ${scanning || loadingPool ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{scanning || loadingPool ? 'Проверка…' : 'Перепроверить в браузере'}</span>
          </button>
        </div>
      </div>

      {/* 3. Персональный билет зрителя + шкала (если есть зритель или билетов больше 1) */}
      {(cert.viewerEntry || cert.totalTickets > 1) && (
        <div className={`${glassPanel} p-4 sm:p-5 space-y-3.5`}>
          {cert.viewerEntry && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-peach/30 bg-kick-soft px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-kick-soft font-num text-xs font-bold text-peach ring-1 ring-peach/30">
                  #
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-mist">
                      Ваше участие (@{cert.viewerEntry.username})
                    </span>
                    <span className="rounded bg-kick px-2 py-0.5 font-num text-xs font-bold text-white">
                      {cert.viewerEntry.ticketFrom === cert.viewerEntry.ticketTo
                        ? `Билет #${cert.viewerEntry.ticketFrom}`
                        : `Билеты #${cert.viewerEntry.ticketFrom}–#${cert.viewerEntry.ticketTo} (×${cert.viewerEntry.entryWeight})`}
                    </span>
                  </div>
                  <p className="mt-0.5 font-num text-[11px] text-haze">
                    Вход: {format(new Date(cert.viewerEntry.entryTimestamp), 'HH:mm:ss', { locale: dfLocale })}
                    {myChance !== null ? ` · Шанс на победу: ${myChance}%` : ''}
                  </p>
                </div>
              </div>

              <span
                className={`rounded-full border px-2.5 py-0.5 font-num text-xs font-semibold ${
                  wonSet.has(cert.viewerEntry.twitchUserId)
                    ? 'border-emerald-500/30 bg-emerald-500/20 text-emerald-300'
                    : !cert.viewerEntry.isEligible
                      ? 'border-rose/30 bg-rose/15 text-rose'
                      : 'border-line bg-veil/60 text-haze'
                }`}
              >
                {wonSet.has(cert.viewerEntry.twitchUserId)
                  ? '🏆 Выигрышный билет!'
                  : !cert.viewerEntry.isEligible
                    ? `Не прошёл правила${cert.viewerEntry.rejectionReason ? `: ${cert.viewerEntry.rejectionReason}` : ''}`
                    : 'В пуле ✓'}
              </span>
            </div>
          )}

          {cert.totalTickets > 1 && (
            <TicketPoolBar
              totalTickets={cert.totalTickets}
              myTicketFrom={cert.viewerEntry?.ticketFrom}
              myTicketTo={cert.viewerEntry?.ticketTo}
              markers={ticketMarkers}
              scanning={scanning}
            />
          )}
        </div>
      )}

      {/* 4. Победители и журнал бросков */}
      <div className={`${glassPanel} p-4 sm:p-5`}>
        <div className="mb-3.5">
          <h3 className="text-sm font-bold text-mist sm:text-base">
            Победители и журнал бросков ({fairness.rolls.length || cert.winners.length})
          </h3>
          <p className="mt-0.5 text-xs text-shade">
            Каждый бросок зафиксирован математическим алгоритмом HMAC-SHA256
          </p>
        </div>

        {fairness.rolls.length === 0 ? (
          cert.winners.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {cert.winners.map((w, idx) => (
                  <div
                    key={`${w.twitchUserId}-${idx}`}
                    className={`flex items-center justify-between ${glassNested} px-4 py-3 text-xs`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400">🏆</span>
                      <Link to={`/user/${w.username}`} className="font-semibold text-mist hover:text-peach transition-colors">
                        @{w.username}
                      </Link>
                    </div>
                    <span className="font-num text-[11px] text-shade">
                      {format(new Date(w.wonAt), 'd MMM yyyy, HH:mm', { locale: dfLocale })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className={`rounded-lg border border-line-soft bg-veil/40 py-8 text-center text-xs text-shade`}>
              Розыгрыш победителя ещё не проводился. Журнал бросков появится сразу после ролла.
            </div>
          )
        ) : (
          <div className="space-y-2.5">
            {fairness.rolls.map((r) => {
              const badge = rollOutcomeBadge(r.outcome, r.rejectionReason);
              const rollVerify = report?.rollChecks.find((c) => c.rollIndex === r.rollIndex);
              const isOpen = !!expandedRolls[r.rollIndex];

              return (
                <div
                  key={r.rollIndex}
                  className={`${glassNested} overflow-hidden`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      setExpandedRolls((prev) => ({ ...prev, [r.rollIndex]: !prev[r.rollIndex] }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setExpandedRolls((prev) => ({
                          ...prev,
                          [r.rollIndex]: !prev[r.rollIndex],
                        }));
                      }
                    }}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-veil/40 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="rounded-md border border-line bg-dusk/70 px-2 py-0.5 font-num text-xs font-semibold text-mist">
                        #{r.rollIndex}
                      </span>

                      <span className={`rounded-md border px-2 py-0.5 font-num text-[11px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>

                      <span className="font-num text-xs text-haze">
                        Билет <strong className="text-emerald-400 font-semibold">#{r.winningTicket}</strong> из{' '}
                        {r.totalTickets.toLocaleString('ru-RU')}
                      </span>

                      <span className="text-shade/40">→</span>

                      <Link
                        to={`/user/${r.winnerUsername}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-xs text-mist hover:text-peach transition-colors"
                      >
                        @{r.winnerUsername}
                      </Link>
                    </div>

                    <div className="flex items-center gap-3">
                      {rollVerify && (
                        <span
                          className={`font-num text-[11px] font-semibold ${
                            rollVerify.passed ? 'text-emerald-400' : 'text-rose'
                          }`}
                        >
                          {rollVerify.passed ? '✓ Проверено' : '✕ Ошибка'}
                        </span>
                      )}
                      <span className="font-num text-[11px] text-shade">
                        {format(new Date(r.drawnAt), 'HH:mm:ss', { locale: dfLocale })}
                      </span>
                      <span className="text-xs text-peach">
                        {isOpen ? 'Скрыть расчёт ▲' : 'Формула расчёта ▼'}
                      </span>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="space-y-2 border-t border-line-soft bg-dusk/90 px-4 py-3 font-mono text-xs">
                      <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between">
                        <span className="font-sans text-[11px] text-shade">Входная строка:</span>
                        <span className="break-all text-[11px] text-mist">{r.payload}</span>
                      </div>

                      <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between">
                        <span className="font-sans text-[11px] text-shade">
                          HMAC-SHA256 (52 бита):
                        </span>
                        <span className="break-all text-[11px] text-shade">
                          <span className="font-semibold text-emerald-400">{r.sliceHex}</span>
                          <span>{r.hmacHex.slice(13)}</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2 text-[11px]">
                        <span className="text-haze">
                          0x{r.sliceHex} = <strong className="text-mist font-semibold">{r.rollDecimal}</strong> → ({r.rollDecimal} mod{' '}
                          {r.totalTickets}) + 1 ={' '}
                          <strong className="text-emerald-400 font-semibold">Билет #{r.winningTicket}</strong>
                        </span>
                        <span className="font-sans text-shade">
                          Билеты @{r.winnerUsername}:{' '}
                          <strong className="text-mist font-semibold">
                            {r.winnerTicketFrom === r.winnerTicketTo
                              ? `#${r.winnerTicketFrom}`
                              : `#${r.winnerTicketFrom}–#${r.winnerTicketTo} (×${r.winnerWeight})`}
                          </strong>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Технические параметры и ключи (по умолчанию свёрнуто) */}
      <details className={`group ${glassPanel} transition-colors`}>
        <summary className="flex cursor-pointer items-center justify-between p-4 sm:p-5 list-none select-none">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line-soft bg-veil/60 text-peach">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-mist">
                  Технические ключи и хэши
                </h3>
                <span className="font-mono text-[10px] text-shade">{fairness.algorithm}</span>
              </div>
              <p className="text-xs text-shade">
                Исходные данные для независимой сверки в сторонних утилитах
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium text-peach group-open:text-mist">
            <span className="group-open:hidden">Показать ключи ▼</span>
            <span className="hidden group-open:inline">Скрыть ключи ▲</span>
          </div>
        </summary>

        <div className="border-t border-line/70 p-4 sm:p-5 space-y-3">
          {/* Server Seed Hash */}
          <div className={`${glassNested} p-3 sm:p-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-[11px] font-medium text-shade">
                Server Seed Hash (SHA-256 до старта)
              </span>
              {fairness.serverSeedHash && (
                <button
                  type="button"
                  onClick={() => void copyText(fairness.serverSeedHash, 'Server Seed Hash')}
                  className="text-[11px] font-medium text-peach hover:text-lilac transition-colors"
                >
                  Копировать
                </button>
              )}
            </div>
            <code className="mt-1.5 block break-all font-mono text-xs text-mist select-all">
              {fairness.serverSeedHash || '—'}
            </code>
          </div>

          {/* Server Seed */}
          <div className={`${glassNested} p-3 sm:p-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-[11px] font-medium text-shade">
                Server Seed (секретный сид сервера)
              </span>
              {fairness.seedRevealed && fairness.serverSeed && (
                <button
                  type="button"
                  onClick={() => void copyText(fairness.serverSeed!, 'Server Seed')}
                  className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  Копировать
                </button>
              )}
            </div>
            {fairness.seedRevealed && fairness.serverSeed ? (
              <code className="mt-1.5 block break-all font-mono text-xs text-emerald-400 select-all">
                {fairness.serverSeed}
              </code>
            ) : (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-400/90">
                <span>🔒</span>
                <span>
                  Секретный сид заблокирован до выбора всех победителей для предотвращения подтасовки.
                </span>
              </p>
            )}
          </div>

          {/* Participants Pool Hash */}
          <div className={`${glassNested} p-3 sm:p-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-sans text-[11px] font-medium text-shade">
                Participants Pool Hash (хэш канонического пула участников)
              </span>
              {fairness.participantsHash && (
                <button
                  type="button"
                  onClick={() => void copyText(fairness.participantsHash!, 'Participants Hash')}
                  className="text-[11px] font-medium text-peach hover:text-lilac transition-colors"
                >
                  Копировать
                </button>
              )}
            </div>
            <code className="mt-1.5 block break-all font-mono text-xs text-haze select-all">
              {fairness.participantsHash || 'Пул ещё формируется (нет участников)'}
            </code>
          </div>
        </div>
      </details>

      {/* 6. Реестр билетов участников с поиском */}
      <div className={`${glassPanel} p-4 sm:p-5`}>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-mist sm:text-base">
              Список участников и билетов ({cert.entriesPreview.total.toLocaleString('ru-RU')})
            </h3>
            <p className="mt-0.5 text-xs text-shade">
              Порядковый номер билета каждого зрителя в каноническом пуле
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Поиск ника в пуле…"
              className="w-full rounded-lg border border-line bg-dusk/80 px-3.5 py-2 text-xs text-mist placeholder:text-shade focus:border-kick outline-none transition-colors"
            />
          </div>
        </div>

        {tableLoading ? (
          <div className="flex justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-kick" />
          </div>
        ) : cert.entriesPreview.items.length === 0 ? (
          <div className="rounded-lg border border-line-soft bg-veil/40 py-8 text-center text-xs text-shade">
            {debouncedSearch
              ? `Участник «${debouncedSearch}» не найден в этом пуле`
              : 'Список участников пока пуст'}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-line-soft">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line/70 bg-veil/40 font-num text-[11px] uppercase tracking-wider text-shade">
                    <th className="px-4 py-3">Билет</th>
                    <th className="px-4 py-3">Участник</th>
                    <th className="px-4 py-3">Вес</th>
                    <th className="px-4 py-3">Время входа</th>
                    <th className="px-4 py-3 text-right">Статус</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 bg-dusk/40">
                  {cert.entriesPreview.items.map((row) => {
                    const isMe = Boolean(viewerTwitchId && row.twitchUserId === viewerTwitchId);
                    const isWinner = wonSet.has(row.twitchUserId) || wonSet.has(row.username.toLowerCase());

                    return (
                      <tr
                        key={`${row.twitchUserId}-${row.ticketFrom}`}
                        className={
                          isWinner
                            ? 'bg-emerald-500/10'
                            : isMe
                              ? 'bg-kick-soft'
                              : 'hover:bg-veil/30'
                        }
                      >
                        <td className="whitespace-nowrap px-4 py-3 font-num font-semibold text-mist">
                          {row.ticketFrom === row.ticketTo
                            ? `#${row.ticketFrom}`
                            : `#${row.ticketFrom}–#${row.ticketTo}`}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/user/${row.username}`}
                              className="font-medium text-mist hover:text-peach transition-colors"
                            >
                              @{row.username}
                            </Link>
                            {isMe && (
                              <span className="rounded bg-kick-soft px-1.5 py-0.5 font-num text-[10px] font-semibold text-peach">
                                Вы
                              </span>
                            )}
                            {isWinner && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-num text-[10px] font-semibold text-emerald-400">
                                🏆 Победитель
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-num text-haze">
                          ×{row.entryWeight}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-num text-shade">
                          {format(new Date(row.entryTimestamp), 'HH:mm:ss', { locale: dfLocale })}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-num">
                          {row.isEligible ? (
                            <span className="text-emerald-400 font-medium">В пуле ✓</span>
                          ) : (
                            <span className="text-rose font-medium" title={row.rejectionReason || undefined}>
                              Отклонён
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {cert.entriesPreview.total > PAGE_LIMIT && (
              <div className="mt-3 flex items-center justify-between text-xs text-shade">
                <span className="font-num">
                  Показаны {offset + 1}–{Math.min(offset + PAGE_LIMIT, cert.entriesPreview.total)} из{' '}
                  {cert.entriesPreview.total}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={offset === 0}
                    onClick={() => setOffset((o) => Math.max(0, o - PAGE_LIMIT))}
                    className="rounded-md border border-line bg-veil/60 px-3 py-1.5 text-xs font-medium text-mist hover:border-kick/50 hover:bg-kick-soft transition-colors disabled:opacity-30"
                  >
                    ← Назад
                  </button>
                  <button
                    type="button"
                    disabled={offset + PAGE_LIMIT >= cert.entriesPreview.total}
                    onClick={() => setOffset((o) => o + PAGE_LIMIT)}
                    className="rounded-md border border-line bg-veil/60 px-3 py-1.5 text-xs font-medium text-mist hover:border-kick/50 hover:bg-kick-soft transition-colors disabled:opacity-30"
                  >
                    Вперёд →
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
