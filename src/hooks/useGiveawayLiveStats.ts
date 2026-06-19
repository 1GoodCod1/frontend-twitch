import { useEffect, useRef, useState } from 'react';

export interface GiveawayLiveStats {
  /** Сколько идёт розыгрыш, mm:ss (или h:mm:ss), счёт вверх с 00:00. */
  elapsed: string;
  /** Регистраций в секунду (живой, сглажен по окну 5с). */
  perSec: string;
  /** Регистраций за последнюю минуту (живой, окно 60с). */
  perMin: number;
}

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Живые статы публичного розыгрыша: таймер «сколько идёт» (с 00:00) и рейты рег/сек, рег/мин.
 * При `frozen` (набор закрыт/завершён) таймер останавливается, рейты → 0.
 */
export function useGiveawayLiveStats(
  count: number,
  createdAt: number | undefined,
  frozen: boolean,
  endsAt?: number,
): GiveawayLiveStats {
  // Стабильная точка старта (захватываем один раз).
  const [start] = useState(() => createdAt ?? Date.now());

  // ── Таймер (счёт вверх с 00:00) ──────────────────────────────────────────
  const [elapsedMs, setElapsedMs] = useState(() => Math.max(0, Date.now() - start));
  useEffect(() => {
    if (frozen) {
      // Стоп: для таймерных розыгрышей фиксируем плановую длительность, иначе — текущую.
      setElapsedMs(endsAt ? Math.max(0, endsAt - start) : Math.max(0, Date.now() - start));
      return;
    }
    setElapsedMs(Math.max(0, Date.now() - start));
    const id = setInterval(() => setElapsedMs(Math.max(0, Date.now() - start)), 1000);
    return () => clearInterval(id);
  }, [start, frozen, endsAt]);

  // ── Рейты рег/сек и рег/мин (по окну сэмплов count) ──────────────────────
  const countRef = useRef(count);
  countRef.current = count;
  const samplesRef = useRef<Array<{ t: number; c: number }>>([]);
  const [rates, setRates] = useState({ perSec: 0, perMin: 0 });
  useEffect(() => {
    if (frozen) {
      setRates({ perSec: 0, perMin: 0 });
      return;
    }
    const tick = () => {
      const now = Date.now();
      const c = countRef.current;
      samplesRef.current.push({ t: now, c });
      const cutoff = now - 65_000;
      while (samplesRef.current.length && samplesRef.current[0].t < cutoff) {
        samplesRef.current.shift();
      }
      const samples = samplesRef.current;
      // Значение count на (now - winMs): берём последний сэмпл не позже этой границы.
      const baseAt = (winMs: number) => {
        const edge = now - winMs;
        let base = samples[0]?.c ?? c;
        for (const x of samples) {
          if (x.t <= edge) base = x.c;
          else break;
        }
        return base;
      };
      setRates({
        perSec: Math.max(0, (c - baseAt(5_000)) / 5),
        perMin: Math.max(0, c - baseAt(60_000)),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [frozen]);

  return {
    elapsed: formatElapsed(elapsedMs),
    perSec: rates.perSec.toFixed(1),
    perMin: Math.round(rates.perMin),
  };
}
