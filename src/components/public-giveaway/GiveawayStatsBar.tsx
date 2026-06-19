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
    <div className={`grid grid-cols-3 gap-2 transition-opacity ${dimmed ? 'opacity-50' : ''}`}>
      <StatCell label={t('publicGiveaway.statTime')} value={elapsed} accent="text-white" />
      <StatCell label={t('publicGiveaway.statPerSec')} value={perSec} accent="text-emerald-300" />
      <StatCell label={t('publicGiveaway.statPerMin')} value={String(perMin)} accent="text-fuchsia-300" />
    </div>
  );
}

function StatCell({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-md bg-black/40 px-3 py-2">
      <div className="text-[9px] font-black uppercase tracking-[0.16em] text-zinc-500">{label}</div>
      <div className={`font-mono text-base font-black leading-tight tabular-nums ${accent}`}>{value}</div>
    </div>
  );
}
