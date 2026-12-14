/** Сервер принимает лого до 60 000 символов; держим запас. */
const MAX_DATA_URL = 55_000;
/** Больше — не читаем вовсе: браузер подвиснет, а лого всё равно 128×128 */
export const MAX_LOGO_FILE_BYTES = 10 * 1024 * 1024;

export type LogoFit = 'cover' | 'contain';
export type LogoBg = 'none' | 'dark' | 'light';

const BG: Record<Exclude<LogoBg, 'none'>, string> = { dark: '#15171c', light: '#f4f5f7' };

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    el.onload = () => (el.naturalWidth > 0 ? resolve(el) : reject(new Error('bad image')));
    el.onerror = () => reject(new Error('bad image'));
    el.src = src;
  });
}

/**
 * cover — заполняет квадрат (края обрезаются), contain — вписывает целиком с полями.
 * Для широких логотипов нужен contain, иначе от надписи останется середина.
 */
function render(img: HTMLImageElement, size: number, fit: LogoFit, bg: LogoBg): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  if (bg !== 'none') {
    ctx.fillStyle = BG[bg];
    ctx.fillRect(0, 0, size, size);
  }
  ctx.imageSmoothingQuality = 'high';
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (fit === 'cover') {
    const scale = Math.max(size / iw, size / ih);
    const w = iw * scale;
    const h = ih * scale;
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  } else {
    const box = size * 0.84;
    const scale = Math.min(box / iw, box / ih);
    const w = iw * scale;
    const h = ih * scale;
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  }
  return canvas;
}

/** Широкая картинка (заметно не квадрат) — по умолчанию её лучше вписать, а не обрезать */
export async function suggestFit(src: Blob | string): Promise<LogoFit> {
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const img = await loadImage(url);
    const r = img.naturalWidth / img.naturalHeight;
    return r > 1.25 || r < 0.8 ? 'contain' : 'cover';
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url);
  }
}

/**
 * Готовит лого сайта: квадрат, лёгкий data URL (webp с понижением качества и размера; без webp — png).
 * src — файл (загрузка, вставка, перетаскивание) или data URL (иконка с сайта, уже сохранённое лого).
 */
export async function renderLogo(
  src: Blob | string,
  opts: { fit?: LogoFit; bg?: LogoBg; size?: number } = {},
): Promise<string> {
  const { fit = 'cover', bg = 'none', size = 128 } = opts;
  if (typeof src !== 'string') {
    if (src.type && !src.type.startsWith('image/')) throw new Error('not an image');
    if (src.size > MAX_LOGO_FILE_BYTES) throw new Error('too big');
  }
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  try {
    const img = await loadImage(url);
    for (const side of [size, 96, 64]) {
      const canvas = render(img, side, fit, bg);
      for (const quality of [0.9, 0.78, 0.62]) {
        const webp = canvas.toDataURL('image/webp', quality);
        if (webp.startsWith('data:image/webp') && webp.length <= MAX_DATA_URL) return webp;
        if (!webp.startsWith('data:image/webp')) break;
      }
      const png = canvas.toDataURL('image/png');
      if (png.length <= MAX_DATA_URL) return png;
    }
    throw new Error('image too large');
  } finally {
    if (typeof src !== 'string') URL.revokeObjectURL(url);
  }
}

/** Старый вызов: обрезать до квадрата */
export function imageFileToDataUrl(file: File, size = 128): Promise<string> {
  return renderLogo(file, { fit: 'cover', size });
}
