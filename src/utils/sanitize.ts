/**
 * Разрешает только http(s) URL для использования в href (защита от javascript:, data: и т.д.)
 */
export function safeHref(url: string): string {
  const t = url.trim().toLowerCase();
  if (t.startsWith('https://') || t.startsWith('http://')) {
    return url.trim();
  }
  return '#';
}
