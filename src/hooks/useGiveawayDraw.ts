import { useEffect, useState } from 'react';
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

  const drawState = socketDrawState ?? localDrawState;

  useEffect(() => {
    if (socketDrawState) setLocalDrawState(null);
  }, [socketDrawState]);

  useEffect(() => {
    void publicGiveawayApi.getDrawState(giveaway.id).then((state) => {
      if (state) onSocketDrawState(state);
    });
  }, [giveaway.id, onSocketDrawState]);

  const runDraw = async () => {
    setDrawWinners(null);
    setDrawNonce((n) => n + 1);
    setModalOpen(true);
    try {
      const res = await publicGiveawayApi.draw(giveaway.id, giveaway.ownerToken);
      setDrawWinners(res);
      setLocalDrawState(res);
      onSocketDrawState(res);
    } catch (err) {
      setModalOpen(false);
      toast.error(getErrorMessage(err, t('publicGiveaway.drawError')));
    }
  };

  const reopenLastWinners = () => {
    if (!drawState?.winners.length) return;
    setDrawWinners(drawState);
    setModalOpen(true);
  };

  const closeModal = () => setModalOpen(false);

  return {
    modalOpen,
    drawNonce,
    drawWinners,
    drawState,
    runDraw,
    reopenLastWinners,
    closeModal,
  };
}
