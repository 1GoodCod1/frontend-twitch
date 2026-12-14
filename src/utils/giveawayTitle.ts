/**
 * Названия, которые сайт подставлял сам («Розыгрыш 12.12.2026», «Giveaway 12/12/2026», «Розыгрыш»),
 * не показываем нигде — только то, что стример вписал сам.
 */
const AUTO_TITLE = /^(розыгрыш|giveaway)(\s+\d{1,2}[./-]\d{1,2}[./-]\d{2,4}(\s*г\.?)?)?$/i;

export function isAutoGiveawayTitle(title: string | null | undefined): boolean {
  const t = (title ?? '').trim();
  return !t || AUTO_TITLE.test(t);
}

/** Своё название розыгрыша или '' */
export function giveawayTitle(title: string | null | undefined): string {
  return isAutoGiveawayTitle(title) ? '' : (title ?? '').trim();
}
