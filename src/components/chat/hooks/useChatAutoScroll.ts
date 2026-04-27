import { useEffect, useRef, type RefObject } from 'react';
import type { Virtualizer } from '@tanstack/react-virtual';
import { SCROLL_PIN_BOTTOM_PX } from '../constants';

/**
 * Автоскролл чата вниз при новых сообщениях, если пользователь
 * находится «прижат» к низу. Если он прокрутил вверх — не дёргает.
 */
export function useChatAutoScroll(
  scrollContainerRef: RefObject<HTMLDivElement | null>,
  virtualizer: Virtualizer<HTMLDivElement, Element>,
  itemCount: number,
): void {
  const isAtBottomRef = useRef(true);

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

  // При новом сообщении — если был внизу, скроллим к последнему
  useEffect(() => {
    if (isAtBottomRef.current && itemCount > 0) {
      virtualizer.scrollToIndex(itemCount - 1, { align: 'end', behavior: 'auto' });
    }
  }, [itemCount, virtualizer]);
}
