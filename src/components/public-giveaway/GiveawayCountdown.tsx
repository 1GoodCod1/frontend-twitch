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
      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 ${
        entryClosed ? 'bg-peach/[0.1]' : 'bg-plum/60'
      }`}
    >
      <div className="flex items-center gap-2">
        <svg
          className={`h-3.5 w-3.5 ${entryClosed ? 'text-peach' : 'text-shade'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
        <span className="font-num text-[10px] uppercase tracking-[0.14em] text-shade">
          {entryClosed ? t('publicGiveaway.entryClosedLabel') : t('publicGiveaway.entryTimerLabel')}
        </span>
      </div>
      <span className={`font-num text-[13px] font-medium tabular-nums ${entryClosed ? 'text-peach' : 'text-mist'}`}>
        {entryClosed ? t('publicGiveaway.entryClosedShort') : remaining}
      </span>
    </div>
  );
}
