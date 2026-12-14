import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { depositsApi } from '../../api/deposits.api';
import { DepositWizard, FollowUp, type Draft } from '../../pages/DepositStatsPage';
import { getErrorMessage } from '../../utils/errors';
import { depositForGiveaway, siteForGiveaway } from '../../store/sitesStore';
import { formatMoney, notifyDepositsChanged, type DepositCase, type WithdrawWho } from '../../utils/depositLedger';

export interface StatsWinner {
  id: string;
  nick: string;
}

export function WinnerStatsPrompt({
  winners,
  hiddenWinnerId,
  giveawayId,
}: {
  winners: StatsWinner[];
  hiddenWinnerId: string | null;
  /** Чтобы мастер депа сразу подставил сайт розыгрыша */
  giveawayId?: string;
}) {
  const { t } = useTranslation();
  const [cases, setCases] = useState<DepositCase[] | null>(null);
  const [sites, setSites] = useState<string[]>([]);
  const [editing, setEditing] = useState<StatsWinner | null>(null);
  const [follow, setFollow] = useState<null | { caseId: string; kind: 'topup' } | { caseId: string; kind: 'withdraw'; who: WithdrawWho | null }>(null);

  const load = () => {
    depositsApi
      .list()
      .then((rows) => {
        setCases(rows);
        setSites([...new Set(rows.map((row) => row.site.trim()).filter(Boolean))]);
      })
      .catch(() => setCases([]));
  };

  const winnerKey = winners.map((winner) => winner.id).join('|');
  useEffect(() => {
    load();
  }, [winnerKey]);

  const visible = winners.filter((winner) => winner.id !== hiddenWinnerId);
  if (!cases || visible.length === 0) return null;

  const save = async (draft: Draft) => {
    if (!editing) return;
    try {
      const created = await depositsApi.create({
        winnerId: editing.id,
        nick: draft.nick.trim() || editing.nick,
        site: draft.site.trim(),
        currency: draft.currency,
        deposit: draft.deposit,
        topups: [],
        withdrawals: [],
      });
      setCases((prev) => [created, ...(prev ?? [])]);
      setEditing(null);
      notifyDepositsChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, t('depositStats.saveError')));
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {visible.map((winner) => {
        const item = cases.find((row) => row.winnerId === winner.id) ?? null;
        if (!item) {
          return (
            <button
              key={winner.id}
              type="button"
              onClick={() => setEditing(winner)}
              className="hud-tile w-full items-center justify-between gap-3 border-[rgba(var(--stv-accent-rgb),0.45)] bg-[rgba(var(--stv-accent-rgb),0.08)] px-4 py-2.5"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-mist">{winner.nick}</span>
                <span className="mt-0.5 block text-xs text-haze">{t('depositStats.laterHint')}</span>
              </span>
              <span className="hud-btn h-9 shrink-0 px-4 text-[13px]">
                {t('depositStats.enterStats')}
              </span>
            </button>
          );
        }
        return (
          <div key={winner.id} className="hud-cell flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-mist">{winner.nick}</p>
              <p className="truncate text-xs text-haze">
                {item.site || t('depositStats.noSite')}
                {' · '}
                {formatMoney(item.deposit, item.currency)}
                {' · '}
                {t('depositStats.laterReady')}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="hud-btn hud-btn-ghost h-8 px-3 text-[12px]" onClick={() => setFollow({ caseId: item.id, kind: 'topup' })}>
                {t('depositStats.addTopup')}
              </button>
              <button
                type="button"
                className="hud-btn hud-btn-ghost h-8 px-3 text-[12px]"
                onClick={() => setFollow({ caseId: item.id, kind: 'withdraw', who: null })}
              >
                {t('depositStats.addWithdraw')}
              </button>
            </div>
          </div>
        );
      })}

      {editing && (
        <DepositWizard
          sites={sites}
          seed={{
            nick: editing.nick,
            winnerId: editing.id,
            site: siteForGiveaway(giveawayId),
            deposit: depositForGiveaway(giveawayId)?.amount,
            currency: depositForGiveaway(giveawayId)?.currency,
          }}
          initialOnly
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}

      {follow && (
        <FollowUp
          kind={follow.kind}
          currency={cases.find((c) => c.id === follow.caseId)?.currency}
          onClose={() => setFollow(null)}
          onAmount={(amount) => {
            const body =
              follow.kind === 'topup'
                ? { addTopup: amount }
                : { addWithdrawal: { amount, who: 'winner' as const } };
            void depositsApi
              .patch(follow.caseId, body)
              .then((saved) => {
                setCases((prev) => (prev ?? []).map((item) => (item.id === saved.id ? saved : item)));
                notifyDepositsChanged();
              })
              .catch((error) => toast.error(getErrorMessage(error, t('depositStats.saveError'))))
              .finally(() => setFollow(null));
          }}
        />
      )}
    </div>
  );
}
