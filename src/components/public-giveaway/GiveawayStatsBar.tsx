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
    <div
      className={`flex items-center divide-x divide-mist/[0.08] rounded-xl border border-mist/[0.08] bg-black/40 transition-opacity ${
        dimmed ? 'opacity-50' : ''
      }`}
    >
      <StatCell label={t('publicGiveaway.statTime')} value={elapsed} accent="text-mist" />
      <StatCell label={t('publicGiveaway.statPerSec')} value={perSec} accent="text-peach" />
      <StatCell label={t('publicGiveaway.statPerMin')} value={String(perMin)} accent="text-mint" />
    </div>
  );
}

function StatCell({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="px-3.5 py-2 sm:px-4">
      <div className="font-num text-[9px] font-semibold uppercase tracking-[0.16em] text-shade">{label}</div>
      <div className={`mt-0.5 font-num text-sm font-bold leading-tight tabular-nums sm:text-[15px] ${accent}`}>
        {value}
      </div>
    </div>
  );
}
