import { useCallback, useRef } from 'react';
import type { ChatMessage, ChatStatus } from '../types';

/**
 * Инкрементальный трекер участвующих пользователей.
 *
 * Старая реализация на каждый ререндер итерировала весь массив сообщений (O(N)
 * на каждое новое сообщение → O(N²) суммарно). Здесь Set обновляется только
 * новыми элементами с момента прошлого ререндера → O(1) амортизированно.
 *
 * Когда меняется идентичность массива (например, `frozen` → `live`) и его длина
 * становится меньше, чем была — кэш сбрасывается полностью.
 */
export function useParticipatingTracker(messages: ChatMessage[]): (message: ChatMessage) => ChatStatus {
  const participatingRef = useRef<Set<string>>(new Set());
  const lastSeenLengthRef = useRef(0);

  if (messages.length < lastSeenLengthRef.current) {
    participatingRef.current = new Set();
    lastSeenLengthRef.current = 0;
  }

  for (let i = lastSeenLengthRef.current; i < messages.length; i++) {
    const m = messages[i];
    if (m.alreadyParticipated || m.eligible) {
      participatingRef.current.add(m.userId);
    }
  }
  lastSeenLengthRef.current = messages.length;

  return useCallback((message: ChatMessage): ChatStatus => {
    if (message.alreadyParticipated || message.eligible) return 'participating';
    if (participatingRef.current.has(message.userId)) return 'participating';
    return 'not_participating';
  }, []);
}
