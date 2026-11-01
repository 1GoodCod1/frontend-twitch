import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { PublicWinnerDialog } from './PublicWinnerDialog';

interface WinnerRouletteModalProps {
  giveawayId?: string;
  winners: PublicGiveawayWinner[] | null;
  drawState: PublicGiveawayDrawState | null;
  onReroll: () => void;
  onClose: () => void;
}

/**
 * Модальное окно выбора победителя без сетки.
 * Сразу показывает победителя без задержек отсчёта в едином дизайне с режимом сетки.
 */
export function WinnerRouletteModal({ giveawayId, winners, drawState, onReroll, onClose }: WinnerRouletteModalProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm select-none">
      <PublicWinnerDialog
        giveawayId={giveawayId}
        winners={winners}
        drawState={drawState}
        onReroll={onReroll}
        onClose={onClose}
      />
    </div>
  );
}
