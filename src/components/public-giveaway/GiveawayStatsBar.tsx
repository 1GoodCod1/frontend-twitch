import { useTranslation } from 'react-i18next';

interface GiveawayStatsBarProps {
  elapsed: string;
  perSec: string;
  perMin: number;
  dimmed?: boolean;
}

/** Три живых стата розыгрыша: время (с 00:00), рег/сек, рег/мин. */
export function GiveawayStatsBar({ elapsed, perSec, perMin, dimmed = false }: GiveawayStatsBarProps) {
  const { t } = useTranslation();
  return (
    <div className={`grid grid-cols-3 divide-x divide-mist/10 overflow-hidden rounded-2xl border border-mist/10 bg-black/25 transition-opacity ${dimmed ? 'opacity-50' : ''}`}>
      <StatCell label={t('publicGiveaway.statTime')} value={elapsed} accent="text-mist" />
      <StatCell label={t('publicGiveaway.statPerSec')} value={perSec} accent="text-peach" />
      <StatCell label={t('publicGiveaway.statPerMin')} value={String(perMin)} accent="text-mint" />
    </div>
  );
}

function StatCell({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="min-w-0 px-3 py-2.5 sm:px-4">
      <div className="truncate font-num text-[9px] uppercase tracking-[0.14em] text-shade">{label}</div>
      <div className={`mt-0.5 truncate font-num text-[15px] font-medium leading-tight tabular-nums sm:text-base ${accent}`}>{value}</div>
    </div>
  );
}
