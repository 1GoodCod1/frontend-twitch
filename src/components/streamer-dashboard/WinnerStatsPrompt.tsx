import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { depositsApi } from '../../api/deposits.api';
import { DepositWizard, FollowUp, type Draft } from '../../pages/DepositStatsPage';
import { getErrorMessage } from '../../utils/errors';
import { formatMoney, type DepositCase, type WithdrawWho } from '../../utils/depositLedger';
import { btnQuiet } from './dashboardUi';

export interface StatsWinner {
  id: string;
  nick: string;
}

export function WinnerStatsPrompt({
  winners,
  hiddenWinnerId,
}: {
  winners: StatsWinner[];
  hiddenWinnerId: string | null;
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
      setCases((prev) => [created, ...(prev ?? []).filter((item) => item.winnerId !== created.winnerId)]);
      setEditing(null);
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
              className="flex items-center justify-between gap-3 rounded-2xl border border-peach/40 bg-peach/10 px-4 py-3 text-left transition-colors hover:bg-peach/15"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-mist">{winner.nick}</span>
                <span className="mt-0.5 block text-xs text-haze">{t('depositStats.laterHint')}</span>
              </span>
              <span className="shrink-0 rounded-full bg-peach px-3.5 py-1.5 text-sm font-semibold text-dusk">
                {t('depositStats.enterStats')}
              </span>
            </button>
          );
        }
        return (
          <div key={winner.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-mist/10 px-4 py-2.5">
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
            </div>
          </div>
        );
      })}

      {editing && (
        <DepositWizard
          sites={sites}
          seed={{ nick: editing.nick, winnerId: editing.id }}
          initialOnly
          onClose={() => setEditing(null)}
          onSave={save}
        />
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
                : follow.kind === 'withdraw' && follow.who
                  ? { addWithdrawal: { amount, who: follow.who } }
                  : null;
            if (!body) return;
            void depositsApi
              .patch(follow.caseId, body)
              .then((saved) => setCases((prev) => (prev ?? []).map((item) => (item.id === saved.id ? saved : item))))
              .catch((error) => toast.error(getErrorMessage(error, t('depositStats.saveError'))))
              .finally(() => setFollow(null));
          }}
        />
      )}
    </div>
  );
}
