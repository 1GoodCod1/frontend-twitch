export const BADGE_SORT_ORDER = [
  'broadcaster',
  'moderator',
  'vip',
  'subscriber',
  'founder',
  'partner',
  'premium',
  'turbo',
  'staff',
  'admin',
  'global_mod',
  'artist-badge',
  'artist',
  'no_audio',
  'no_video',
] as const;

export const BADGE_UNKNOWN_RANK = 1000;

/** Порог, при котором считаем, что пользователь «прижат» к низу. */
export const SCROLL_PIN_BOTTOM_PX = 60;

/** Кол-во пред-/пост-рендерящихся строк за пределами видимой области. */
export const VIRTUALIZER_OVERSCAN = 10;

/** Высоты строк (px) для оценки виртуализатором — настоящая считается через measureRef. */
export const ROW_HEIGHT_DEFAULT = 30;
export const ROW_HEIGHT_RICH = 40;

/**
 * Минимальный интервал между авто-скроллами вниз. На активном чате (рАF-флаш до
 * 60 раз/сек) каждый scrollToIndex вызывает reflow — без троттла это серьёзный
 * жор CPU. 80мс = ~12.5 скроллов/сек, человек этого не замечает.
 */
export const AUTOSCROLL_THROTTLE_MS = 80;
