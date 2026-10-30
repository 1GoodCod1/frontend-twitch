import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { depositsApi } from '../api/deposits.api';
import { winnersApi, WinnerStatus, type Winner } from '../api/winners.api';
import { ConfirmDialog } from '../components/streamer-dashboard/ConfirmDialog';
import { btnLaunch, btnQuiet, glassNested, glassPanel, inputDashboard } from '../components/streamer-dashboard/dashboardUi';
import { getErrorMessage } from '../utils/errors';
import {
  caseIn,
  caseOut,
  caseTopups,
  formatMoney,
  parseMoney,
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
  const { t } = useTranslation();
  const [cases, setCases] = useState<DepositCase[]>([]);
  const [winners, setWinners] = useState<Winner[]>([]);
  const [currency, setCurrency] = useState<DepositCurrency>('RUB');
  const [filter, setFilter] = useState<Filter>('all');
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
    winnersApi
      .getAll()
      .then((rows) => {
        if (!cancelled) setWinners(rows);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [t]);

  const knownSites = useMemo(() => {
    const names = new Set<string>();
    for (const item of cases) {
      if (item.site.trim()) names.add(item.site.trim());
    }
    return [...names];
  }, [cases]);

  const visible = useMemo(() => {
    return cases.filter((item) => {
      if (item.currency !== currency) return false;
      const put = caseIn(item);
      const out = caseOut(item, countStreamer);
      if (filter === 'sitting') return out < put;
      if (filter === 'plus') return out > put;
      if (filter === 'even') return out > 0 && out === put;
      return true;
    });
  }, [cases, currency, filter, countStreamer]);

  const totals = useMemo(() => {
    let deposit = 0;
    let topups = 0;
    let out = 0;
    for (const item of cases) {
      if (item.currency !== currency) continue;
      deposit += item.deposit;
      topups += caseTopups(item);
      out += caseOut(item, countStreamer);
    }
    const put = deposit + topups;
    return { deposit, topups, put, out, sitting: Math.max(0, put - out), plus: out - put };
  }, [cases, currency, countStreamer]);

  const bySite = useMemo(() => {
    const map = new Map<string, { put: number; out: number }>();
    for (const item of visible) {
      const key = item.site.trim() || t('depositStats.noSite');
      const row = map.get(key) ?? { put: 0, out: 0 };
      row.put += caseIn(item);
      row.out += caseOut(item, countStreamer);
      map.set(key, row);
    }
    return [...map.entries()].sort((a, b) => b[1].put - a[1].put);
  }, [visible, countStreamer, t]);

  const maxSite = bySite.reduce((max, [, row]) => Math.max(max, row.put), 0);

  const covered = useMemo(() => new Set(cases.map((item) => item.winnerId).filter(Boolean)), [cases]);
  const openWinners = useMemo(
    () =>
      winners
        .filter((winner) => winner.status === WinnerStatus.WON && !covered.has(winner.id))
        .slice(0, 8),
    [winners, covered],
  );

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
      setCurrency(draft.currency);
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

        <div className="flex flex-wrap items-center gap-2">
          {(['RUB', 'USD'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                currency === code ? 'bg-peach text-dusk' : 'bg-mist/[0.05] text-haze hover:text-mist'
              }`}
            >
              {code === 'RUB' ? t('depositStats.rub') : t('depositStats.usd')}
            </button>
          ))}
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-haze">
            <input
              type="checkbox"
              checked={countStreamer}
              onChange={(e) => setCountStreamer(e.target.checked)}
              className="h-4 w-4 accent-[#53fc18]"
            />
            {t('depositStats.countStreamer')}
          </label>
        </div>

        <div className={`${glassPanel} grid grid-cols-2 gap-px overflow-hidden bg-mist/[0.06] sm:grid-cols-3 lg:grid-cols-6`}>
          <Stat label={t('depositStats.deposited')} value={formatMoney(totals.deposit, currency)} />
          <Stat label={t('depositStats.topups')} value={formatMoney(totals.topups, currency)} />
          <Stat label={t('depositStats.putIn')} value={formatMoney(totals.put, currency)} />
          <Stat label={t('depositStats.takenOut')} value={formatMoney(totals.out, currency)} />
          <Stat label={t('depositStats.sitting')} value={formatMoney(totals.sitting, currency)} />
          <Stat
            label={t('depositStats.plus')}
            value={formatMoney(totals.plus, currency)}
            tone={totals.plus > 0 ? 'mint' : totals.plus < 0 ? 'rose' : 'mist'}
          />
        </div>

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

        {bySite.length > 0 && (
          <section className={`${glassPanel} p-5`}>
            <h2 className="mb-4 text-sm font-medium text-haze">{t('depositStats.bySite')}</h2>
            <div className="flex flex-col gap-3">
              {bySite.map(([site, row]) => (
                <div key={site}>
                  <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate text-mist">{site}</span>
                    <span className="shrink-0 font-num tabular-nums text-haze">
                      {formatMoney(row.out, currency)} / {formatMoney(row.put, currency)}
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

        {openWinners.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-haze">{t('depositStats.open')}</h2>
            <div className="flex flex-wrap gap-2">
              {openWinners.map((winner) => (
                <button
                  key={winner.id}
                  type="button"
                  className={`${btnQuiet} px-3 py-1.5`}
                  onClick={() => setWizard({ nick: winner.twitchUsername, winnerId: winner.id })}
                >
                  {winner.twitchUsername}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-haze">{t('depositStats.records')}</h2>
          {visible.length === 0 ? (
            <p className={`${glassNested} px-5 py-10 text-center text-sm text-shade`}>{t('depositStats.empty')}</p>
          ) : (
            visible.map((item) => {
              const put = caseIn(item);
              const out = caseOut(item, countStreamer);
              const who = statusLabel(item, countStreamer, t);
              return (
                <article key={item.id} className={`${glassNested} flex flex-col gap-3 p-4 sm:flex-row sm:items-center`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-medium text-mist">{item.nick || '—'}</p>
                    <p className="mt-0.5 truncate text-sm text-shade">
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

function statusLabel(item: DepositCase, countStreamer: boolean, t: (key: string) => string): string {
  const out = caseOut(item, countStreamer);
  if (out <= 0) return t('depositStats.still');
  const winners = item.withdrawals.some((row) => row.who === 'winner');
  const streamer = countStreamer && item.withdrawals.some((row) => row.who === 'streamer');
  if (winners && streamer) return t('depositStats.bothOut');
  if (streamer) return t('depositStats.streamerOut');
  return t('depositStats.winnerOut');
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
