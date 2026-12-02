import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { depositsApi } from '../api/deposits.api';
import { ConfirmDialog } from '../components/streamer-dashboard/ConfirmDialog';
import { btnCancel, btnLaunch, btnQuiet, glassNested, glassPanel, inputDashboard } from '../components/streamer-dashboard/dashboardUi';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getErrorMessage } from '../utils/errors';
import {
  fetchUsdRubRate,
  formatMoney,
  loadUsdRubRate,
  parseMoney,
  rangedDeposit,
  rangedIn,
  rangedOut,
  rangedTopups,
  saveUsdRubRate,
  toRub,
  type DepositCase,
  type DepositCurrency,
  type WithdrawWho,
} from '../utils/depositLedger';

type Filter = 'all' | 'plus' | 'minus';

export interface Draft {
  winnerId: string | null;
  nick: string;
  site: string;
  currency: DepositCurrency;
  deposit: number;
  topups: number[];
  withdrawals: { amount: number; who: WithdrawWho }[];
  note: string;
}

const emptyDraft = (): Draft => ({
  winnerId: null,
  nick: '',
  site: '',
  currency: 'RUB',
  deposit: 0,
  topups: [],
  withdrawals: [],
  note: '',
});

export default function DepositStatsPage() {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const [cases, setCases] = useState<DepositCase[]>([]);
  const [rateText, setRateText] = useState(() => {
    const saved = loadUsdRubRate();
    return saved ? String(saved) : '';
  });
  const [filter, setFilter] = useState<Filter>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [wizard, setWizard] = useState<{ nick: string; winnerId: string | null } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [follow, setFollow] = useState<
    | null
    | { caseId: string; kind: 'topup' | 'withdraw'; currency: DepositCurrency }
  >(null);
  const [hiddenAmounts, setHiddenAmounts] = useState(() => {
    return localStorage.getItem('deposit_stats_hide_amounts') === 'true';
  });
  const [collapsedStats, setCollapsedStats] = useState(() => {
    return localStorage.getItem('deposit_stats_collapsed') === 'true';
  });

  const toggleHiddenAmounts = () => {
    setHiddenAmounts((prev) => {
      const next = !prev;
      localStorage.setItem('deposit_stats_hide_amounts', String(next));
      return next;
    });
  };

  const toggleCollapsedStats = () => {
    setCollapsedStats((prev) => {
      const next = !prev;
      localStorage.setItem('deposit_stats_collapsed', String(next));
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    depositsApi
      .list()
      .then((rows) => {
        if (!cancelled) setCases(rows);
      })
      .catch((error) => toast.error(getErrorMessage(error, t('depositStats.saveError'))));
    return () => {
      cancelled = true;
    };
  }, [t]);

  useEffect(() => {
    if (loadUsdRubRate()) return;
    let cancelled = false;
    fetchUsdRubRate()
      .then((value) => {
        if (cancelled || value == null) return;
        setRateText((current) => {
          if (parseMoney(current) != null) return current;
          saveUsdRubRate(value);
          return String(value);
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const usdRate = parseMoney(rateText) ?? 0;
  const hasUsd = cases.some((item) => item.currency === 'USD');
  const span = useMemo(() => (from && to && from > to ? { from: to, to: from } : { from, to }), [from, to]);

  const knownSites = useMemo(() => {
    const names = new Set<string>();
    for (const item of cases) {
      if (item.site.trim()) names.add(item.site.trim());
    }
    return [...names];
  }, [cases]);

  const visible = useMemo(() => {
    return cases.filter((item) => {
      const put = rangedIn(item, span.from, span.to);
      const out = rangedOut(item, true, span.from, span.to);
      if ((span.from || span.to) && put === 0 && out === 0) return false;
      if (filter === 'plus') return out > put;
      if (filter === 'minus') return out < put;
      return true;
    });
  }, [cases, filter, span]);

  const totals = useMemo(() => {
    let deposit = 0;
    let topups = 0;
    let out = 0;
    for (const item of cases) {
      if (item.currency === 'USD' && usdRate <= 0) continue;
      deposit += toRub(rangedDeposit(item, span.from, span.to), item.currency, usdRate);
      topups += toRub(rangedTopups(item, span.from, span.to), item.currency, usdRate);
      out += toRub(rangedOut(item, true, span.from, span.to), item.currency, usdRate);
    }
    const put = deposit + topups;
    return { deposit, topups, put, out, sitting: Math.max(0, put - out), plus: out - put };
  }, [cases, usdRate, span]);

  const bySite = useMemo(() => {
    const map = new Map<string, { put: number; out: number }>();
    for (const item of visible) {
      if (item.currency === 'USD' && usdRate <= 0) continue;
      const key = item.site.trim() || t('depositStats.noSite');
      const row = map.get(key) ?? { put: 0, out: 0 };
      row.put += toRub(rangedIn(item, span.from, span.to), item.currency, usdRate);
      row.out += toRub(rangedOut(item, true, span.from, span.to), item.currency, usdRate);
      map.set(key, row);
    }
    return [...map.entries()].sort((a, b) => b[1].put - a[1].put);
  }, [visible, usdRate, span, t]);

  const maxSite = bySite.reduce((max, [, row]) => Math.max(max, row.put), 0);

  const addCase = async (draft: Draft) => {
    try {
      const created = await depositsApi.create({
        winnerId: draft.winnerId ?? undefined,
        nick: draft.nick.trim(),
        site: draft.site.trim(),
        currency: draft.currency,
        deposit: draft.deposit,
        topups: draft.topups.map((amount) => ({ amount })),
        withdrawals: draft.withdrawals,
        note: draft.note.trim(),
      });
      setCases((prev) => [created, ...prev.filter((item) => item.id !== created.id)]);
      setWizard(null);
    } catch (error) {
      toast.error(getErrorMessage(error, t('depositStats.saveError')));
    }
  };

  const applySaved = (saved: DepositCase) => {
    setCases((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
  };

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-6 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
        {/* Шапка страницы: крупный заголовок + курс валюты + кнопка добавления */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Заголовок раздела — в шапке-полосе; здесь только количество записей */}
          <span className="inline-flex h-11 items-center gap-2 rounded-xl border border-line/80 bg-plum px-4 font-num text-sm text-haze">
            {t('depositStats.records')}
            <span className="font-semibold tabular-nums text-mist">{cases.length}</span>
          </span>

          <div className="flex flex-wrap items-center gap-3">
            {/* Курс доллара к рублю — аккуратным крупным блоком в шапке рядом с действием */}
            {hasUsd && (
              <div className="flex h-11 items-center gap-2.5 rounded-xl border border-line/80 bg-plum px-4 text-sm text-haze">
                <span className="font-num text-xs font-semibold uppercase tracking-wider text-shade">
                  {t('depositStats.rate')}
                </span>
                <span className="flex items-center gap-1.5 font-num">
                  <input
                    inputMode="decimal"
                    value={rateText}
                    onChange={(e) => {
                      const next = e.target.value;
                      setRateText(next);
                      const parsed = parseMoney(next);
                      if (parsed != null) saveUsdRubRate(parsed);
                    }}
                    placeholder="0"
                    className="h-8 w-24 rounded-lg border border-line bg-veil px-2.5 text-right text-sm font-semibold text-mist outline-none transition-colors focus:border-peach"
                  />
                  <span className="text-sm font-semibold text-shade">₽</span>
                </span>
                {usdRate <= 0 && <span className="text-xs font-medium text-rose">{t('depositStats.rateMissing')}</span>}
              </div>
            )}

            {/* Кнопка скрыть/показать суммы (Режим стримера) */}
            <button
              type="button"
              onClick={toggleHiddenAmounts}
              className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 text-xs sm:text-sm font-semibold transition-all active:scale-95 ${
                hiddenAmounts
                  ? 'border-peach/60 bg-peach/15 text-peach shadow-md shadow-peach/10'
                  : 'border-line/80 bg-plum text-haze hover:border-line hover:text-mist'
              }`}
              title={hiddenAmounts ? 'Суммы скрыты на стриме (нажмите, чтобы показать)' : 'Скрыть суммы на стриме'}
            >
              {hiddenAmounts ? (
                <>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                  </svg>
                  <span>Суммы скрыты</span>
                </>
              ) : (
                <>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  <span>Скрыть суммы</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setWizard({ nick: '', winnerId: null })}
              className={`${btnLaunch} !h-11 !w-auto px-6 !text-sm font-semibold`}
            >
              {t('depositStats.add')}
            </button>
          </div>
        </div>

        {/* 5 крупных стат-карточек (с поддержкой скрытия и сворачивания) */}
        {!collapsedStats ? (
          <div className="group relative">
            <div className={`${glassPanel} grid grid-cols-2 gap-px overflow-hidden bg-line/60 sm:grid-cols-3 xl:grid-cols-5`}>
              <Stat label={t('depositStats.deposited')} value={formatMoney(totals.deposit, 'RUB')} hidden={hiddenAmounts} />
              <Stat label={t('depositStats.topups')} value={formatMoney(totals.topups, 'RUB')} hidden={hiddenAmounts} />
              <Stat label={t('depositStats.putIn')} value={formatMoney(totals.put, 'RUB')} hidden={hiddenAmounts} />
              <Stat label={t('depositStats.takenOut')} value={formatMoney(totals.out, 'RUB')} hidden={hiddenAmounts} />
              <Stat
                label={t('depositStats.plus')}
                value={formatMoney(totals.plus, 'RUB')}
                tone={totals.plus > 0 ? 'mint' : totals.plus < 0 ? 'rose' : 'mist'}
                hidden={hiddenAmounts}
              />
            </div>
            {/* Кнопка быстрого сворачивания плашки */}
            <button
              type="button"
              onClick={toggleCollapsedStats}
              className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg border border-line-soft bg-plum/90 text-shade opacity-0 transition-opacity hover:border-line hover:text-mist group-hover:opacity-100"
              title="Свернуть блок статистики"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
            </button>
          </div>
        ) : (
          <div className={`${glassPanel} flex items-center justify-between px-6 py-4`}>
            <div className="flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-peach" />
              <span className="font-ui text-sm font-semibold text-haze">
                Сводная статистика свернута
              </span>
            </div>
            <button
              type="button"
              onClick={toggleCollapsedStats}
              className="flex items-center gap-1.5 rounded-lg border border-line bg-veil px-3 py-1.5 font-ui text-xs font-semibold text-mist hover:border-peach hover:text-peach transition-colors"
            >
              <span>Развернуть</span>
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        )}

        {/* Единая удобная и крупная панель фильтров и периодов */}
        <div className={`${glassPanel} flex flex-col gap-3.5 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between`}>
          {/* Фильтры: Все, В плюсе, В минусе */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line/70 bg-dusk/50 p-1">
            {(
              [
                ['all', 'depositStats.filterAll'],
                ['plus', 'depositStats.filterPlus'],
                ['minus', 'depositStats.filterMinus'],
              ] as const
            ).map(([id, key]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`h-9 rounded-lg px-4 text-sm font-semibold transition-colors ${
                  filter === id
                    ? 'bg-peach text-dusk shadow-sm'
                    : 'text-haze hover:bg-veil/60 hover:text-mist'
                }`}
              >
                {t(key)}
              </button>
            ))}
          </div>

          {/* Периоды и диапазон дат */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line/70 bg-dusk/50 p-1">
              {(
                [
                  ['all', 'depositStats.periodAll', '', ''],
                  ['today', 'depositStats.periodToday', ymd(0), ymd(0)],
                  ['7d', 'depositStats.period7', ymd(-6), ymd(0)],
                  ['30d', 'depositStats.period30', ymd(-29), ymd(0)],
                ] as const
              ).map(([id, key, start, end]) => {
                const active = from === start && to === end;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setFrom(start);
                      setTo(end);
                    }}
                    className={`h-9 rounded-lg px-3.5 font-num text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-peach text-dusk shadow-sm'
                        : 'text-shade hover:bg-veil/60 hover:text-mist'
                    }`}
                  >
                    {t(key)}
                  </button>
                );
              })}
            </div>

            <div className="flex h-11 items-center gap-2 rounded-xl border border-line/70 bg-veil/60 px-4 font-num text-sm text-haze">
              <input
                type="date"
                value={from}
                aria-label={t('depositStats.from')}
                onChange={(e) => setFrom(e.target.value)}
                className="bg-transparent text-sm text-mist outline-none [color-scheme:dark]"
              />
              <span className="text-shade">—</span>
              <input
                type="date"
                value={to}
                aria-label={t('depositStats.to')}
                onChange={(e) => setTo(e.target.value)}
                className="bg-transparent text-sm text-mist outline-none [color-scheme:dark]"
              />
            </div>
          </div>
        </div>

        {/* ПО САЙТАМ (сверху записей) */}
        {bySite.length > 0 && (
          <section className={`${glassPanel} p-6`}>
            <h2 className="mb-4 text-base font-semibold text-haze">{t('depositStats.bySite')}</h2>
            <div className="flex flex-col gap-4">
              {bySite.map(([site, row]) => (
                <div key={site}>
                  <div className="mb-2 flex items-baseline justify-between gap-3 text-base">
                    <span className="truncate font-semibold text-mist">{site}</span>
                    <span className="shrink-0 font-num text-base tabular-nums text-haze">
                      <span className={`font-semibold ${row.out > row.put ? 'text-mint' : 'text-mist'}`}>
                        {hiddenAmounts ? '••••••' : formatMoney(row.out, 'RUB')}
                      </span>
                      <span className="mx-1.5 text-shade">/</span>
                      <span>{hiddenAmounts ? '••••••' : formatMoney(row.put, 'RUB')}</span>
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-veil">
                    <div
                      className="h-full rounded-full bg-peach"
                      style={{ width: `${maxSite > 0 ? Math.max(6, (row.put / maxSite) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ЗАПИСИ (крупные карточки) */}
        <section className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-haze">{t('depositStats.records')}</h2>
            <span className="rounded-full border border-line px-3 py-1 font-num text-xs font-semibold tabular-nums text-shade">
              {visible.length}
            </span>
          </div>

          {visible.length === 0 ? (
            <p className={`${glassNested} px-6 py-12 text-center text-base text-shade`}>
              {cases.length > 0 ? t('depositStats.emptyPeriod') : t('depositStats.empty')}
            </p>
          ) : (
            visible.map((item) => {
              const put = rangedIn(item, span.from, span.to);
              const out = rangedOut(item, true, span.from, span.to);
              const when = format(new Date(item.createdAt), 'd MMM yyyy', { locale: dfLocale });
              const hasTopups = item.topups && item.topups.length > 0;

              return (
                <article
                  key={item.id}
                  className={`${glassNested} relative group flex flex-col gap-4 px-5 py-4 hover:border-line hover:z-30 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="truncate text-lg font-semibold text-mist">{item.nick || '—'}</span>
                      <span className="rounded-md border border-line-soft bg-veil/80 px-2.5 py-0.5 font-num text-xs font-medium text-haze">
                        {item.site || t('depositStats.noSite')}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-shade">
                      {when}
                    </p>
                    {item.note && <p className="mt-1.5 text-sm text-haze">{item.note}</p>}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-5 sm:justify-end">
                    {/* Суммы и hover-окно деталей додепов */}
                    <div className="relative group/dep font-num tabular-nums sm:text-right">
                      <div className="flex items-center gap-2 cursor-pointer sm:justify-end">
                        <span className="text-sm text-shade hover:text-mist transition-colors">
                          {formatMoney(put, item.currency)}
                        </span>
                        {hasTopups && (
                          <span className="inline-flex items-center rounded-md bg-kick/15 px-2 py-0.5 font-num text-xs font-semibold text-lilac hover:bg-kick/25 transition-colors">
                            +{item.topups.length} {item.topups.length === 1 ? 'додеп' : 'додепа'}
                          </span>
                        )}
                      </div>
                      <div className={`mt-0.5 text-base font-bold ${out > put ? 'text-mint' : out < put ? 'text-rose' : 'text-mist'}`}>
                        {formatMoney(out, item.currency)}
                      </div>

                      {/* Всплывающее Hover-окно детализации депов */}
                      <div className="pointer-events-none invisible group-hover/dep:visible group-hover/dep:pointer-events-auto absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-line bg-plum p-4 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-md opacity-0 group-hover/dep:opacity-100 transition-all duration-150">
                        <div className="flex items-center justify-between border-b border-line/60 pb-2">
                          <span className="font-ui text-xs font-semibold text-mist">Детализация депа</span>
                          <span className="font-num text-[11px] text-shade">{item.currency}</span>
                        </div>
                        <div className="mt-2.5 flex flex-col gap-1.5 font-num text-xs">
                          <div className="flex items-center justify-between text-haze">
                            <span>Первый деп:</span>
                            <span className="font-semibold text-mist">{formatMoney(item.deposit, item.currency)}</span>
                          </div>
                          {item.topups.map((t, idx) => (
                            <div key={t.id || idx} className="flex items-center justify-between text-lilac">
                              <span>Додеп #{idx + 1}:</span>
                              <span className="font-semibold">+{formatMoney(t.amount, item.currency)}</span>
                            </div>
                          ))}
                          <div className="mt-1 flex items-center justify-between border-t border-line/50 pt-1.5 text-mist">
                            <span className="font-semibold">Всего зашло:</span>
                            <span className="font-bold text-mist">{formatMoney(put, item.currency)}</span>
                          </div>
                          {item.withdrawals.length > 0 && (
                            <div className="flex items-center justify-between text-mint">
                              <span>Выведено:</span>
                              <span className="font-bold">+{formatMoney(out, item.currency)}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between border-t border-line/50 pt-1.5 text-xs font-bold">
                            <span>Итог:</span>
                            <span className={out > put ? 'text-mint' : out < put ? 'text-rose' : 'text-mist'}>
                              {out >= put
                                ? `+${formatMoney(out - put, item.currency)}`
                                : `-${formatMoney(put - out, item.currency)}`}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={`${btnQuiet} h-10 px-4 text-sm font-medium`}
                        onClick={() => setFollow({ caseId: item.id, kind: 'topup', currency: item.currency })}
                      >
                        {t('depositStats.addTopup')}
                      </button>
                      <button
                        type="button"
                        className={`${btnQuiet} h-10 px-4 text-sm font-medium`}
                        onClick={() => setFollow({ caseId: item.id, kind: 'withdraw', currency: item.currency })}
                      >
                        {t('depositStats.addWithdraw')}
                      </button>
                      <button
                        type="button"
                        className={`${btnQuiet} h-10 px-4 text-sm font-medium !text-rose hover:!border-rose/55 hover:!bg-rose/15 hover:!text-rose hover:!shadow-[0_4px_16px_rgba(255,92,119,0.2)]`}
                        onClick={() => setDeleteId(item.id)}
                      >
                        {t('depositStats.delete')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>

      {wizard && (
        <DepositWizard sites={knownSites} seed={wizard} onClose={() => setWizard(null)} onSave={addCase} />
      )}

      {follow && (
        <FollowUp
          kind={follow.kind}
          currency={follow.currency}
          onClose={() => setFollow(null)}
          onAmount={(amount) => {
            const body =
              follow.kind === 'topup'
                ? { addTopup: amount }
                : { addWithdrawal: { amount, who: 'winner' as const } };
            void depositsApi
              .patch(follow.caseId, body)
              .then(applySaved)
              .catch((error) => toast.error(getErrorMessage(error, t('depositStats.saveError'))))
              .finally(() => setFollow(null));
          }}
        />
      )}

      {deleteId && (
        <ConfirmDialog
          message={t('depositStats.deleteConfirm')}
          confirmLabel={t('common.confirm')}
          cancelLabel={t('common.cancel')}
          onCancel={() => setDeleteId(null)}
          onConfirm={() => {
            const id = deleteId;
            setDeleteId(null);
            if (!id) return;
            void depositsApi
              .remove(id)
              .then(() => setCases((prev) => prev.filter((item) => item.id !== id)))
              .catch((error) => toast.error(getErrorMessage(error, t('depositStats.saveError'))));
          }}
        />
      )}
    </div>
  );
}

function ymd(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function Stat({
  label,
  value,
  tone = 'mist',
  hidden = false,
}: {
  label: string;
  value: string;
  tone?: 'mist' | 'mint' | 'rose';
  hidden?: boolean;
}) {
  const color = tone === 'mint' ? 'text-emerald-400' : tone === 'rose' ? 'text-rose' : 'text-mist';
  return (
    <div className="flex flex-col gap-2 bg-plum px-5 py-5 sm:px-6 sm:py-6">
      <span className="truncate font-num text-xs font-semibold uppercase tracking-[0.14em] text-shade">{label}</span>
      <span className={`whitespace-nowrap font-num text-2xl font-bold tabular-nums sm:text-[1.65rem] ${color}`}>
        {hidden ? (
          <span className="tracking-widest text-shade select-none font-mono">••••••</span>
        ) : (
          value
        )}
      </span>
    </div>
  );
}

export function DepositWizard({
  sites,
  seed,
  initialOnly = false,
  onClose,
  onSave,
}: {
  sites: string[];
  seed?: { nick: string; winnerId: string | null } | null;
  /** Только сайт, валюта и первый деп. Додепы и выводы стример ещё не знает. */
  initialOnly?: boolean;
  onClose: () => void;
  onSave: (draft: Draft) => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const lockedNick = Boolean(seed?.nick);
  const [draft, setDraft] = useState<Draft>({
    ...emptyDraft(),
    nick: seed?.nick ?? '',
    winnerId: seed?.winnerId ?? null,
  });
  const [depositText, setDepositText] = useState('');
  const [topupText, setTopupText] = useState('');
  const [withdrawText, setWithdrawText] = useState('');
  const depositAmount = parseMoney(depositText);
  const topupAmount = parseMoney(topupText);
  const withdrawAmount = parseMoney(withdrawText);

  const addTopup = () => {
    if (topupAmount == null) return;
    setDraft({ ...draft, topups: [...draft.topups, topupAmount] });
    setTopupText('');
  };
  const addWithdraw = () => {
    if (withdrawAmount == null) return;
    setDraft({ ...draft, withdrawals: [...draft.withdrawals, { amount: withdrawAmount, who: 'winner' }] });
    setWithdrawText('');
  };

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div
        className={`${glassPanel} max-h-[90vh] w-full max-w-2xl overflow-y-auto p-8`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="vl-display text-3xl font-semibold text-mist">{t('depositStats.add')}</p>
        {initialOnly && <p className="mt-2 text-sm text-haze">{t('depositStats.laterHint')}</p>}

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-sm text-haze">
            {t('depositStats.nickQ')}
            <input
              autoFocus={!lockedNick}
              value={draft.nick}
              readOnly={lockedNick}
              onChange={(e) => setDraft({ ...draft, nick: e.target.value })}
              placeholder={t('depositStats.nickPh')}
              className={inputDashboard}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm text-haze">
            {t('depositStats.siteQ')}
            <input
              autoFocus={lockedNick}
              value={draft.site}
              onChange={(e) => setDraft({ ...draft, site: e.target.value })}
              placeholder={t('depositStats.sitePh')}
              className={inputDashboard}
            />
          </label>
        </div>
        {sites.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {sites.map((site) => (
              <button key={site} type="button" className={`${btnQuiet} px-3 py-1.5`} onClick={() => setDraft({ ...draft, site })}>
                {site}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 text-sm text-haze">
            {t('depositStats.currencyQ')}
            <div className="grid grid-cols-2 gap-2">
              {(['RUB', 'USD'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setDraft({ ...draft, currency: code })}
                  className={`rounded-lg border px-3 py-2.5 text-sm font-medium ${
                    draft.currency === code ? 'border-kick bg-kick-soft text-mist' : 'border-line text-haze'
                  }`}
                >
                  {code === 'RUB' ? t('depositStats.rub') : t('depositStats.usd')}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1.5 text-sm text-haze">
            {t('depositStats.depositQ')}
            <input
              inputMode="decimal"
              value={depositText}
              onChange={(e) => setDepositText(e.target.value)}
              placeholder={t('depositStats.amountPh')}
              className={`${inputDashboard} font-num`}
            />
          </label>
        </div>

        {!initialOnly && (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <p className="text-sm text-haze">{t('depositStats.topupQ')}</p>
              {draft.topups.map((amount, index) => (
                <div key={`top-${index}`} className="flex items-center justify-between gap-2 text-sm text-mist">
                  <span className="font-num">{formatMoney(amount, draft.currency)}</span>
                  <button
                    type="button"
                    className="text-xs text-rose"
                    onClick={() => setDraft({ ...draft, topups: draft.topups.filter((_, i) => i !== index) })}
                  >
                    {t('depositStats.delete')}
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  inputMode="decimal"
                  value={topupText}
                  onChange={(e) => setTopupText(e.target.value)}
                  placeholder={t('depositStats.amountPh')}
                  className={inputDashboard}
                />
                <button type="button" className={`${btnQuiet} shrink-0 px-3`} disabled={topupAmount == null} onClick={addTopup}>
                  {t('depositStats.addTopup')}
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm text-haze">{t('depositStats.withdrawQ')}</p>
              {draft.withdrawals.map((row, index) => (
                <div key={`out-${index}`} className="flex items-center justify-between gap-2 text-sm text-mist">
                  <span className="font-num">
                    {formatMoney(row.amount, draft.currency)}
                  </span>
                  <button
                    type="button"
                    className="text-xs text-rose"
                    onClick={() => setDraft({ ...draft, withdrawals: draft.withdrawals.filter((_, i) => i !== index) })}
                  >
                    {t('depositStats.delete')}
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  inputMode="decimal"
                  value={withdrawText}
                  onChange={(e) => setWithdrawText(e.target.value)}
                  placeholder={t('depositStats.amountPh')}
                  className={inputDashboard}
                />
                <button type="button" className={`${btnQuiet} shrink-0 px-3`} disabled={withdrawAmount == null} onClick={addWithdraw}>
                  {t('depositStats.addWithdraw')}
                </button>
              </div>
            </div>
            <label className="flex flex-col gap-1.5 text-sm text-haze sm:col-span-2">
              {t('depositStats.notePh')}
              <input
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                placeholder={t('depositStats.notePh')}
                className={inputDashboard}
              />
            </label>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className={`${btnCancel} px-5 py-2.5`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={`${btnLaunch} !w-auto px-6`}
            disabled={!draft.nick.trim() || depositAmount == null}
            onClick={() =>
              onSave({
                ...draft,
                nick: draft.nick.trim(),
                site: draft.site.trim(),
                deposit: depositAmount ?? 0,
              })
            }
          >
            {t('depositStats.save')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function FollowUp({
  kind,
  currency = 'RUB',
  onAmount,
  onClose,
}: {
  kind: 'topup' | 'withdraw';
  currency?: DepositCurrency;
  onAmount: (amount: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [inputCurrency, setInputCurrency] = useState<DepositCurrency>(currency);
  const [rate, setRate] = useState<number>(() => loadUsdRubRate() ?? 80);

  useEffect(() => {
    if (loadUsdRubRate()) return;
    fetchUsdRubRate()
      .then((val) => {
        if (val != null) {
          saveUsdRubRate(val);
          setRate(val);
        }
      })
      .catch(() => {});
  }, []);

  const rawAmount = parseMoney(text);
  const symbol = inputCurrency === 'RUB' ? '₽' : '$';

  // Приводим сумму к базовой валюте записи, если выбрана другая валюта ввода
  const convertedAmount = useMemo(() => {
    if (rawAmount == null) return null;
    if (inputCurrency === currency) return rawAmount;
    const safeRate = rate > 0 ? rate : 80;
    if (inputCurrency === 'USD' && currency === 'RUB') {
      return Math.round(rawAmount * safeRate * 100) / 100;
    }
    if (inputCurrency === 'RUB' && currency === 'USD') {
      return Math.round((rawAmount / safeRate) * 100) / 100;
    }
    return rawAmount;
  }, [rawAmount, inputCurrency, currency, rate]);

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs" onClick={onClose}>
      <div className={`${glassPanel} w-full max-w-md p-6 sm:p-8 shadow-2xl`} onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="vl-display text-2xl font-bold text-mist">
            {kind === 'topup' ? t('depositStats.topupAmountQ') : t('depositStats.withdrawAmountQ')}
          </p>

          {/* Переключатель валюты ввода: RUB (₽) / USD ($) */}
          <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-dusk/70 p-1">
            {(['RUB', 'USD'] as const).map((code) => {
              const active = inputCurrency === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setInputCurrency(code)}
                  className={`rounded-lg px-3 py-1.5 font-num text-xs font-bold transition-colors ${
                    active
                      ? 'bg-peach text-dusk shadow-sm'
                      : 'text-haze hover:bg-veil hover:text-mist'
                  }`}
                >
                  {code === 'RUB' ? '₽ RUB' : '$ USD'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative mt-6 flex items-center">
          <input
            autoFocus
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={inputCurrency === 'RUB' ? '1 000' : '100'}
            className={`${inputDashboard} h-14 pr-12 font-num text-2xl font-bold`}
          />
          <span className="pointer-events-none absolute right-4 font-num text-xl font-bold text-peach">
            {symbol}
          </span>
        </div>

        {/* Подсказка конвертации, если валюта ввода отличается от валюты записи */}
        {inputCurrency !== currency && convertedAmount != null && (
          <p className="mt-2.5 font-num text-xs text-haze">
            Будет записано в валюте кейса ({currency}):{' '}
            <span className="font-semibold text-mist">{formatMoney(convertedAmount, currency)}</span>
          </p>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button type="button" className={`${btnCancel} h-12 px-5`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={convertedAmount == null}
            className={`${btnLaunch} !h-12 flex-1 px-6`}
            onClick={() => convertedAmount != null && onAmount(convertedAmount)}
          >
            {t('depositStats.save')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
