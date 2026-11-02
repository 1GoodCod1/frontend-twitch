import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { depositsApi } from '../api/deposits.api';
import { ConfirmDialog } from '../components/streamer-dashboard/ConfirmDialog';
import { btnLaunch, btnQuiet, glassNested, glassPanel, inputDashboard } from '../components/streamer-dashboard/dashboardUi';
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
    <div className="vl-scroll h-full overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h1 className="vl-display text-3xl font-semibold text-mist">{t('depositStats.title')}</h1>
            <span className="font-num text-lg font-semibold tabular-nums text-shade">{cases.length}</span>
          </div>
          <button type="button" onClick={() => setWizard({ nick: '', winnerId: null })} className={`${btnLaunch} !w-auto px-6`}>
            {t('depositStats.add')}
          </button>
        </div>

        {/* 6 стат-карточек как в оригинале */}
        <div className={`${glassPanel} grid grid-cols-2 gap-px overflow-hidden bg-line/60 sm:grid-cols-3 lg:grid-cols-6`}>
          <Stat label={t('depositStats.deposited')} value={formatMoney(totals.deposit, 'RUB')} />
          <Stat label={t('depositStats.topups')} value={formatMoney(totals.topups, 'RUB')} />
          <Stat label={t('depositStats.putIn')} value={formatMoney(totals.put, 'RUB')} />
          <Stat label={t('depositStats.takenOut')} value={formatMoney(totals.out, 'RUB')} />
          <Stat label={t('depositStats.sitting')} value={formatMoney(totals.sitting, 'RUB')} />
          <Stat
            label={t('depositStats.plus')}
            value={formatMoney(totals.plus, 'RUB')}
            tone={totals.plus > 0 ? 'mint' : totals.plus < 0 ? 'rose' : 'mist'}
          />
        </div>

        {/* Панель фильтров и периодов */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Фильтры: Все, В плюсе, В минусе */}
          <div className="flex flex-wrap gap-2">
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
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === id ? 'bg-peach text-white' : 'border border-line/60 bg-veil/60 text-haze hover:text-mist'
                }`}
              >
                {t(key)}
              </button>
            ))}
          </div>

          {/* Периоды и календарь */}
          <div className="flex flex-wrap items-center gap-2">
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
                  className={`rounded-full px-3 py-1 font-num text-xs transition-colors ${
                    active ? 'bg-peach text-white' : 'border border-line/60 bg-veil/60 text-shade hover:text-mist'
                  }`}
                >
                  {t(key)}
                </button>
              );
            })}

            <div className="flex items-center gap-1.5 rounded-full border border-line/60 bg-veil/60 px-3 py-1 font-num text-xs text-haze">
              <input
                type="date"
                value={from}
                aria-label={t('depositStats.from')}
                onChange={(e) => setFrom(e.target.value)}
                className="bg-transparent text-xs text-mist outline-none [color-scheme:dark]"
              />
              <span className="text-shade">—</span>
              <input
                type="date"
                value={to}
                aria-label={t('depositStats.to')}
                onChange={(e) => setTo(e.target.value)}
                className="bg-transparent text-xs text-mist outline-none [color-scheme:dark]"
              />
            </div>
          </div>

          {/* Курс доллара к рублю */}
          {hasUsd && (
            <div className="flex items-center gap-2 text-xs text-haze">
              <span className="font-num uppercase tracking-wider text-shade">{t('depositStats.rate')}</span>
              <span className="flex items-center gap-1 font-num">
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
                  className="w-20 rounded-md border border-line bg-veil/70 px-2 py-1 text-right text-mist outline-none focus:border-peach"
                />
                <span className="text-shade">₽</span>
              </span>
              {usdRate <= 0 && <span className="text-xs text-rose">{t('depositStats.rateMissing')}</span>}
            </div>
          )}
        </div>

        {/* ПО САЙТАМ (сверху записей) */}
        {bySite.length > 0 && (
          <section className={`${glassPanel} p-5`}>
            <h2 className="mb-4 text-sm font-medium text-haze">{t('depositStats.bySite')}</h2>
            <div className="flex flex-col gap-3">
              {bySite.map(([site, row]) => (
                <div key={site}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-mist">{site}</span>
                    <span className="shrink-0 font-num tabular-nums text-haze">
                      <span className={row.out > row.put ? 'text-mint' : 'text-mist'}>
                        {formatMoney(row.out, 'RUB')}
                      </span>
                      <span className="mx-1 text-shade">/</span>
                      {formatMoney(row.put, 'RUB')}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-veil">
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

        {/* ЗАПИСИ (отдельные карточки как в оригинальном прототипе) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-haze">{t('depositStats.records')}</h2>
            <span className="rounded-full border border-line px-2.5 py-0.5 font-num text-xs tabular-nums text-shade">
              {visible.length}
            </span>
          </div>

          {visible.length === 0 ? (
            <p className={`${glassNested} px-5 py-10 text-center text-sm text-shade`}>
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
                  className={`${glassNested} relative group flex flex-col gap-3 p-4 hover:border-line hover:z-30 transition-colors sm:flex-row sm:items-center sm:justify-between`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-base font-medium text-mist">{item.nick || '—'}</span>
                      <span className="rounded-md border border-line-soft bg-veil/70 px-2 py-0.5 font-num text-[11px] text-haze">
                        {item.site || t('depositStats.noSite')}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-shade">
                      {when}
                    </p>
                    {item.note && <p className="mt-1 text-sm text-haze">{item.note}</p>}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end">
                    {/* Суммы и hover-окно деталей додепов */}
                    <div className="relative group/dep font-num text-sm tabular-nums sm:text-right">
                      <div className="flex items-center gap-1.5 cursor-pointer sm:justify-end">
                        <span className="text-xs text-shade hover:text-mist transition-colors">
                          {formatMoney(put, item.currency)}
                        </span>
                        {hasTopups && (
                          <span className="inline-flex items-center rounded bg-kick/15 px-1.5 py-0.5 font-num text-[10px] font-semibold text-lilac hover:bg-kick/25 transition-colors">
                            +{item.topups.length} {item.topups.length === 1 ? 'додеп' : 'додепа'}
                          </span>
                        )}
                      </div>
                      <div className={`font-semibold ${out > put ? 'text-mint' : out < put ? 'text-rose' : 'text-mist'}`}>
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
                        className={`${btnQuiet} px-3 py-1.5 text-xs`}
                        onClick={() => setFollow({ caseId: item.id, kind: 'topup', currency: item.currency })}
                      >
                        {t('depositStats.addTopup')}
                      </button>
                      <button
                        type="button"
                        className={`${btnQuiet} px-3 py-1.5 text-xs`}
                        onClick={() => setFollow({ caseId: item.id, kind: 'withdraw', currency: item.currency })}
                      >
                        {t('depositStats.addWithdraw')}
                      </button>
                      <button
                        type="button"
                        className={`${btnQuiet} px-3 py-1.5 text-xs text-rose hover:border-rose/40 hover:bg-rose/10`}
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

function Stat({ label, value, tone = 'mist' }: { label: string; value: string; tone?: 'mist' | 'mint' | 'rose' }) {
  const color = tone === 'mint' ? 'text-mint' : tone === 'rose' ? 'text-rose' : 'text-mist';
  return (
    <div className="flex flex-col gap-1 bg-plum p-4 sm:p-5">
      <span className="truncate font-num text-[11px] uppercase tracking-[0.12em] text-shade">{label}</span>
      <span className={`font-num text-xl sm:text-2xl font-semibold tabular-nums ${color}`}>{value}</span>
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
          <button type="button" className={`${btnQuiet} px-4 py-2`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className={`${btnLaunch} !w-auto px-5`}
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
  currency,
  onAmount,
  onClose,
}: {
  kind: 'topup' | 'withdraw';
  currency: DepositCurrency;
  onAmount: (amount: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const amount = parseMoney(text);
  const symbol = currency === 'RUB' ? '₽' : '$';

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div className={`${glassPanel} w-full max-w-md p-6 sm:p-8`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <p className="vl-display text-2xl font-semibold text-mist">
            {kind === 'topup' ? t('depositStats.topupAmountQ') : t('depositStats.withdrawAmountQ')}
          </p>
          <span className="rounded-md border border-line bg-veil/80 px-2 py-1 font-num text-xs font-semibold text-haze">
            {currency} ({symbol})
          </span>
        </div>

        <div className="relative mt-6 flex items-center">
          <input
            autoFocus
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={currency === 'RUB' ? '1 000' : '100'}
            className={`${inputDashboard} font-num text-2xl pr-10`}
          />
          <span className="pointer-events-none absolute right-4 font-num text-xl font-bold text-shade">
            {symbol}
          </span>
        </div>

        <div className="mt-6 flex justify-between">
          <button type="button" className={`${btnQuiet} px-4 py-2`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            disabled={amount == null}
            className={`${btnLaunch} w-auto px-5`}
            onClick={() => amount != null && onAmount(amount)}
          >
            {t('depositStats.save')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
