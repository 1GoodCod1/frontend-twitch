/** Склонение слова «участник» по числу (ru: 1 участник / 2 участника / 5 участников). */
export function participantsWord(n: number, t: (key: string) => string, lang: string): string {
  if (lang.startsWith('ru')) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return t('publicGiveaway.countOne');
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return t('publicGiveaway.countFew');
    return t('publicGiveaway.countMany');
  }
  return n === 1 ? t('publicGiveaway.countOne') : t('publicGiveaway.countMany');
}
