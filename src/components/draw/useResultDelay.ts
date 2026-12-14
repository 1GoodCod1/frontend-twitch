import { useEffect, useState } from 'react';

/** Итог встаёт не сразу: сначала зритель видит, куда всё приземлилось */
export function useResultDelay(done: boolean, ms: number) {
  const [fired, setFired] = useState(false);
  useEffect(() => {
    if (!done) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = window.setTimeout(() => setFired(true), reduced ? 0 : ms);
    return () => {
      window.clearTimeout(id);
      setFired(false);
    };
  }, [done, ms]);
  return [done && fired, setFired] as const;
}
