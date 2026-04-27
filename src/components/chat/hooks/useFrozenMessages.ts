import { useEffect, useState } from 'react';
import type { ChatMessage } from '../types';

/**
 * Заморозка списка сообщений при перезапуске розыгрыша.
 * Возвращает массив, который нужно показывать (frozen — пока идёт перезапуск,
 * либо актуальный live-список).
 */
export function useFrozenMessages(messages: ChatMessage[], isRestarting: boolean): ChatMessage[] {
  const [frozen, setFrozen] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (isRestarting) {
      setFrozen((prev) => (prev.length > 0 ? prev : messages));
    } else {
      setFrozen([]);
    }
  }, [isRestarting, messages]);

  const useFrozen = isRestarting && frozen.length > 0;
  return useFrozen ? frozen : messages;
}
