import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { depositsApi } from '../../api/deposits.api';
import { DepositWizard, FollowUp, type Draft } from '../../pages/DepositStatsPage';
import { getErrorMessage } from '../../utils/errors';
import { caseIn, caseOut, formatMoney, type DepositCase, type WithdrawWho } from '../../utils/depositLedger';
import { btnQuiet } from './dashboardUi';

export function WinnerDepositBar({ winnerId, nick }: { winnerId: string; nick: string }) {
  const { t } = useTranslation();
  const [item, setItem] = useState<DepositCase | null>(null);
  const [sites, setSites] = useState<string[]>([]);
  const [wizard, setWizard] = useState(false);
  const [follow, setFollow] = useState<null | { kind: 'topup' } | { kind: 'withdraw'; who: WithdrawWho | null }>(null);

  useEffect(() => {
    let cancelled = false;
    depositsApi
      .list()
      .then((rows) => {
        if (cancelled) return;
        setItem(rows.find((row) => row.winnerId === winnerId) ?? null);
        setSites([...new Set(rows.map((row) => row.site.trim()).filter(Boolean))]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [winnerId]);

  const save = async (draft: Draft) => {
    try {
      const created = await depositsApi.create({
        winnerId,
        nick: draft.nick.trim() || nick,
        site: draft.site.trim(),
        currency: draft.currency,
        deposit: draft.deposit,
        topups: draft.topups.map((amount) => ({ amount })),
        withdrawals: draft.withdrawals,
        note: draft.note.trim(),
      });
      setItem(created);
      setWizard(false);
    } catch (error) {
      toast.error(getErrorMessage(error, t('depositStats.saveError')));
    }
  };

  const put = item ? caseIn(item) : 0;
  const out = item ? caseOut(item, true) : 0;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-haze">{t('depositStats.record')}</p>
          {item ? (
            <p className="mt-1 truncate text-sm text-mist">
              {item.site || t('depositStats.noSite')}
              {' · '}
              {formatMoney(put, item.currency)}
              {' → '}
              {formatMoney(out, item.currency)}
            </p>
          ) : (
            <p className="mt-1 text-sm text-shade">{nick}</p>
          )}
        </div>
        {item ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" className={`${btnQuiet} px-3 py-1.5`} onClick={() => setFollow({ kind: 'topup' })}>
              {t('depositStats.addTopup')}
            </button>
            <button type="button" className={`${btnQuiet} px-3 py-1.5`} onClick={() => setFollow({ kind: 'withdraw', who: null })}>
              {t('depositStats.addWithdraw')}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="rounded-full bg-peach px-4 py-2 text-sm font-semibold text-dusk transition-colors hover:bg-kick-hover"
            onClick={() => setWizard(true)}
          >
            {t('depositStats.record')}
          </button>
        )}
      </div>

      {wizard && (
        <DepositWizard
          sites={sites}
          seed={{ nick, winnerId }}
          onClose={() => setWizard(false)}
          onSave={save}
        />
      )}

      {follow && item && (
        <FollowUp
          kind={follow.kind}
          who={follow.kind === 'withdraw' ? follow.who : null}
          onWho={(who) => setFollow({ kind: 'withdraw', who })}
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
              .patch(item.id, body)
              .then(setItem)
              .catch((error) => toast.error(getErrorMessage(error, t('depositStats.saveError'))))
              .finally(() => setFollow(null));
          }}
        />
      )}
    </div>
  );
}
