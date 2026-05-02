/**
 * Нормализует URL аватарки Twitch и при необходимости подставляет размер.
 * Twitch возвращает URL вида: ...-profile_image-300x300.png
 * Поддерживаемые размеры: 28, 50, 70, 150, 300 (пикселей).
 */
export function getTwitchAvatarUrl(
  url: string | undefined | null,
  size: 28 | 50 | 70 | 150 | 300 = 70,
): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  // Twitch CDN: …-profile_image-…-150x150.png / .jpeg / .webp и т.д.
  const resized = trimmed.replace(
    /-(\d+)x(\d+)(\.[a-z0-9]+)$/i,
    `-${size}x${size}$3`,
  );
  return resized || trimmed;
}
