import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import type { Winner } from '../../api/winners.api';
import { depositsApi } from '../../api/deposits.api';
import { PayoutSummary } from './PayoutSummary';
import { DepositWizard, FollowUp, type Draft } from '../../pages/DepositStatsPage';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { caseOut, caseTopups, formatMoney, notifyDepositsChanged, subscribeDepositsChanged, type DepositCase } from '../../utils/depositLedger';
import { getErrorMessage } from '../../utils/errors';
import { hudSound } from '../../utils/hudSound';
import { depositForGiveaway, findSiteByName, siteForGiveaway, useSitesStore } from '../../store/sitesStore';
import { SiteLogo } from '../sites/SiteLogo';


/** Колонки ленты: ник | деп | додеп | вывод | действие */
// Фиксированные колонки сумм: шапка и строки — разные гриды, auto их бы разъехало
const railGrid = 'grid-cols-[minmax(0,1fr)_4.75rem_4.75rem_4.75rem_1.75rem] gap-x-2';
type Follow = { kind: 'topup' | 'withdraw'; item: DepositCase };

interface WinnersPayoutRailProps {
  winners: Winner[];
  loading: boolean;
  onOpenWinner: (winner: Winner) => void;
}

/**
 * Дела победителя — по одному на сайт (не зашло на первом — стример заводит второй, третий).
 * Сначала привязанные по winnerId, потом непривязанные с тем же ником. Порядок — как заводили.
 */
function linkCases(winners: Winner[], cases: DepositCase[]): Map<string, DepositCase[]> {
  const byWinner = new Map<string, DepositCase[]>();
  const byNick = new Map<string, DepositCase[]>();
  const sorted = [...cases].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const item of sorted) {
    if (item.winnerId) {
      const list = byWinner.get(item.winnerId) ?? [];
      list.push(item);
      byWinner.set(item.winnerId, list);
    } else {
      const key = item.nick.trim().toLowerCase();
      if (!key) continue;
      const list = byNick.get(key) ?? [];
      list.push(item);
      byNick.set(key, list);
    }
  }
  const result = new Map<string, DepositCase[]>();
  const usedNick = new Set<string>();
  for (const w of winners) {
    const direct = byWinner.get(w.id);
    if (direct?.length) {
      result.set(w.id, direct);
      continue;
    }
    const key = w.twitchUsername.toLowerCase();
    const loose = byNick.get(key);
    if (loose?.length && !usedNick.has(key)) {
      usedNick.add(key);
      result.set(w.id, loose);
    }
  }
  return result;
}

/** Суммы строки победителя по всем его сайтам — в валюте последнего дела. */
function rowSums(list: DepositCase[]) {
  const currency = list[list.length - 1]?.currency ?? 'RUB';
  const same = list.filter((c) => c.currency === currency);
  return {
    currency,
    deposit: same.reduce((a, c) => a + c.deposit, 0),
    topups: same.reduce((a, c) => a + caseTopups(c), 0),
    out: same.reduce((a, c) => a + caseOut(c, true), 0),
    otherCurrency: same.length !== list.length,
  };
}

function sitesWord(n: number): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'сайт';
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'сайта';
  return 'сайтов';
}

function Avatar({ winner }: { winner: Winner }) {
  const src = getTwitchAvatarUrl(winner.user?.twitchAvatar, 70);
  return (
    <span className="hud-cut-sm relative block h-8 w-8 shrink-0 bg-[var(--hud-bg-3)]">
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <span className="hud-num grid h-full w-full place-items-center text-base text-haze">
          {winner.twitchUsername.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  );
}

export function WinnersPayoutRail({ winners, loading, onOpenWinner }: WinnersPayoutRailProps) {
  const { t } = useTranslation();
  const [cases, setCases] = useState<DepositCase[]>([]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [wizardFor, setWizardFor] = useState<Winner | null>(null);
  const [follow, setFollow] = useState<Follow | null>(null);
  const mySites = useSitesStore((s) => s.sites);
  const loadMySites = useSitesStore((s) => s.load);
  // Без этого логотипы сайтов были буквами, пока список не загрузит другой экран
  useEffect(() => {
    void loadMySites();
  }, [loadMySites]);

  const reload = useCallback(() => {
    void depositsApi
      .list()
      .then((rows) => setCases(Array.isArray(rows) ? rows : []))
      .catch(() => {});
  }, []);

  const winnerKey = winners.map((w) => w.id).join('|');
  useEffect(() => {
    reload();
  }, [reload, winnerKey]);

  useEffect(() => subscribeDepositsChanged(reload), [reload]);

  useEffect(() => {
    const onFocus = () => reload();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [reload]);

  const links = useMemo(() => linkCases(winners, cases), [winners, cases]);
  const sites = useMemo(() => [...new Set(cases.map((c) => c.site.trim()).filter(Boolean))], [cases]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? winners.filter((w) => w.twitchUsername.toLowerCase().includes(q)) : winners;
  }, [winners, query]);

  const saveWizard = async (draft: Draft) => {
    if (!wizardFor) return;
    try {
      const created = await depositsApi.create({
        winnerId: wizardFor.id,
        nick: draft.nick.trim() || wizardFor.twitchUsername,
        site: draft.site.trim(),
        currency: draft.currency,
        deposit: draft.deposit,
        topups: draft.topups.map((amount) => ({ amount })),
        withdrawals: draft.withdrawals,
        note: draft.note.trim(),
      });
      setCases((prev) => [created, ...prev]);
      setWizardFor(null);
      notifyDepositsChanged();
      hudSound.cash();
      toast.success(t('hud.saved'));
    } catch (error) {
      hudSound.deny();
      toast.error(getErrorMessage(error, t('depositStats.saveError')));
    }
  };

  const applyFollow = (amount: number) => {
    if (!follow) return;
    const { item, kind } = follow;
    const body = kind === 'topup' ? { addTopup: amount } : { addWithdrawal: { amount, who: 'winner' as const } };
    void depositsApi
      .patch(item.id, body)
      .then((next) => {
        setCases((prev) => prev.map((c) => (c.id === next.id ? next : c)));
        notifyDepositsChanged();
        hudSound.cash();
      })
      .catch((error) => {
        hudSound.deny();
        toast.error(getErrorMessage(error, t('depositStats.saveError')));
      })
      .finally(() => setFollow(null));
  };

  return (
    <aside className="hud-panel flex h-full min-h-0 min-w-0 flex-col">
      <div className="hud-head shrink-0">
        <h2 className="hud-title text-[17px]">
          {t('hud.railTitle')} <span className="text-peach">·</span>{' '}
          <span className="text-haze">{t('hud.railSub')}</span>
        </h2>
        <Link to="/streamer/winners" className="hud-label ml-auto transition-colors hover:text-peach">
          {t('hud.all')} →
        </Link>
      </div>

      {/* Сводка по деньгам */}
      <PayoutSummary winners={winners} links={links} />

      {/* Поиск */}
      <div className="shrink-0 border-b border-[var(--hud-line)] px-3 py-2.5">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('hud.search')}
          className="hud-input h-8 w-full text-[13px]"
          aria-label={t('hud.search')}
        />
      </div>

      {/* Лента */}
      <div className="vl-scroll min-h-0 flex-1 overflow-y-auto bg-[var(--hud-bg-solid)] rounded-xl">
        {loading && winners.length === 0 ? (
          <p className="hud-label px-4 py-6">{t('common.loading')}</p>
        ) : visible.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="hud-title text-base text-haze">
              {winners.length === 0 ? t('hud.empty') : t('hud.emptyFilter')}
            </p>
          </div>
        ) : (
          <>
            <div
              className={`sticky top-0 z-10 grid ${railGrid} items-center border-b border-[var(--hud-line)] bg-[var(--hud-bg-head)] px-3 py-2`}
            >
              <span className="hud-label">{t('hud.colNick')}</span>
              <span className="hud-label text-right">{t('hud.colDep')}</span>
              <span className="hud-label text-right">{t('hud.colTopup')}</span>
              <span className="hud-label text-right">{t('hud.colOut')}</span>
              <span />
            </div>
            <ul>
              {visible.map((winner, index) => {
                const list = links.get(winner.id) ?? [];
                const has = list.length > 0;
                const sum = rowSums(list);
                const siteNames = [...new Set(list.map((c) => c.site.trim()).filter(Boolean))];
                const open = openId === winner.id;
                const cell = (v: number, tone: string) =>
                  has && v > 0 ? (
                    <span className={`hud-num block whitespace-nowrap text-right text-[14px] ${tone}`}>{formatMoney(v, sum.currency)}</span>
                  ) : (
                    <span className="hud-num block text-right text-[14px] text-shade/60">—</span>
                  );
                return (
                  <li
                    key={winner.id}
                    className="hud-in border-b border-[var(--hud-line)]"
                    style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }}
                  >
                    <div
                      className={`relative grid ${railGrid} items-center px-3 py-2 transition-colors ${
                        open ? 'bg-[rgba(var(--stv-accent-rgb),0.1)]' : 'hover:bg-[var(--hud-bg-2)]'
                      }`}
                    >
                      {open && <span className="absolute inset-y-0 left-0 w-[3px] bg-peach rounded-full" aria-hidden />}
                      <button
                        type="button"
                        onClick={() => {
                          setOpenId(open ? null : winner.id);
                          hudSound.click();
                        }}
                        aria-expanded={open}
                        className="flex min-w-0 items-center gap-2 text-left"
                      >
                        <Avatar winner={winner} />
                        <span className="min-w-0">
                          <span className="block truncate text-[14px] font-bold text-mist" title={winner.twitchUsername}>{winner.twitchUsername}</span>
                          {list.length === 1 && siteNames.length === 1 ? (
                            <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-haze">
                              <SiteLogo site={findSiteByName(mySites, siteNames[0])} name={siteNames[0]} size={14} className="rounded-[4px]" />
                              <span className="truncate">{siteNames[0]}</span>
                            </span>
                          ) : list.length > 1 ? (
                            <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-haze" title={siteNames.join(', ')}>
                              <span className="flex -space-x-1">
                                {siteNames.slice(0, 3).map((name) => (
                                  <span key={name} className="rounded-full ring-2 ring-[var(--hud-bg-solid)]">
                                    <SiteLogo site={findSiteByName(mySites, name)} name={name} size={14} className="rounded-[4px]" />
                                  </span>
                                ))}
                              </span>
                              <span className="truncate">
                                {list.length} {sitesWord(list.length)}
                              </span>
                            </span>
                          ) : null}
                        </span>
                      </button>
                      <span className="text-right">{cell(sum.deposit, 'text-mist')}</span>
                      <span className="text-right">{cell(sum.topups, 'text-lilac')}</span>
                      <span className="text-right">{cell(sum.out, 'text-[var(--hud-win)]')}</span>
                      <span className="flex justify-end">
                        {has ? (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenId(open ? null : winner.id);
                              hudSound.click();
                            }}
                            className="hud-btn hud-btn-ghost h-7 w-7 px-0 text-[11px]"
                            aria-label={t('hud.actions')}
                            title={t('hud.actions')}
                          >
                            {open ? '▴' : '▾'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setWizardFor(winner)}
                            className="hud-btn h-7 w-7 px-0 text-[16px]"
                            aria-label={t('hud.record')}
                            title={t('hud.record')}
                          >
                            +
                          </button>
                        )}
                      </span>
                    </div>

                    {open && (
                      <div className="flex flex-col gap-1.5 border-t border-[var(--hud-line)] bg-[var(--hud-bg-2)] px-3 py-2.5">
                        {/* По сайту на карточку: свой деп, додеп, вывод и свои кнопки */}
                        {list.map((item, i) => {
                          const top = caseTopups(item);
                          const got = caseOut(item, true);
                          return (
                            <div key={item.id} className="rounded-lg bg-[var(--hud-bg-solid)] px-2.5 py-2">
                              <div className="flex min-w-0 items-center gap-2 text-[12px]">
                                {list.length > 1 && <span className="font-num text-[11px] text-shade">{i + 1}</span>}
                                {item.site ? (
                                  <SiteLogo site={findSiteByName(mySites, item.site)} name={item.site} size={14} />
                                ) : null}
                                <span className="min-w-0 truncate font-semibold text-mist">{item.site || t('depositStats.noSite')}</span>
                                <span className="ml-auto shrink-0 whitespace-nowrap font-num text-haze">
                                  {formatMoney(item.deposit, item.currency)}
                                  {top > 0 && <span className="text-lilac"> +{formatMoney(top, item.currency)}</span>}
                                  {' → '}
                                  <span className={got > 0 ? 'text-[var(--hud-win)]' : 'text-shade'}>{formatMoney(got, item.currency)}</span>
                                </span>
                              </div>
                              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  className="hud-btn hud-btn-ghost h-7 text-[11px]"
                                  onClick={() => setFollow({ kind: 'topup', item })}
                                >
                                  + {t('hud.topup')}
                                </button>
                                <button
                                  type="button"
                                  className="hud-btn h-7 text-[11px]"
                                  onClick={() => setFollow({ kind: 'withdraw', item })}
                                >
                                  + {t('hud.withdraw')}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            className={`hud-btn h-8 text-[12px] ${has ? 'hud-btn-ghost' : ''}`}
                            onClick={() => setWizardFor(winner)}
                          >
                            {has ? '+ Ещё сайт' : t('hud.record')}
                          </button>
                          <button
                            type="button"
                            className="hud-btn hud-btn-ghost h-8 text-[12px]"
                            onClick={() => onOpenWinner(winner)}
                          >
                            {t('hud.profile')}
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <Link
        to="/streamer/deposits"
        className="hud-label flex h-10 shrink-0 items-center justify-center gap-2 border-t border-[var(--hud-line)] transition-colors hover:bg-[var(--hud-bg-2)] hover:text-peach"
      >
        {t('hud.openLedger')} →
      </Link>

      {wizardFor && (
        <DepositWizard
          sites={sites}
          seed={{
            nick: wizardFor.twitchUsername,
            winnerId: wizardFor.id,
            // Сайт розыгрыша — только если на нём у победителя ещё нет дела; для «ещё сайта» выбирают другой
            site: (() => {
              const def = siteForGiveaway(wizardFor.giveawayId);
              const used = (links.get(wizardFor.id) ?? []).map((c) => c.site.trim().toLowerCase());
              return def && !used.includes(def.trim().toLowerCase()) ? def : '';
            })(),
            deposit: depositForGiveaway(wizardFor.giveawayId)?.amount,
            currency: depositForGiveaway(wizardFor.giveawayId)?.currency,
          }}
          onClose={() => setWizardFor(null)}
          onSave={saveWizard}
        />
      )}

      {follow && (
        <FollowUp
          kind={follow.kind}
          currency={follow.item.currency}
          onClose={() => setFollow(null)}
          onAmount={applyFollow}
        />
      )}
    </aside>
  );
}
