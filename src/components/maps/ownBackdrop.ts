import { useSyncExternalStore } from 'react';

const KEY = 'strogo-own-backdrop';

let url: string | null = readStored();
const listeners = new Set<() => void>();

function readStored(): string | null {
  try {
    const value = localStorage.getItem(KEY);
    return value && value.startsWith('data:image/') ? value : null;
  } catch {
    return null;
  }
}

function publish(next: string | null) {
  url = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useOwnBackdrop(): string | null {
  return useSyncExternalStore(subscribe, () => url, () => null);
}

export function clearOwnBackdrop(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  publish(null);
}

/** Сжимает картинку до 1600px и кладёт в localStorage. false — не картинка или не влезла. */
export async function saveOwnBackdrop(file: File): Promise<boolean> {
  if (!file.type.startsWith('image/')) return false;
  const data = await compress(file);
  if (!data) return false;
  try {
    localStorage.setItem(KEY, data);
  } catch {
    return false;
  }
  publish(data);
  return true;
}

function compress(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    const blobUrl = URL.createObjectURL(file);
    img.onload = () => {
      const max = 1600;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      URL.revokeObjectURL(blobUrl);
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let data = canvas.toDataURL('image/jpeg', 0.82);
      if (data.length > 1_600_000) data = canvas.toDataURL('image/jpeg', 0.6);
      resolve(data.startsWith('data:image/') ? data : null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(blobUrl);
      resolve(null);
    };
    img.src = blobUrl;
  });
}
