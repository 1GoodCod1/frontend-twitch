import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { publicGiveawayApi, type PublicGiveawayDrawState } from '../api/public-giveaway.api';
import type { ActivePublicGiveaway } from '../types/public-giveaway';
import { getErrorMessage } from '../utils/errors';

export function useGiveawayDraw(
  giveaway: ActivePublicGiveaway,
  socketDrawState: PublicGiveawayDrawState | null,
  onSocketDrawState: (state: PublicGiveawayDrawState | null) => void,
) {
  const { t } = useTranslation();
  const [modalOpen, setModalOpen] = useState(false);
  const [drawNonce, setDrawNonce] = useState(0);
  const [drawWinners, setDrawWinners] = useState<PublicGiveawayDrawState | null>(null);
  const [localDrawState, setLocalDrawState] = useState<PublicGiveawayDrawState | null>(null);
  const [awaitingWinner, setAwaitingWinner] = useState(false);
  const [livePick, setLivePick] = useState(false);
  const drawingRef = useRef(false);

  const drawState = socketDrawState ?? localDrawState;

  useEffect(() => {
    if (socketDrawState) setLocalDrawState(null);
  }, [socketDrawState]);

  useEffect(() => {
    void publicGiveawayApi.getDrawState(giveaway.id).then((state) => {
      if (state) onSocketDrawState(state);
    });
  }, [giveaway.id, onSocketDrawState]);

  const beginGrid = () => {
    if (drawingRef.current) return;
    setLivePick(true);
    setAwaitingWinner(false);
    setDrawWinners(null);
    setDrawNonce((n) => n + 1);
    setModalOpen(true);
  };

  const beginTournament = () => {
    if (drawingRef.current) return;
    setLivePick(true);
    setAwaitingWinner(false);
    setDrawWinners(null);
    setDrawNonce((n) => n + 1);
    setModalOpen(true);
  };

  const runDraw = async (opts?: { remount?: boolean; keepOpen?: boolean }) => {
    if (drawingRef.current) return;
    drawingRef.current = true;
    setAwaitingWinner(true);
    setDrawWinners(null);
    if (opts?.remount !== false) setDrawNonce((n) => n + 1);
    setModalOpen(true);
    try {
      const res = await publicGiveawayApi.draw(giveaway.id, giveaway.ownerToken);
      setDrawWinners(res);
      setLocalDrawState(res);
      onSocketDrawState(res);
    } catch (err) {
      if (!opts?.keepOpen) setModalOpen(false);
      toast.error(getErrorMessage(err, t('publicGiveaway.drawError')));
    } finally {
      drawingRef.current = false;
      setAwaitingWinner(false);
    }
  };

  const reopenLastWinners = () => {
    if (!drawState?.winners.length) return;
    setLivePick(false);
    setDrawWinners(drawState);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setLivePick(false);
  };

  return {
    modalOpen,
    drawNonce,
    drawWinners,
    drawState,
    awaitingWinner,
    livePick,
    beginGrid,
    beginTournament,
    runDraw,
    reopenLastWinners,
    closeModal,
  };
}
