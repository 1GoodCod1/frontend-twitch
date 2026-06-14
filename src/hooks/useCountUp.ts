import { useEffect, useRef, useState } from 'react';

/** Плавный счётчик: значение «доезжает» до цели за ~0.7с. */
export function useCountUp(target: number, durationMs = 650): number {
  const [value, setValue] = useState(target);
  const valueRef = useRef(target);
  valueRef.current = value;
  useEffect(() => {
    const from = valueRef.current;
    if (from === target) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return value;
}
