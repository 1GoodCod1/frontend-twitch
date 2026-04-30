import { useEffect, useRef, type RefObject } from 'react';
import type { Virtualizer } from '@tanstack/react-virtual';
import { AUTOSCROLL_THROTTLE_MS, SCROLL_PIN_BOTTOM_PX } from '../constants';

/**
 * Автоскролл чата вниз при новых сообщениях, если пользователь
 * находится «прижат» к низу. Если он прокрутил вверх — не дёргает.
 *
 * Троттлинг: чтобы при пиковой нагрузке (rAF-флаш батчинга, 60 раз/сек)
 * не дёргать scrollToIndex слишком часто. Trailing-edge даёт гарантию,
 * что финальная позиция всегда корректна.
 */
export function useChatAutoScroll(
  scrollContainerRef: RefObject<HTMLDivElement | null>,
  virtualizer: Virtualizer<HTMLDivElement, Element>,
  itemCount: number,
): void {
  const isAtBottomRef = useRef(true);
  const lastScrollAtRef = useRef(0);
  const trailingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Отслеживаем — близко ли пользователь к низу
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => {
      isAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_PIN_BOTTOM_PX;
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [scrollContainerRef]);

  // При новом сообщении — если был внизу, скроллим к последнему. Throttle + trailing.
  useEffect(() => {
    if (!isAtBottomRef.current || itemCount === 0) return;

    const doScroll = () => {
      virtualizer.scrollToIndex(itemCount - 1, { align: 'end', behavior: 'auto' });
      lastScrollAtRef.current = performance.now();
    };

    const elapsed = performance.now() - lastScrollAtRef.current;
    if (elapsed >= AUTOSCROLL_THROTTLE_MS) {
      // Прошло достаточно — скроллим сразу.
      if (trailingTimerRef.current !== null) {
        clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
      doScroll();
      return;
    }

    // Слишком рано — ставим/обновляем trailing-таймер на остаток интервала.
    if (trailingTimerRef.current !== null) {
      clearTimeout(trailingTimerRef.current);
    }
    trailingTimerRef.current = setTimeout(() => {
      trailingTimerRef.current = null;
      doScroll();
    }, AUTOSCROLL_THROTTLE_MS - elapsed);

    return () => {
      if (trailingTimerRef.current !== null) {
        clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
    };
  }, [itemCount, virtualizer]);
}
