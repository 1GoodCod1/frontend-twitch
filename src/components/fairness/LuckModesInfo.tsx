import { useTranslation } from 'react-i18next';
import { LUCK_PRESETS, computeLuck, type LuckMode } from '../../utils/luckBalance';

const MODES: LuckMode[] = ['off', 'soft', 'standard', 'strict'];
const DAY = 24 * 3600;

/** Сколько билетов у вчерашнего победителя (розыгрыш на 50 человек) в каждом режиме */
function ticketsAfterWinYesterday(mode: LuckMode): number {
  if (mode === 'off') return 100;
  return computeLuck(40 * DAY, [{ g: 'x', t: 39 * DAY, c: 20_000, w: 1 }], 1, LUCK_PRESETS[mode]).weight;
}

/** Содержимое подсказки «?» у шансов недавних победителей: смысл и пример по каждому режиму */
export function LuckModesInfo({ current }: { current?: LuckMode }) {
  const { t } = useTranslation();
  return (
    <>
      <p>{t('hud.luckInfo_lead')}</p>
      <div className="mt-2.5 rounded-xl bg-[var(--hud-bg-3)] p-2.5">
        <div className="mb-1.5 text-[11px] font-semibold text-shade">{t('hud.luckInfo_example')}</div>
        <div className="flex flex-col gap-1.5">
          {MODES.map((m) => {
            const n = ticketsAfterWinYesterday(m);
            const on = current === m;
            return (
              <div key={m} className="flex items-center gap-2">
                <span className={`w-[92px] shrink-0 truncate text-[11px] ${on ? 'font-bold text-mist' : 'text-haze'}`}>
                  {t(`hud.luck_${m}`)}
                </span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--hud-bg-solid)]">
                  <span className={`block h-full rounded-full ${on ? 'bg-kick' : 'bg-white/30'}`} style={{ width: `${n}%` }} />
                </span>
                <span className={`w-7 shrink-0 text-right font-num text-[11px] ${on ? 'font-bold text-mist' : 'text-haze'}`}>{n}</span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="mt-2">{t('hud.luckInfo_tail')}</p>
      <a href="/fairness/how" target="_blank" rel="noreferrer" className="mt-2 inline-block font-semibold text-peach hover:underline">
        {t('hud.luckInfo_more')} ↗
      </a>
    </>
  );
}
