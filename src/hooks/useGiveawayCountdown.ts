import { useEffect, useRef, useState } from 'react';

/** Оставшееся время до endsAt в формате m:ss (пустая строка — таймер не активен). */
export function useGiveawayCountdown(endsAt?: number, onExpired?: () => void): string {
  const [, setTick] = useState(0);
  const expiredRef = useRef(false);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;

  useEffect(() => {
    expiredRef.current = false;
    if (!endsAt) return;

    const checkExpired = () => {
      if (!expiredRef.current && endsAt <= Date.now()) {
        expiredRef.current = true;
        onExpiredRef.current?.();
      }
    };

    checkExpired();
    const interval = setInterval(() => {
      setTick((n) => n + 1);
      checkExpired();
    }, 1000);
    return () => clearInterval(interval);
  }, [endsAt]);

  if (!endsAt) return '';
  const ms = Math.max(0, endsAt - Date.now());
  if (ms <= 0) return '0:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
