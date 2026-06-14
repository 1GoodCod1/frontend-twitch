import { useEffect, useState } from 'react';

/** Возвращает значение с задержкой: меняется только когда ввод «успокоился» на delayMs. */
export function useDebounce<T>(value: T, delayMs = 200): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}
