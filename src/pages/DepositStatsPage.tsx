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
  inSpan,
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

type Filter = 'all' | 'sitting' | 'plus' | 'even';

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
  const [countStreamer, setCountStreamer] = useState(true);
  const [wizard, setWizard] = useState<{ nick: string; winnerId: string | null } | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [follow, setFollow] = useState<
    | null
    | { caseId: string; kind: 'topup' }
    | { caseId: string; kind: 'withdraw'; who: WithdrawWho | null }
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
      const out = rangedOut(item, countStreamer, span.from, span.to);
      if ((span.from || span.to) && put === 0 && out === 0) return false;
      if (filter === 'sitting') return out < put;
      if (filter === 'plus') return out > put;
      if (filter === 'even') return out > 0 && out === put;
      return true;
    });
  }, [cases, filter, countStreamer, span]);

  const totals = useMemo(() => {
    let deposit = 0;
    let topups = 0;
    let out = 0;
    for (const item of cases) {
      if (item.currency === 'USD' && usdRate <= 0) continue;
      deposit += toRub(rangedDeposit(item, span.from, span.to), item.currency, usdRate);
      topups += toRub(rangedTopups(item, span.from, span.to), item.currency, usdRate);
      out += toRub(rangedOut(item, countStreamer, span.from, span.to), item.currency, usdRate);
    }
    const put = deposit + topups;
    return { deposit, topups, put, out, sitting: Math.max(0, put - out), plus: out - put };
  }, [cases, usdRate, countStreamer, span]);

  const bySite = useMemo(() => {
    const map = new Map<string, { put: number; out: number }>();
    for (const item of visible) {
      if (item.currency === 'USD' && usdRate <= 0) continue;
      const key = item.site.trim() || t('depositStats.noSite');
      const row = map.get(key) ?? { put: 0, out: 0 };
      row.put += toRub(rangedIn(item, span.from, span.to), item.currency, usdRate);
      row.out += toRub(rangedOut(item, countStreamer, span.from, span.to), item.currency, usdRate);
      map.set(key, row);
    }
    return [...map.entries()].sort((a, b) => b[1].put - a[1].put);
  }, [visible, countStreamer, usdRate, span, t]);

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
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-wrap items-center justify-between gap-3 lg:col-span-12">
          <h1 className="vl-display text-3xl font-semibold text-mist">{t('depositStats.title')}</h1>
          <button type="button" onClick={() => setWizard({ nick: '', winnerId: null })} className={`${btnLaunch} !w-auto px-6`}>
            {t('depositStats.add')}
          </button>
        </div>

        <div className={`${glassPanel} grid grid-cols-2 gap-px overflow-hidden bg-line/60 sm:grid-cols-3 lg:col-span-12 lg:grid-cols-6`}>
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

        <aside className={`${glassPanel} flex flex-col gap-5 p-4 lg:col-span-4`}>
          <div className="flex flex-col gap-3">
            {hasUsd && (
              <label className="flex items-center gap-2 text-sm text-haze">
                <span className="shrink-0">{t('depositStats.rate')}</span>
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
                  className="w-full rounded-md border border-line bg-veil/70 px-3 py-2 font-num text-sm text-mist outline-none"
                />
                <span>₽</span>
              </label>
            )}
            <label className="flex cursor-pointer items-center gap-2 text-sm text-haze">
              <input
                type="checkbox"
                checked={countStreamer}
                onChange={(e) => setCountStreamer(e.target.checked)}
                className="h-4 w-4 accent-[#3b82f6]"
              />
              {t('depositStats.countStreamer')}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['all', 'depositStats.filterAll'],
                ['sitting', 'depositStats.filterSitting'],
                ['plus', 'depositStats.filterPlus'],
                ['even', 'depositStats.filterEven'],
              ] as const
            ).map(([id, key]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-md px-3 py-2 text-sm ${
                  filter === id ? 'bg-kick text-white' : 'bg-veil/70 text-shade hover:text-mist'
                }`}
              >
                {t(key)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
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
                  className={`rounded-md px-3 py-2 text-sm ${
                    active ? 'bg-kick text-white' : 'bg-veil/70 text-shade hover:text-mist'
                  }`}
                >
                  {t(key)}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-2">
            <label className="flex items-center justify-between gap-2 text-sm text-haze">
              <span>{t('depositStats.from')}</span>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="rounded-md border border-line bg-veil/70 px-3 py-1.5 font-num text-sm text-mist outline-none [color-scheme:dark]"
              />
            </label>
            <label className="flex items-center justify-between gap-2 text-sm text-haze">
              <span>{t('depositStats.to')}</span>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="rounded-md border border-line bg-veil/70 px-3 py-1.5 font-num text-sm text-mist outline-none [color-scheme:dark]"
              />
            </label>
          </div>
          {hasUsd && usdRate <= 0 && <p className="text-sm text-shade">{t('depositStats.rateMissing')}</p>}
        </aside>

        <section className={`${glassPanel} flex flex-col p-5 lg:col-span-8`}>
          <h2 className="mb-4 text-sm font-medium text-haze">{t('depositStats.bySite')}</h2>
          {bySite.length === 0 ? (
            <p className="flex flex-1 items-center justify-center text-sm text-shade">{t('depositStats.empty')}</p>
          ) : (
            <div className="flex flex-col gap-4">
              {bySite.map(([site, row]) => (
                <div key={site}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium text-mist">{site}</span>
                    <span className="shrink-0 font-num tabular-nums text-haze">
                      {formatMoney(row.out, 'RUB')} / {formatMoney(row.put, 'RUB')}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-md bg-mist/10">
                    <div
                      className="h-full rounded-md bg-peach"
                      style={{ width: `${maxSite > 0 ? Math.max(6, (row.put / maxSite) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3 lg:col-span-12">
          <h2 className="text-sm font-medium text-haze">{t('depositStats.records')}</h2>
          {visible.length === 0 ? (
            <p className={`${glassNested} px-5 py-10 text-center text-sm text-shade`}>
              {cases.length > 0 ? t('depositStats.emptyPeriod') : t('depositStats.empty')}
            </p>
          ) : (
            visible.map((item) => {
              const put = rangedIn(item, span.from, span.to);
              const out = rangedOut(item, countStreamer, span.from, span.to);
              const who = statusLabel(item, countStreamer, span.from, span.to, t);
              const when = format(new Date(item.createdAt), 'd MMM yyyy', { locale: dfLocale });
              return (
                <article key={item.id} className={`${glassNested} flex flex-col gap-3 p-4 sm:flex-row sm:items-center`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-medium text-mist">{item.nick || '—'}</p>
                    <p className="mt-0.5 truncate text-sm text-shade">
                      {when}
                      {' · '}
                      {item.site || t('depositStats.noSite')}
                      {' · '}
                      {who}
                    </p>
                    {item.note && <p className="mt-1 text-sm text-haze">{item.note}</p>}
                  </div>
                  <div className="font-num text-sm tabular-nums text-haze sm:text-right">
                    <div>{formatMoney(put, item.currency)}</div>
                    <div className={out > put ? 'text-mint' : 'text-mist'}>{formatMoney(out, item.currency)}</div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={`${btnQuiet} px-3 py-1.5`} onClick={() => setFollow({ caseId: item.id, kind: 'topup' })}>
                      {t('depositStats.addTopup')}
                    </button>
                    <button
                      type="button"
                      className={`${btnQuiet} px-3 py-1.5`}
                      onClick={() => setFollow({ caseId: item.id, kind: 'withdraw', who: null })}
                    >
                      {t('depositStats.addWithdraw')}
                    </button>
                    <button type="button" className={`${btnQuiet} px-3 py-1.5 text-rose`} onClick={() => setDeleteId(item.id)}>
                      {t('depositStats.delete')}
                    </button>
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
          who={follow.kind === 'withdraw' ? follow.who : null}
          onWho={(who) => setFollow({ ...follow, kind: 'withdraw', who })}
          onClose={() => setFollow(null)}
          onAmount={(amount) => {
            const body =
              follow.kind === 'topup'
                ? { addTopup: amount }
                : follow.who
                  ? { addWithdrawal: { amount, who: follow.who } }
                  : null;
            if (!body) return;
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

function statusLabel(
  item: DepositCase,
  countStreamer: boolean,
  from: string,
  to: string,
  t: (key: string) => string,
): string {
  const out = rangedOut(item, countStreamer, from, to);
  if (out <= 0) return t('depositStats.still');
  const rows = item.withdrawals.filter((row) => inSpan(row.at || item.createdAt, from, to));
  const winners = rows.some((row) => row.who === 'winner');
  const streamer = countStreamer && rows.some((row) => row.who === 'streamer');
  if (winners && streamer) return t('depositStats.bothOut');
  if (streamer) return t('depositStats.streamerOut');
  return t('depositStats.winnerOut');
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
    <div className="bg-plum px-4 py-4">
      <div className="text-[11px] uppercase tracking-[0.14em] text-shade">{label}</div>
      <div className={`mt-1 font-num text-lg tabular-nums ${color}`}>{value}</div>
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
  const [withdrawWho, setWithdrawWho] = useState<WithdrawWho>('winner');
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
    setDraft({ ...draft, withdrawals: [...draft.withdrawals, { amount: withdrawAmount, who: withdrawWho }] });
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
                    {formatMoney(row.amount, draft.currency)} · {row.who === 'winner' ? t('depositStats.whoWinner') : t('depositStats.whoStreamer')}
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
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setWithdrawWho('winner')}
                  className={`rounded-lg border px-3 py-2 text-sm ${withdrawWho === 'winner' ? 'border-kick bg-kick-soft text-mist' : 'border-line text-haze'}`}
                >
                  {t('depositStats.whoWinner')}
                </button>
                <button
                  type="button"
                  onClick={() => setWithdrawWho('streamer')}
                  className={`rounded-lg border px-3 py-2 text-sm ${withdrawWho === 'streamer' ? 'border-kick bg-kick-soft text-mist' : 'border-line text-haze'}`}
                >
                  {t('depositStats.whoStreamer')}
                </button>
              </div>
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

function Choice({ yes, no, onYes, onNo }: { yes: string; no: string; onYes: () => void; onNo: () => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" onClick={onYes} className="rounded-2xl bg-peach px-4 py-6 text-base font-semibold text-dusk">
        {yes}
      </button>
      <button type="button" onClick={onNo} className="rounded-2xl border border-mist/10 px-4 py-6 text-base font-medium text-haze">
        {no}
      </button>
    </div>
  );
}

export function FollowUp({
  kind,
  who,
  onWho,
  onAmount,
  onClose,
}: {
  kind: 'topup' | 'withdraw';
  who: WithdrawWho | null;
  onWho: (who: WithdrawWho) => void;
  onAmount: (amount: number) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const amount = parseMoney(text);
  const askWho = kind === 'withdraw' && !who;

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/45 p-4" onClick={onClose}>
      <div className={`${glassPanel} w-full max-w-xl p-8`} onClick={(e) => e.stopPropagation()}>
        <p className="vl-display text-3xl font-semibold text-mist">
          {askWho ? t('depositStats.whoQ') : kind === 'topup' ? t('depositStats.topupAmountQ') : t('depositStats.withdrawAmountQ')}
        </p>
        <div className="mt-6">
          {askWho ? (
            <Choice yes={t('depositStats.whoWinner')} no={t('depositStats.whoStreamer')} onYes={() => onWho('winner')} onNo={() => onWho('streamer')} />
          ) : (
            <input
              autoFocus
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('depositStats.amountPh')}
              className={`${inputDashboard} font-num text-2xl`}
            />
          )}
        </div>
        <div className="mt-6 flex justify-between">
          <button type="button" className={`${btnQuiet} px-4 py-2`} onClick={onClose}>
            {t('common.cancel')}
          </button>
          {!askWho && (
            <button type="button" disabled={amount == null} className={`${btnLaunch} w-auto px-5`} onClick={() => amount != null && onAmount(amount)}>
              {t('depositStats.save')}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
