import { useEffect, useRef } from 'react';

export function useCountUp(target: number, durationMs = 650) {
  const nodeRef = useRef<HTMLSpanElement>(null);
  const valueRef = useRef(target);

  useEffect(() => {
    const from = valueRef.current;
    if (from === target) return;
    
    let raf = 0;
    const start = performance.now();
    
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const current = Math.round(from + (target - from) * eased);
      
      if (nodeRef.current) {
        nodeRef.current.innerText = current.toString();
      }
      
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        valueRef.current = target;
      }
    };
    
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return { countNodeRef: nodeRef, initialValue: valueRef.current };
}
