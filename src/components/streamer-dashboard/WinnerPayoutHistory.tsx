import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { depositsApi } from '../../api/deposits.api';
import {
  caseIn,
  caseOut,
  caseTopups,
  formatMoney,
  subscribeDepositsChanged,
  type DepositCase,
  type DepositCurrency,
} from '../../utils/depositLedger';

import { SiteLogo } from '../sites/SiteLogo';
import { findSiteByName, useSitesStore } from '../../store/sitesStore';

const SHOWN = 4;

/** «+7 400 ₽», «−$50», «0 ₽» */
function signed(v: number, cur: DepositCurrency): string {
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatMoney(Math.abs(v), cur)}`;
}

/**
 * История выводов зрителя у этого стримера: сколько вложено (деп + додепы), сколько он вывел
 * и итог. Дела берутся по его победам и по нику (заведённые вручную).
 */
export function WinnerPayoutHistory({ twitchUserId, nick }: { twitchUserId?: string | null; nick: string }) {
  const { t, i18n } = useTranslation();
  const [cases, setCases] = useState<DepositCase[] | null>(null);
  const [open, setOpen] = useState(false);
  const mySites = useSitesStore((s) => s.sites);
  const loadMySites = useSitesStore((s) => s.load);
  useEffect(() => {
    void loadMySites();
  }, [loadMySites]);

  useEffect(() => {
    const id = twitchUserId || nick;
    if (!id) return;
    let cancel = false;
    const load = () =>
      void depositsApi
        .byViewer(id, nick)
        .then((rows) => !cancel && setCases(rows))
        .catch(() => !cancel && setCases([]));
    load();
    // Дело изменили в «Выводах» — обновляем сразу
    const off = subscribeDepositsChanged(load);
    return () => {
      cancel = true;
      off();
    };
  }, [twitchUserId, nick]);

  /** Итоги по валютам (обычно одна) */
  const totals = useMemo(() => {
    const map = new Map<DepositCurrency, { in: number; out: number }>();
    for (const c of cases ?? []) {
      const row = map.get(c.currency) ?? { in: 0, out: 0 };
      row.in += caseIn(c);
      row.out += caseOut(c, false);
      map.set(c.currency, row);
    }
    return [...map.entries()];
  }, [cases]);

  if (cases === null) return null;

  const dateFmt = new Intl.DateTimeFormat(i18n.language, {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
  const money = (list: [DepositCurrency, number][]) => list.map(([cur, v]) => formatMoney(v, cur)).join(' · ');
  const net = totals.map(([cur, v]) => [cur, v.out - v.in] as [DepositCurrency, number]);
  const netSign = net.reduce((s, [, v]) => s + Math.sign(v), 0);
  const visible = open ? cases : cases.slice(0, SHOWN);

  return (
    <section>
      <h3 className="hud-label mb-2.5">{t('winnerInfoModal.payoutsTitle')}</h3>
      {cases.length === 0 ? (
        <p className="rounded-xl bg-[var(--hud-bg-3)] px-4 py-3 text-[13px] text-shade">{t('winnerInfoModal.payoutsNone')}</p>
      ) : (
        <div className="overflow-hidden rounded-xl bg-[var(--hud-bg-3)]">
          {/* Итоги одной строкой — только если дел несколько, иначе цифры повторяли бы строку дела */}
          {cases.length > 1 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-white/[0.06] px-4 py-3">
              <Sum label={t('winnerInfoModal.payoutsIn')} value={money(totals.map(([c, v]) => [c, v.in]))} />
              <Sum label={t('winnerInfoModal.payoutsOut')} value={money(totals.map(([c, v]) => [c, v.out]))} />
              <span
                className={`ml-auto font-num text-[17px] font-extrabold tabular-nums ${
                  netSign > 0 ? 'text-[var(--hud-win)]' : netSign < 0 ? 'text-rose' : 'text-mist'
                }`}
                title={t('winnerInfoModal.payoutsNet')}
              >
                {net.map(([cur, v]) => signed(v, cur)).join(' · ') || '—'}
              </span>
            </div>
          )}

          {/* Дела: по одной строке на победу */}
          <ul className="divide-y divide-white/[0.05]">
            {visible.map((c) => {
              const topups = caseTopups(c);
              const out = caseOut(c, false);
              const byStreamer = caseOut(c, true) - out;
              return (
                <li key={c.id} className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 text-[13px] ${cases.length > 1 ? 'py-2' : 'py-3'}`}>
                  <span className="w-[4.2rem] shrink-0 font-num text-[12px] tabular-nums text-shade">
                    {dateFmt.format(new Date(c.createdAt))}
                  </span>
                  <span className="flex w-[8rem] shrink-0 items-center gap-2">
                    {c.site && <SiteLogo site={findSiteByName(mySites, c.site)} name={c.site} size={22} />}
                    <span className="truncate font-bold text-mist">{c.site || '—'}</span>
                  </span>
                  <span className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
                    <Amount label={t('hud.dep')} value={formatMoney(c.deposit, c.currency)} />
                    {topups > 0 && (
                      <Amount
                        label={`${t('depositStats.topups')}${c.topups.length > 1 ? ` ×${c.topups.length}` : ''}`}
                        value={formatMoney(topups, c.currency)}
                        tone="text-lilac"
                      />
                    )}
                    <Amount label={t('hud.out')} value={formatMoney(out, c.currency)} tone={out > 0 ? 'text-[var(--hud-win)]' : 'text-shade'} />
                    {byStreamer > 0 && (
                      <Amount label={t('winnerInfoModal.payoutsStreamer')} value={formatMoney(byStreamer, c.currency)} tone="text-haze" />
                    )}
                  </span>
                </li>
              );
            })}
          </ul>

          {cases.length > SHOWN && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="w-full border-t border-white/[0.06] px-4 py-2 text-left text-[12px] font-semibold text-peach transition-colors hover:bg-white/[0.03]"
            >
              {open ? t('winnerInfoModal.payoutsLess') : t('winnerInfoModal.payoutsMore', { n: cases.length - SHOWN })}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Sum({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="text-[12px] font-semibold text-shade">{label}</span>
      <span className="font-num text-[14px] font-bold tabular-nums text-mist">{value || '—'}</span>
    </span>
  );
}

function Amount({ label, value, tone = 'text-mist' }: { label: string; value: string; tone?: string }) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-lg bg-white/[0.05] px-2.5 py-1">
      <span className="text-[11px] font-semibold text-shade">{label}</span>
      <span className={`font-num text-[13px] font-bold tabular-nums ${tone}`}>{value}</span>
    </span>
  );
}
