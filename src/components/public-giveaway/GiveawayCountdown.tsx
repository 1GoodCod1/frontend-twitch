import { useTranslation } from 'react-i18next';
import { useGiveawayCountdown } from '../../hooks/useGiveawayCountdown';

interface GiveawayCountdownProps {
  endsAt?: number;
  entryClosed?: boolean;
}

export function GiveawayCountdown({ endsAt, entryClosed }: GiveawayCountdownProps) {
  const { t } = useTranslation();
  const remaining = useGiveawayCountdown(endsAt);
  if (!endsAt && !entryClosed) return null;

  return (
    <div
      className={`flex items-center justify-between rounded-md border px-3 py-2 ${
        entryClosed
          ? 'border-amber-400/20 bg-amber-400/[0.08]'
          : 'border-white/[0.06] bg-black/40'
      }`}
    >
      <div className="flex items-center gap-2">
        <svg className="h-3.5 w-3.5 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
          {entryClosed ? t('publicGiveaway.entryClosedLabel') : t('publicGiveaway.entryTimerLabel')}
        </span>
      </div>
      <span className={`font-mono text-sm font-black tabular-nums ${entryClosed ? 'text-amber-200' : 'text-white'}`}>
        {entryClosed ? t('publicGiveaway.entryClosedShort') : remaining}
      </span>
    </div>
  );
}
