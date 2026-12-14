/**
 * Единицы для правил участия. На сервере значения хранятся в базовых единицах:
 * возраст аккаунта и фолловер — дни, кулдаун — часы, watchtime — минуты.
 * Форма даёт выбрать удобную единицу и переводит в базовую.
 */

export type RuleKey = 'accountAgeDaysMin' | 'followWithinDays' | 'messagesMin' | 'watchtimeMin' | 'cooldownHours';

export interface RuleUnit {
  id: 'n' | 'min' | 'h' | 'd' | 'w' | 'mo' | 'y';
  /** Сколько базовых единиц в одной такой */
  factor: number;
}

export const RULE_UNITS: Record<RuleKey, RuleUnit[]> = {
  accountAgeDaysMin: [
    { id: 'd', factor: 1 },
    { id: 'mo', factor: 30 },
    { id: 'y', factor: 365 },
  ],
  followWithinDays: [
    { id: 'd', factor: 1 },
    { id: 'w', factor: 7 },
    { id: 'mo', factor: 30 },
  ],
  messagesMin: [{ id: 'n', factor: 1 }],
  watchtimeMin: [
    { id: 'min', factor: 1 },
    { id: 'h', factor: 60 },
    { id: 'd', factor: 1440 },
  ],
  cooldownHours: [
    { id: 'h', factor: 1 },
    { id: 'd', factor: 24 },
    { id: 'mo', factor: 720 },
  ],
};

/** Самая крупная единица, в которой значение целое. */
export function bestUnit(key: RuleKey, base: number | null | undefined): RuleUnit {
  const units = RULE_UNITS[key];
  if (!base) return units[0];
  for (let i = units.length - 1; i >= 0; i--) if (base % units[i].factor === 0) return units[i];
  return units[0];
}

/** «3 мес», «12 ч», «90 мин» — для плашек и подписей. */
export function formatRuleValue(key: RuleKey, base: number, t: (k: string) => string): string {
  const u = bestUnit(key, base);
  const n = base / u.factor;
  if (u.id === 'y' && t('hud.u_y') === 'год') {
    const a = n % 10;
    const b = n % 100;
    const word = a === 1 && b !== 11 ? 'год' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'года' : 'лет';
    return `${n} ${word}`;
  }
  return `${n} ${t(`hud.u_${u.id}`)}`;
}
