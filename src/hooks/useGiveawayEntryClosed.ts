import { useCallback, useEffect, useRef } from 'react';
import { publicGiveawayApi } from '../api/public-giveaway.api';
import type { ActivePublicGiveaway } from '../types/public-giveaway';
import { useGiveawayCountdown } from './useGiveawayCountdown';

/** Синхронизирует закрытие набора: сокет, локальный таймер, опрос API. */
export function useGiveawayEntryClosed(
  giveaway: ActivePublicGiveaway,
  socketEnded: boolean,
  onEntryEnded: (id: string) => void,
): boolean {
  const notifiedRef = useRef(false);

  const notify = useCallback(() => {
    if (notifiedRef.current || giveaway.status === 'ended') return;
    notifiedRef.current = true;
    onEntryEnded(giveaway.id);
  }, [giveaway.id, giveaway.status, onEntryEnded]);

  useEffect(() => {
    notifiedRef.current = giveaway.status === 'ended';
  }, [giveaway.id, giveaway.status]);

  useEffect(() => {
    if (socketEnded) notify();
  }, [socketEnded, notify]);

  const onTimerExpired = useCallback(() => {
    void publicGiveawayApi
      .get(giveaway.id)
      .then(() => notify())
      .catch(() => notify());
  }, [giveaway.id, notify]);

  useGiveawayCountdown(giveaway.endsAt, onTimerExpired);

  return (
    giveaway.status === 'ended' ||
    socketEnded ||
    (giveaway.endsAt != null && giveaway.endsAt <= Date.now())
  );
}
