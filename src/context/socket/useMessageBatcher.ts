import { useCallback, useRef, useState } from 'react';
import type { ChatMessage } from './types';
import { getMessageKey, hasStatus, isPendingValidation } from './messageKey';
import { MAX_CHAT_MESSAGES } from './constants';

export interface MessageBatcher {
  /** Текущий массив сообщений для рендера (state). */
  messages: ChatMessage[];
  /**
   * Проглотить входящее `chat-message` событие. Сам решит — апдейт это статуса
   * (синхронно), или новое сообщение (в буфер с rAF-флашем).
   */
  ingestMessage: (message: ChatMessage) => void;
  /** Заменить весь список (для chat-history). */
  replaceWithHistory: (messages: ChatMessage[]) => void;
  /** Очистить всё (буферы, индексы, state). */
  reset: () => void;
  /** Сбросить state без буферов (для смены контекста, например). */
  clearMessages: () => void;
  /** Отменить запланированный rAF-флаш (для unmount). */
  cancelPendingFlush: () => void;
}

/**
 * Хук-контроллер для батчинга и дедупликации сообщений чата.
 *
 * Зачем батчинг: при пиковой нагрузке (топ-стример, 500+ msg/sec) каждое
 * сообщение вызывало бы отдельный setMessages → отдельный React commit →
 * отдельный reflow от auto-scroll. На таком темпе браузер не успевает.
 *
 * Решение: новые сообщения копятся в буфере; флаш всех накопленных делается
 * один раз за requestAnimationFrame. Получаем максимум ~60 коммитов/сек,
 * сколько бы сообщений ни летело.
 *
 * Status-апдейты остаются СИНХРОННЫМИ — это редкий путь (приходит позже
 * первичного сообщения). Если апдейт пришёл до флаша — патчим прямо в буфере.
 *
 * Гарантия: ни одно сообщение не теряется. Регистрация в БД идёт на бэке
 * полностью независимо — это чисто оптимизация рендера UI.
 */
export function useMessageBatcher(): MessageBatcher {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // O(1) дедупликация: ключ → индекс в массиве messages.
  const seenKeysRef = useRef(new Map<string, number>());
  // Ключи сообщений без статуса участника (могут быть обновлены позже).
  const pendingStatusKeysRef = useRef(new Set<string>());

  // Буфер новых сообщений, ожидающих флаша в state.
  const pendingNewMessagesRef = useRef<ChatMessage[]>([]);
  // Map ключ → индекс в pendingNewMessagesRef (для status-патчей до флаша).
  const pendingNewMessageIndexRef = useRef(new Map<string, number>());
  // Запланирован ли requestAnimationFrame на флаш буфера.
  const flushFrameRef = useRef<number | null>(null);

  const cancelPendingFlush = useCallback(() => {
    if (flushFrameRef.current !== null) {
      cancelAnimationFrame(flushFrameRef.current);
      flushFrameRef.current = null;
    }
  }, []);

  /** Флашит всю накопленную пачку одним setMessages с поддержкой sliding window. */
  const flushPendingMessages = useCallback(() => {
    flushFrameRef.current = null;
    const batch = pendingNewMessagesRef.current;
    if (batch.length === 0) return;
    pendingNewMessagesRef.current = [];
    pendingNewMessageIndexRef.current.clear();

    setMessages((prev) => {
      let next = prev;
      for (const message of batch) {
        const key = getMessageKey(message);
        if (next.length >= MAX_CHAT_MESSAGES) {
          // Сдвигаем окно: убираем самое старое, добавляем новое в конец.
          next = next.slice(1);
          next.push(message);
          seenKeysRef.current.forEach((v, k) => seenKeysRef.current.set(k, v - 1));
          // Удаляем индексы, уехавшие "влево" за границу 0.
          seenKeysRef.current.forEach((v, k) => {
            if (v < 0) seenKeysRef.current.delete(k);
          });
          seenKeysRef.current.set(key, next.length - 1);
        } else {
          seenKeysRef.current.set(key, next.length);
          next = [...next, message];
        }
      }
      return next;
    });
  }, []);

  const scheduleFlush = useCallback(() => {
    if (flushFrameRef.current !== null) return;
    flushFrameRef.current = requestAnimationFrame(flushPendingMessages);
  }, [flushPendingMessages]);

  const ingestMessage = useCallback((message: ChatMessage) => {
    const key = getMessageKey(message);

    // Случай 1: апдейт статуса для уже зафлашенного сообщения.
    const existingIdx = seenKeysRef.current.get(key);
    if (existingIdx !== undefined) {
      if (hasStatus(message) && pendingStatusKeysRef.current.has(key)) {
        pendingStatusKeysRef.current.delete(key);
        setMessages((prev) => {
          const idx = seenKeysRef.current.get(key);
          if (idx === undefined || idx < 0 || idx >= prev.length) return prev;
          const nextArr = [...prev];
          nextArr[idx] = {
            ...prev[idx],
            ...message,
            rejectionReason: message.rejectionReason,
          };
          return nextArr;
        });
      }
      // Иначе — истинный дубликат, игнорируем.
      return;
    }

    // Случай 2: апдейт статуса для сообщения, ещё не вышедшего из буфера.
    const bufferedIdx = pendingNewMessageIndexRef.current.get(key);
    if (bufferedIdx !== undefined) {
      if (hasStatus(message) && pendingStatusKeysRef.current.has(key)) {
        pendingStatusKeysRef.current.delete(key);
        const buffered = pendingNewMessagesRef.current[bufferedIdx];
        pendingNewMessagesRef.current[bufferedIdx] = {
          ...buffered,
          ...message,
          rejectionReason: message.rejectionReason,
        };
      }
      return;
    }

    // Случай 3: новое сообщение → в буфер + планируем флаш на следующий кадр.
    if (!hasStatus(message) || isPendingValidation(message)) {
      pendingStatusKeysRef.current.add(key);
    }
    pendingNewMessageIndexRef.current.set(key, pendingNewMessagesRef.current.length);
    pendingNewMessagesRef.current.push(message);
    scheduleFlush();
  }, [scheduleFlush]);

  const replaceWithHistory = useCallback((list: ChatMessage[]) => {
    cancelPendingFlush();
    pendingNewMessagesRef.current = [];
    pendingNewMessageIndexRef.current.clear();
    seenKeysRef.current.clear();
    pendingStatusKeysRef.current.clear();

    const seen = new Set<string>();
    const deduped = list.filter((m) => {
      const key = getMessageKey(m);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    deduped.forEach((m, i) => seenKeysRef.current.set(getMessageKey(m), i));
    setMessages(deduped);
  }, [cancelPendingFlush]);

  const reset = useCallback(() => {
    cancelPendingFlush();
    pendingNewMessagesRef.current = [];
    pendingNewMessageIndexRef.current.clear();
    seenKeysRef.current.clear();
    pendingStatusKeysRef.current.clear();
  }, [cancelPendingFlush]);

  const clearMessages = useCallback(() => {
    reset();
    setMessages([]);
  }, [reset]);

  return {
    messages,
    ingestMessage,
    replaceWithHistory,
    reset,
    clearMessages,
    cancelPendingFlush,
  };
}
