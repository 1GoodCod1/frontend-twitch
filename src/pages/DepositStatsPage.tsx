import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { depositsApi } from '../api/deposits.api';
import { HudFlowChart, type FlowPoint } from '../components/streamer-dashboard/HudFlowChart';
import { ConfirmDialog } from '../components/streamer-dashboard/ConfirmDialog';
import { SiteLogo } from '../components/sites/SiteLogo';
import { findSiteByName, useSitesStore } from '../store/sitesStore';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getErrorMessage } from '../utils/errors';
import {
  fetchUsdRubRate,
  formatMoney,
  loadUsdRubRate,
  notifyDepositsChanged,
  parseMoney,
  rangedDeposit,
  rangedIn,
  rangedOut,
  rangedTopups,
  saveUsdRubRate,
  subscribeDepositsChanged,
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
  const [query, setQuery] = useState('');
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
    const loadCases = () => {
      depositsApi
        .list()
        .then((rows) => {
          if (!cancelled) setCases(rows);
        })
        .catch((error) => toast.error(getErrorMessage(error, t('depositStats.saveError'))));
    };
    loadCases();
    const unsub = subscribeDepositsChanged(loadCases);
    return () => {
      cancelled = true;
      unsub();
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
    const q = query.trim().toLowerCase();
    return cases.filter((item) => {
      // Поиск по нику, сайту и заметке
      if (q && ![item.nick, item.site, item.note].some((v) => (v ?? '').toLowerCase().includes(q))) return false;
      const put = rangedIn(item, span.from, span.to);
      const out = rangedOut(item, true, span.from, span.to);
      if ((span.from || span.to) && put === 0 && out === 0) return false;
      if (filter === 'plus') return out > put;
      if (filter === 'minus') return out < put;
      return true;
    });
  }, [cases, filter, span, query]);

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

  const maxSite = bySite.reduce((max, [, row]) => Math.max(max, row.put, row.out), 0);

  const maxStat = Math.max(totals.deposit, totals.topups, totals.put, totals.out, Math.abs(totals.plus), 1);

  const flow = useMemo(() => {
    const buckets = new Map<string, FlowPoint>();
    const add = (iso: string, put: number, out: number) => {
      const day = iso.slice(0, 10);
      if (span.from && day < span.from) return;
      if (span.to && day > span.to) return;
      const row = buckets.get(day) ?? { day, put: 0, out: 0 };
      row.put += put;
      row.out += out;
      buckets.set(day, row);
    };
    for (const item of cases) {
      if (item.currency === 'USD' && usdRate <= 0) continue;
      const rub = (amount: number) => toRub(amount, item.currency, usdRate);
      add(item.createdAt, rub(item.deposit), 0);
      for (const top of item.topups) add(top.at || item.createdAt, rub(top.amount), 0);
      for (const withdrawal of item.withdrawals) add(withdrawal.at || item.createdAt, 0, rub(withdrawal.amount));
    }
    return [...buckets.values()].sort((a, b) => a.day.localeCompare(b.day)).slice(-30);
  }, [cases, usdRate, span]);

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
      notifyDepositsChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, t('depositStats.saveError')));
    }
  };

  const mySites = useSitesStore((s) => s.sites);
  const loadMySites = useSitesStore((s) => s.load);
  const openSitesManager = useSitesStore((s) => s.openManager);
  useEffect(() => {
    void loadMySites();
  }, [loadMySites]);

  const applySaved = (saved: DepositCase) => {
    setCases((prev) => prev.map((item) => (item.id === saved.id ? saved : item)));
    notifyDepositsChanged();
  };

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-6 sm:px-6 lg:px-10">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
        {/* Панель: фильтр, период, действия */}
        <div className="hud-panel flex flex-wrap items-center gap-2.5 p-3">
          {/* Фильтры: Все, В плюсе, В минусе */}
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--hud-field)] p-1">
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
                className={`h-9 rounded-[9px] px-3.5 text-[13px] font-semibold transition-colors ${
                  filter === id ? 'bg-[var(--hud-bg-3)] text-mist' : 'text-haze hover:text-mist'
                }`}
              >
                {t(key)}
              </button>
            ))}
          </div>

          {/* Периоды и диапазон дат */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--hud-field)] p-1">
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
                    className={`h-9 rounded-[9px] px-3.5 text-[13px] font-semibold transition-colors ${
                      active ? 'bg-[var(--hud-bg-3)] text-mist' : 'text-haze hover:text-mist'
                    }`}
                  >
                    {t(key)}
                  </button>
                );
              })}
            </div>

            <div className="flex h-11 items-center gap-2 rounded-xl bg-[var(--hud-field)] px-3.5 font-num text-sm text-haze">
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
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {/* Курс доллара к рублю — аккуратным крупным блоком в шапке рядом с действием */}
            {hasUsd && (
              <div className="flex h-11 items-center gap-2.5 rounded-xl bg-[var(--hud-field)] pl-3.5 pr-1.5 text-sm text-haze">
                <span className="hud-label">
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
                    className="h-8 w-20 rounded-lg border border-transparent bg-[var(--hud-bg-3)] px-2.5 text-right text-sm font-semibold text-mist outline-none transition-colors focus:border-kick"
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
              className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors active:scale-95 ${
                hiddenAmounts ? 'bg-peach/15 text-peach' : 'bg-[var(--hud-bg-3)] text-haze hover:bg-white/[0.12] hover:text-mist'
              }`}
              title={hiddenAmounts ? 'Показать суммы' : 'Скрыть суммы'}
              aria-label={hiddenAmounts ? 'Показать суммы' : 'Скрыть суммы'}
              aria-pressed={hiddenAmounts}
            >
              {hiddenAmounts ? (
                <>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                  </svg>
                </>
              ) : (
                <>
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={openSitesManager}
              className="hud-btn hud-btn-ghost !h-11 px-4 text-[13px]"
            >
              {t('sites.title')}
              <span className="font-num text-xs text-shade">{mySites.length}</span>
            </button>

            <button
              type="button"
              onClick={() => setWizard({ nick: '', winnerId: null })}
              className="hud-btn !h-11 !w-auto px-5 text-[13px]"
            >
              {t('depositStats.add')}
            </button>
          </div>
        </div>

        {/* 5 отдельных стат-карточек (с поддержкой скрытия и сворачивания) */}
        {!collapsedStats ? (
          <div className="group relative">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
              <div className="overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)]">
                <Stat label={t('depositStats.deposited')} value={formatMoney(totals.deposit, 'RUB')} share={totals.deposit / maxStat} hidden={hiddenAmounts} />
              </div>
              <div className="overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)]">
                <Stat label={t('depositStats.topups')} value={formatMoney(totals.topups, 'RUB')} share={totals.topups / maxStat} hidden={hiddenAmounts} />
              </div>
              <div className="overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)]">
                <Stat label={t('depositStats.putIn')} value={formatMoney(totals.put, 'RUB')} share={totals.put / maxStat} hidden={hiddenAmounts} />
              </div>
              <div className="overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)]">
                <Stat label={t('depositStats.takenOut')} value={formatMoney(totals.out, 'RUB')} share={totals.out / maxStat} tone="mint" hidden={hiddenAmounts} />
              </div>
              <div className="col-span-2 overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)] sm:col-span-1">
                <Stat
                  label={t('depositStats.plus')}
                  value={formatMoney(totals.plus, 'RUB')}
                  share={Math.abs(totals.plus) / maxStat}
                  tone={totals.plus > 0 ? 'mint' : totals.plus < 0 ? 'rose' : 'mist'}
                  hidden={hiddenAmounts}
                />
              </div>
            </div>
            {/* Кнопка быстрого сворачивания плашки */}
            <button
              type="button"
              onClick={toggleCollapsedStats}
              className="absolute top-2.5 right-2.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--hud-bg-3)] text-shade opacity-0 transition-opacity hover:text-mist group-hover:opacity-100"
              title="Свернуть блок статистики"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-2xl bg-[var(--hud-bg-solid)] px-5 py-3.5">
            <div className="flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-peach" />
              <span className="text-sm font-semibold text-haze">
                Сводная статистика свернута
              </span>
            </div>
            <button
              type="button"
              onClick={toggleCollapsedStats}
              className="flex items-center gap-1.5 rounded-xl bg-[var(--hud-bg-3)] px-3 py-1.5 text-xs font-semibold text-mist transition-opacity hover:opacity-85"
            >
              <span>Развернуть</span>
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        )}

        {/* Основная Bento-сетка: слева Записи (главная рабочая зона), справа Аналитика (По дням + По сайтам) */}
        <div
          className={`grid grid-cols-1 items-start gap-4 ${
            flow.length > 0 || bySite.length > 0
              ? 'xl:grid-cols-[minmax(0,1.45fr)_minmax(340px,0.85fr)]'
              : ''
          }`}
        >
          {/* ЛЕВАЯ КОЛОНКА — ЗАПИСИ */}
          <section className="overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)]">
            <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold tracking-tight text-mist">{t('depositStats.records')}</h2>
                <span className="rounded-lg bg-[var(--hud-bg-3)] px-2 py-0.5 font-num text-xs font-semibold text-haze">
                  {visible.length}
                </span>
              </div>
              <div className="relative w-full max-w-[280px]">
                <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-shade" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                  <circle cx="11" cy="11" r="7" />
                  <path strokeLinecap="round" d="m20 20-3.5-3.5" />
                </svg>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ник, сайт или заметка"
                  aria-label="Поиск по записям"
                  className="hud-input h-9 w-full pl-9 text-[13px] normal-case tracking-normal"
                />
              </div>
            </div>

            {visible.length === 0 ? (
              <p className="px-6 py-12 text-center text-sm text-shade">
                {query.trim() ? `По запросу «${query.trim()}» ничего не нашли` : cases.length > 0 ? t('depositStats.emptyPeriod') : t('depositStats.empty')}
              </p>
            ) : (
              <div className="flex flex-col gap-2 px-3 pb-3 sm:px-4 sm:pb-4">
                {visible.map((item) => {
                  const put = rangedIn(item, span.from, span.to);
                  const out = rangedOut(item, true, span.from, span.to);
                  const net = out - put;
                  const when = format(new Date(item.createdAt), 'd MMM yyyy', { locale: dfLocale });
                  const topups = item.topups.length;
                  const money = (v: number) => (hiddenAmounts ? '••••' : formatMoney(v, item.currency));
                  const netText = hiddenAmounts
                    ? '••••'
                    : `${net > 0 ? '+' : net < 0 ? '−' : ''}${formatMoney(Math.abs(net), item.currency)}`;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl bg-[var(--hud-bg-3)] p-3.5 sm:p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        {/* Ник, сайт, дата */}
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-[15px] font-bold text-mist">{item.nick || '—'}</span>
                            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--hud-bg-solid)] py-0.5 pl-1 pr-2 text-xs font-medium text-haze">
                              {item.site && <SiteLogo site={findSiteByName(mySites, item.site)} name={item.site} size={15} />}
                              {item.site || t('depositStats.noSite')}
                            </span>
                          </div>
                          <div className="mt-0.5 flex min-w-0 items-center gap-2 font-num text-[11px] text-shade">
                            <span className="shrink-0">{when}</span>
                            {item.note && <span className="truncate text-haze">· {item.note}</span>}
                          </div>
                        </div>

                        {/* Действия */}
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            className="h-8 rounded-lg bg-[var(--hud-bg-solid)] px-3 text-xs font-semibold text-mist transition-opacity hover:opacity-85"
                            onClick={() => setFollow({ caseId: item.id, kind: 'topup', currency: item.currency })}
                          >
                            + {t('depositStats.addTopup')}
                          </button>
                          <button
                            type="button"
                            className="h-8 rounded-lg bg-kick px-3 text-xs font-semibold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90"
                            onClick={() => setFollow({ caseId: item.id, kind: 'withdraw', currency: item.currency })}
                          >
                            + {t('depositStats.addWithdraw')}
                          </button>
                          <button
                            type="button"
                            className="grid h-8 w-8 place-items-center rounded-lg bg-danger-soft text-rose transition-opacity hover:opacity-85"
                            onClick={() => setDeleteId(item.id)}
                            title={t('depositStats.delete')}
                            aria-label={t('depositStats.delete')}
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 7h14M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {/* 3 компактных показателя записи */}
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-lg bg-[var(--hud-bg-solid)] px-3 py-2">
                          <div className="text-[11px] text-shade">{t('hud.dep')}</div>
                          <div className="font-num mt-0.5 text-sm font-bold text-mist">{money(put)}</div>
                          {topups > 0 && (
                            <div className="font-num text-[10px] text-lilac">
                              +{topups} {t('hud.topupsShort')}
                            </div>
                          )}
                        </div>
                        <div className="rounded-lg bg-[var(--hud-bg-solid)] px-3 py-2">
                          <div className="text-[11px] text-shade">{t('hud.out')}</div>
                          <div className="font-num mt-0.5 text-sm font-bold text-mist">{money(out)}</div>
                        </div>
                        <div className="rounded-lg bg-[var(--hud-bg-solid)] px-3 py-2">
                          <div className="text-[11px] text-shade">{t('hud.net')}</div>
                          <div
                            className={`font-num mt-0.5 text-sm font-bold ${
                              hiddenAmounts
                                ? 'text-shade'
                                : net > 0
                                  ? 'text-[var(--hud-win)]'
                                  : net < 0
                                    ? 'text-rose'
                                    : 'text-shade'
                            }`}
                          >
                            {netText}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ПРАВАЯ КОЛОНКА — АНАЛИТИКА (ПО ДНЯМ + ПО САЙТАМ) */}
          {(flow.length > 0 || bySite.length > 0) && (
            <div className="flex flex-col gap-4">
              {flow.length > 0 && (
                <section className="rounded-2xl bg-[var(--hud-bg-solid)] p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold tracking-tight text-mist">{t('depositStats.flow')}</h2>
                    <div className="flex items-center gap-3 text-xs font-medium">
                      <span className="flex items-center gap-1.5 text-peach">
                        <span className="h-2 w-2 rounded-full bg-peach" aria-hidden />
                        {t('depositStats.putIn')}
                      </span>
                      <span className="flex items-center gap-1.5 text-[var(--hud-win)]">
                        <span className="h-2 w-2 rounded-full bg-[var(--hud-win)]" aria-hidden />
                        {t('depositStats.takenOut')}
                      </span>
                    </div>
                  </div>
                  <HudFlowChart points={flow} hidden={hiddenAmounts} />
                </section>
              )}

              {bySite.length > 0 && (
                <section className="rounded-2xl bg-[var(--hud-bg-solid)] p-5">
                  <h2 className="mb-4 text-base font-bold tracking-tight text-mist">{t('depositStats.bySite')}</h2>
                  <div className="flex flex-col gap-3.5">
                    {bySite.map(([site, row]) => (
                      <div key={site} className="rounded-xl bg-[var(--hud-bg-3)] p-3">
                        <div className="mb-2 flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-semibold text-mist">{site}</span>
                          <span className="shrink-0 font-num text-xs tabular-nums text-haze">
                            <span className={`font-bold ${row.out > row.put ? 'text-mint' : 'text-mist'}`}>
                              {hiddenAmounts ? '••••••' : formatMoney(row.out, 'RUB')}
                            </span>
                            <span className="mx-1 text-shade">/</span>
                            <span>{hiddenAmounts ? '••••••' : formatMoney(row.put, 'RUB')}</span>
                          </span>
                        </div>
                        <div className="relative h-2 overflow-hidden rounded-full bg-[var(--hud-bg-solid)]">
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-peach"
                            style={{ width: `${maxSite > 0 ? (row.put / maxSite) * 100 : 0}%` }}
                          />
                          <div
                            className="absolute inset-y-0 left-0 rounded-full bg-[var(--hud-win)]"
                            style={{ width: `${maxSite > 0 ? (row.out / maxSite) * 100 : 0}%`, opacity: 0.85 }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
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
  share = 0,
  tone = 'mist',
  hidden = false,
}: {
  label: string;
  value: string;
  share?: number;
  tone?: 'mist' | 'mint' | 'rose';
  hidden?: boolean;
}) {
  const color = tone === 'mint' ? 'text-[var(--hud-win)]' : tone === 'rose' ? 'text-rose' : 'text-mist';
  const bar = tone === 'mint' ? 'bg-[var(--hud-win)]' : tone === 'rose' ? 'bg-rose' : 'bg-peach';
  return (
    <div className="flex flex-col gap-2.5 bg-[var(--hud-bg-solid)] px-5 py-5">
      <span className="hud-label truncate">{label}</span>
      <span className={`hud-num whitespace-nowrap text-[30px] ${color}`}>
        {hidden ? (
          <span className="tracking-widest text-shade select-none font-mono">••••••</span>
        ) : (
          value
        )}
      </span>
      <div className="h-1.5 bg-[var(--hud-bg-3)] rounded-full">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(0, Math.min(100, share * 100))}%` }} />
      </div>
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
  seed?: { nick: string; winnerId: string | null; site?: string; deposit?: number; currency?: DepositCurrency } | null;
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
    site: seed?.site ?? '',
    currency: seed?.currency ?? emptyDraft().currency,
  });
  const mySites = useSitesStore((s) => s.sites);
  const loadSites = useSitesStore((s) => s.load);
  const openSitesManager = useSitesStore((s) => s.openManager);
  useEffect(() => {
    void loadSites();
  }, [loadSites]);
  const mySiteNames = new Set(mySites.map((s) => s.name.toLowerCase()));
  const otherSites = sites.filter((name) => !mySiteNames.has(name.toLowerCase()));
  const [depositText, setDepositText] = useState(seed?.deposit ? String(seed.deposit) : '');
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
    <div className="hud-backdrop z-[130]" onClick={onClose}>
      <div
        className="hud-panel hud-modal vl-scroll max-h-[90vh] w-full max-w-2xl overflow-y-auto p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-[22px] font-extrabold text-mist">{t('depositStats.add')}</p>
        {initialOnly && <p className="mt-2 text-sm text-haze">{t('depositStats.laterHint')}</p>}

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-shade">
            {t('depositStats.nickQ')}
            <input
              autoFocus={!lockedNick}
              value={draft.nick}
              readOnly={lockedNick}
              onChange={(e) => setDraft({ ...draft, nick: e.target.value })}
              placeholder={t('depositStats.nickPh')}
              className="hud-input font-ui normal-case tracking-normal"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-shade">
            {t('depositStats.siteQ')}
            <input
              autoFocus={lockedNick}
              value={draft.site}
              onChange={(e) => setDraft({ ...draft, site: e.target.value })}
              placeholder={t('depositStats.sitePh')}
              className="hud-input font-ui normal-case tracking-normal"
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {mySites.map((site) => (
            <button
              key={site.id}
              type="button"
              className="hud-chip h-9 pl-1.5"
              data-on={draft.site.trim().toLowerCase() === site.name.toLowerCase()}
              onClick={() => setDraft({ ...draft, site: site.name })}
            >
              <SiteLogo site={site} size={22} />
              {site.name}
            </button>
          ))}
          {otherSites.map((site) => (
            <button key={site} type="button" className="hud-chip h-9" data-on={draft.site === site} onClick={() => setDraft({ ...draft, site })}>
              {site}
            </button>
          ))}
          <button type="button" onClick={openSitesManager} className="hud-chip h-9 border-dashed">
            {mySites.length === 0 ? `+ ${t('sites.addShort')}` : t('sites.manage')}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5 text-[12px] font-semibold text-shade">
            {t('depositStats.currencyQ')}
            <div className="grid grid-cols-2 gap-2">
              {(['RUB', 'USD'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setDraft({ ...draft, currency: code })}
                  data-on={draft.currency === code}
                  className="hud-chip h-10 justify-center font-ui normal-case tracking-normal"
                >
                  {code === 'RUB' ? t('depositStats.rub') : t('depositStats.usd')}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-shade">
            {t('depositStats.depositQ')}
            <input
              inputMode="decimal"
              value={depositText}
              onChange={(e) => setDepositText(e.target.value)}
              placeholder={t('depositStats.amountPh')}
              className="hud-input font-num normal-case tracking-normal"
            />
          </label>
        </div>

        {!initialOnly && (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <p className="hud-label">{t('depositStats.topupQ')}</p>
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
                  className="hud-input font-ui normal-case tracking-normal"
                />
                <button type="button" className="hud-btn hud-btn-ghost h-10 shrink-0 px-4 text-[13px]" disabled={topupAmount == null} onClick={addTopup}>
                  {t('depositStats.addTopup')}
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <p className="hud-label">{t('depositStats.withdrawQ')}</p>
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
                  className="hud-input font-ui normal-case tracking-normal"
                />
                <button type="button" className="hud-btn hud-btn-ghost h-10 shrink-0 px-4 text-[13px]" disabled={withdrawAmount == null} onClick={addWithdraw}>
                  {t('depositStats.addWithdraw')}
                </button>
              </div>
            </div>
            <label className="flex flex-col gap-1.5 text-[12px] font-semibold text-shade sm:col-span-2">
              {t('depositStats.notePh')}
              <input
                value={draft.note}
                onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                placeholder={t('depositStats.notePh')}
                className="hud-input font-ui normal-case tracking-normal"
              />
            </label>
          </div>
        )}

        <div className="mt-7 flex justify-end gap-2 border-t border-[var(--hud-line)] pt-5">
          <button type="button" className="hud-btn hud-btn-ghost h-11 px-5 text-[15px]" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="hud-btn h-11 px-7 text-[15px]"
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
    <div className="hud-backdrop z-[130]" onClick={onClose}>
      <div className="hud-panel hud-modal w-full max-w-md p-6 sm:p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[20px] font-extrabold text-mist">
            {kind === 'topup' ? t('depositStats.topupAmountQ') : t('depositStats.withdrawAmountQ')}
          </p>

          {/* Переключатель валюты ввода: RUB (₽) / USD ($) */}
          <div className="hud-seg">
            {(['RUB', 'USD'] as const).map((code) => {
              const active = inputCurrency === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => setInputCurrency(code)}
                  role="radio"
                  aria-checked={active}
                  className="!h-9 px-3 !text-[13px]"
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
            className="hud-input hud-num !h-16 pr-12 !text-[34px]"
          />
          <span className="hud-num pointer-events-none absolute right-4 text-[26px] text-peach">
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
          <button type="button" className="hud-btn hud-btn-ghost h-12 px-5 text-[15px]" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={convertedAmount == null}
            className="hud-btn h-12 flex-1 px-6 text-[17px]"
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
