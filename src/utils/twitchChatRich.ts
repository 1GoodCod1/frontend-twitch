/** URL превью эмодзи Twitch (как в @twurple/chat buildEmoteImageUrl, dark / 2.0). */
export function twitchEmoteImageUrl(emoteId: string): string {
  return `https://static-cdn.jtvnw.net/emoticons/v2/${emoteId}/default/dark/2.0`;
}

/**
 * Глобальные сеты бейджей Twitch (IRC name → set id для static-cdn).
 * Subscriber / bits / channel-specific не включены — для них см. подпись/заголовок.
 * @see https://dev.twitch.tv/docs/irc/tags
 */
/**
 * Set id для глобальных бейджей (IRC tag `badges=name/version`).
 * URL: `https://static-cdn.jtvnw.net/badges/v1/{set_id}/{version}` — два сегмента после v1;
 * третий `/1` даёт 404 на CDN (отсюда были «битые» иконки).
 * Для broadcaster/vip и др. картинки зависят от актуальных id в Helix — пока только проверенный MOD.
 */
const GLOBAL_BADGE_SET_ID: Record<string, string> = {
  moderator: '3267646d-33f0-4b17-b3df-f923a41db1d0',
};

export function twitchGlobalBadgeImageUrl(badgeName: string, version: string): string | null {
  const id = GLOBAL_BADGE_SET_ID[badgeName.toLowerCase()];
  if (!id) return null;
  return `https://static-cdn.jtvnw.net/badges/v1/${id}/${version}`;
}
