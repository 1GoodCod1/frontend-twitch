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

type WizardStep =
  | 'nick'
  | 'site'
  | 'currency'
  | 'deposit'
  | 'topupAsk'
  | 'topupAmount'
  | 'withdrawAsk'
  | 'who'
  | 'withdrawAmount'
  | 'summary';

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
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="vl-display text-3xl font-semibold text-mist">{t('depositStats.title')}</h1>
          <button type="button" onClick={() => setWizard({ nick: '', winnerId: null })} className={`${btnLaunch} w-auto px-6`}>
            {t('depositStats.add')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {hasUsd && (
            <label className="flex items-center gap-2 text-sm text-haze">
              <span>{t('depositStats.rate')}</span>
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
                className="w-24 rounded-full bg-mist/[0.05] px-3 py-2 font-num text-sm text-mist outline-none"
              />
              <span>₽</span>
            </label>
          )}
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-haze">
            <input
              type="checkbox"
              checked={countStreamer}
              onChange={(e) => setCountStreamer(e.target.checked)}
              className="h-4 w-4 accent-[#ff3b30]"
            />
            {t('depositStats.countStreamer')}
          </label>
        </div>

        <div className={`${glassPanel} grid grid-cols-2 gap-px overflow-hidden bg-mist/[0.06] sm:grid-cols-3 lg:grid-cols-6`}>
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
        {hasUsd && usdRate <= 0 && <p className="text-sm text-shade">{t('depositStats.rateMissing')}</p>}

        <div className="flex flex-wrap gap-2">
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
              className={`rounded-full px-3 py-1.5 text-sm ${
                filter === id ? 'bg-mist/10 text-mist' : 'text-shade hover:text-haze'
              }`}
            >
              {t(key)}
            </button>
          ))}
        </div>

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
                className={`rounded-full px-3 py-1.5 text-sm ${
                  active ? 'bg-mist/10 text-mist' : 'text-shade hover:text-haze'
                }`}
              >
                {t(key)}
              </button>
            );
          })}
          <label className="flex items-center gap-2 text-sm text-haze">
            <span>{t('depositStats.from')}</span>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-full bg-mist/[0.05] px-3 py-1.5 font-num text-sm text-mist outline-none [color-scheme:dark]"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-haze">
            <span>{t('depositStats.to')}</span>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-full bg-mist/[0.05] px-3 py-1.5 font-num text-sm text-mist outline-none [color-scheme:dark]"
            />
          </label>
        </div>

        {bySite.length > 0 && (
          <section className={`${glassPanel} p-5`}>
            <h2 className="mb-4 text-sm font-medium text-haze">{t('depositStats.bySite')}</h2>
            <div className="flex flex-col gap-3">
              {bySite.map(([site, row]) => (
                <div key={site}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-mist">{site}</span>
                    <span className="shrink-0 font-num tabular-nums text-haze">
                      {formatMoney(row.out, 'RUB')} / {formatMoney(row.put, 'RUB')}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-mist/10">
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

        <section className="flex flex-col gap-3">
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
  const [step, setStep] = useState<WizardStep>(lockedNick ? 'site' : 'nick');
  const [draft, setDraft] = useState<Draft>({
    ...emptyDraft(),
    nick: seed?.nick ?? '',
    winnerId: seed?.winnerId ?? null,
  });
  const [text, setText] = useState('');
  const [pendingWho, setPendingWho] = useState<WithdrawWho>('winner');

  const amount = parseMoney(text);

  const goAmount = (next: WizardStep) => {
    setText('');
    setStep(next);
  };

  const back = () => {
    const order: WizardStep[] = ['nick', 'site', 'currency', 'deposit', 'topupAsk'];
    if (step === 'topupAmount') return setStep('topupAsk');
    if (step === 'withdrawAsk') return setStep('topupAsk');
    if (step === 'who') return setStep('withdrawAsk');
    if (step === 'withdrawAmount') return setStep('who');
    if (step === 'summary') return setStep('withdrawAsk');
    const index = order.indexOf(step);
    if (index <= 0) return;
    if (lockedNick && order[index - 1] === 'nick') return onClose();
    const prev = order[index - 1];
    if (prev === 'nick') setText(draft.nick);
    if (prev === 'site') setText(draft.site);
    setStep(prev);
  };

  return createPortal(
    <div className="vl fixed inset-0 z-[130] flex items-center justify-center bg-dusk/92 p-4" onClick={onClose}>
      <div
        className={`${glassPanel} w-full max-w-md p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="vl-display text-2xl font-semibold text-mist">{questionTitle(step, draft, t)}</p>
        {initialOnly && step === 'deposit' && (
          <p className="mt-2 text-sm text-haze">{t('depositStats.laterHint')}</p>
        )}

        <div className="mt-6">
          {step === 'nick' && (
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('depositStats.nickPh')}
              className={inputDashboard}
            />
          )}
          {step === 'site' && (
            <>
              <input
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t('depositStats.sitePh')}
                className={inputDashboard}
              />
              {sites.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {sites.map((site) => (
                    <button key={site} type="button" className={`${btnQuiet} px-3 py-1.5`} onClick={() => setText(site)}>
                      {site}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {step === 'currency' && (
            <div className="grid grid-cols-2 gap-2">
              {(['RUB', 'USD'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setDraft({ ...draft, currency: code });
                    setStep('deposit');
                  }}
                  className={`rounded-2xl border px-4 py-6 text-base font-medium ${
                    draft.currency === code ? 'border-peach bg-peach/10 text-mist' : 'border-mist/10 text-haze'
                  }`}
                >
                  {code === 'RUB' ? t('depositStats.rub') : t('depositStats.usd')}
                </button>
              ))}
            </div>
          )}
          {(step === 'deposit' || step === 'topupAmount' || step === 'withdrawAmount') && (
            <input
              autoFocus
              inputMode="decimal"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('depositStats.amountPh')}
              className={`${inputDashboard} font-num text-2xl`}
            />
          )}
          {(step === 'topupAsk' || step === 'withdrawAsk') && (
            <Choice
              yes={t('depositStats.yes')}
              no={t('depositStats.no')}
              onYes={() => (step === 'topupAsk' ? goAmount('topupAmount') : setStep('who'))}
              onNo={() => setStep(step === 'topupAsk' ? 'withdrawAsk' : 'summary')}
            />
          )}
          {step === 'who' && (
            <Choice
              yes={t('depositStats.whoWinner')}
              no={t('depositStats.whoStreamer')}
              onYes={() => {
                setPendingWho('winner');
                goAmount('withdrawAmount');
              }}
              onNo={() => {
                setPendingWho('streamer');
                goAmount('withdrawAmount');
              }}
            />
          )}
          {step === 'summary' && (
            <Summary draft={draft} note={draft.note} onNote={(note) => setDraft({ ...draft, note })} />
          )}
        </div>

        <div className="mt-6 flex justify-between gap-3">
          <button
            type="button"
            className={`${btnQuiet} px-4 py-2`}
            onClick={step === 'nick' || (lockedNick && step === 'site') ? onClose : back}
          >
            {step === 'nick' || (lockedNick && step === 'site') ? t('common.cancel') : t('depositStats.back')}
          </button>
          {step !== 'currency' && step !== 'topupAsk' && step !== 'withdrawAsk' && step !== 'who' && (
            <button
              type="button"
              className={`${btnLaunch} w-auto px-5`}
              disabled={needsAmount(step) ? amount == null : step === 'nick' && !text.trim()}
              onClick={() => {
                if (step === 'nick') {
                  setDraft({ ...draft, nick: text.trim() });
                  setText('');
                  setStep('site');
                } else if (step === 'site') {
                  setDraft({ ...draft, site: text.trim() });
                  setText('');
                  setStep('currency');
                } else if (step === 'deposit' && amount != null) {
                  const next = { ...draft, deposit: amount };
                  setDraft(next);
                  setText('');
                  if (initialOnly) onSave(next);
                  else setStep('topupAsk');
                } else if (step === 'topupAmount' && amount != null) {
                  setDraft({ ...draft, topups: [...draft.topups, amount] });
                  setText('');
                  setStep('topupAsk');
                } else if (step === 'withdrawAmount' && amount != null) {
                  setDraft({ ...draft, withdrawals: [...draft.withdrawals, { amount, who: pendingWho }] });
                  setText('');
                  setStep('withdrawAsk');
                } else if (step === 'summary') {
                  onSave(draft);
                }
              }}
            >
              {step === 'summary' || (initialOnly && step === 'deposit') ? t('depositStats.save') : t('depositStats.next')}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

function needsAmount(step: WizardStep): boolean {
  return step === 'deposit' || step === 'topupAmount' || step === 'withdrawAmount';
}

function questionTitle(step: WizardStep, draft: Draft, t: (key: string) => string): string {
  if (step === 'nick') return t('depositStats.nickQ');
  if (step === 'site') return t('depositStats.siteQ');
  if (step === 'currency') return t('depositStats.currencyQ');
  if (step === 'deposit') return t('depositStats.depositQ');
  if (step === 'topupAsk') return draft.topups.length ? t('depositStats.topupMoreQ') : t('depositStats.topupQ');
  if (step === 'topupAmount') return t('depositStats.topupAmountQ');
  if (step === 'withdrawAsk') return draft.withdrawals.length ? t('depositStats.withdrawMoreQ') : t('depositStats.withdrawQ');
  if (step === 'who') return t('depositStats.whoQ');
  if (step === 'withdrawAmount') return t('depositStats.withdrawAmountQ');
  return t('depositStats.summary');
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

function Summary({ draft, note, onNote }: { draft: Draft; note: string; onNote: (note: string) => void }) {
  const { t } = useTranslation();
  const put = draft.deposit + draft.topups.reduce((sum, n) => sum + n, 0);
  const out = draft.withdrawals.reduce((sum, row) => sum + row.amount, 0);
  return (
    <div className="flex flex-col gap-3 text-sm text-haze">
      <p className="text-mist">
        {draft.nick} · {draft.site || '—'}
      </p>
      <p>
        {t('depositStats.putIn')} {formatMoney(put, draft.currency)}
      </p>
      <p>
        {t('depositStats.takenOut')} {formatMoney(out, draft.currency)}
      </p>
      <input
        value={note}
        onChange={(e) => onNote(e.target.value)}
        placeholder={t('depositStats.notePh')}
        className={inputDashboard}
      />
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
    <div className="vl fixed inset-0 z-[130] flex items-center justify-center bg-dusk/92 p-4" onClick={onClose}>
      <div className={`${glassPanel} w-full max-w-md p-6`} onClick={(e) => e.stopPropagation()}>
        <p className="vl-display text-2xl font-semibold text-mist">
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
