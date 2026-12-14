import { useSyncExternalStore } from 'react';
import { publicApi } from '../api/public.api';

/**
 * Общий кэш аватарок Twitch для анимаций (кейс, лента): ник → url.
 * Запросы склеиваются пачками до 100 ников, не чаще раза в FLUSH_GAP_MS,
 * уже известные ники повторно не запрашиваются, при 429 пачка ждёт и уходит снова.
 */

const BATCH = 100;
const DEBOUNCE_MS = 250;
const FLUSH_GAP_MS = 1500;
const RETRY_MS = 6000;

const cache = new Map<string, string>(); // lower → url ('' — аватарки нет)
const pending = new Set<string>();
const inflight = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let timer: number | null = null;
let lastFlush = 0;

const VALID = /^[a-zA-Z0-9_]{1,25}$/;

function notify() {
  version += 1;
  listeners.forEach((fn) => fn());
}

function schedule(delay: number) {
  if (timer != null) return;
  timer = window.setTimeout(() => {
    timer = null;
    void flush();
  }, delay);
}

async function flush() {
  const wait = lastFlush + FLUSH_GAP_MS - Date.now();
  if (wait > 0) {
    schedule(wait);
    return;
  }
  const batch = [...pending].slice(0, BATCH);
  if (batch.length === 0) return;
  batch.forEach((n) => {
    pending.delete(n);
    inflight.add(n);
  });
  lastFlush = Date.now();
  try {
    const map = await publicApi.getTwitchAvatars(batch);
    for (const n of batch) cache.set(n, map[n] ?? '');
    notify();
  } catch {
    // 429 или сеть — вернём пачку в очередь и попробуем позже
    batch.forEach((n) => pending.add(n));
    schedule(RETRY_MS);
  } finally {
    batch.forEach((n) => inflight.delete(n));
  }
  if (pending.size > 0) schedule(FLUSH_GAP_MS);
}

/** Попросить аватарки для ников (без дублей и лишних запросов). */
export function requestAvatars(names: string[]) {
  let added = false;
  for (const raw of names) {
    const n = raw.trim().toLowerCase();
    if (!VALID.test(n) || cache.has(n) || pending.has(n) || inflight.has(n)) continue;
    pending.add(n);
    added = true;
  }
  if (added) schedule(DEBOUNCE_MS);
}

export function getAvatar(name: string): string | undefined {
  const url = cache.get(name.trim().toLowerCase());
  return url || undefined;
}

/** Дождаться аватарок для ников, но не дольше timeoutMs. */
export function waitForAvatars(names: string[], timeoutMs: number): Promise<void> {
  requestAvatars(names);
  const keys = names.map((n) => n.trim().toLowerCase()).filter((n) => VALID.test(n));
  const ready = () => keys.every((k) => cache.has(k));
  if (ready()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      listeners.delete(check);
      window.clearTimeout(timeout);
      resolve();
    };
    const check = () => ready() && done();
    const timeout = window.setTimeout(done, timeoutMs);
    listeners.add(check);
  });
}

/** Перерисовка компонента, когда пришли новые аватарки. */
export function useAvatarsVersion(): number {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
    () => version,
  );
}
