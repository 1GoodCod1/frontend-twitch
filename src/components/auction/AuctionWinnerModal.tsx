import { useTranslation } from 'react-i18next';
import { useAuctionStore } from '../../store/auctionStore';
import { ConfettiBit } from '../public-giveaway/ConfettiBit';
import { btnGhost, btnPrimary } from '../../theme/publicUi';
import { IconTrophy } from './auctionIcons';

export function AuctionWinnerModal() {
  const { t } = useTranslation();
  const winner = useAuctionStore((s) => s.winner);
  const resetWinner = useAuctionStore((s) => s.resetWinner);
  const lots = useAuctionStore((s) => s.lots);
  const currency = useAuctionStore((s) => s.currency);

  if (!winner) return null;

  const totalBank = lots.reduce((sum, l) => sum + l.amount, 0);
  const percent = totalBank > 0 ? (winner.amount / totalBank) * 100 : 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Затемняющий фон */}
      <div className="absolute inset-0 bg-dusk/85 backdrop-blur-md" onClick={resetWinner} />

      {/* Конфетти */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {Array.from({ length: 30 }).map((_, i) => (
          <ConfettiBit key={i} i={i} />
        ))}
      </div>

      {/* Карточка победы */}
      <div className="vl-rise relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-peach/50 bg-plum p-7 text-center shadow-2xl ring-2 ring-peach/30 sm:p-9">
        {/* Верхняя светящаяся плашка */}
        <span className="inline-flex items-center gap-1.5 rounded-full bg-peach/20 px-3.5 py-1 font-num text-[11px] font-bold uppercase tracking-[0.18em] text-peach">
          <IconTrophy className="h-3.5 w-3.5" />
          <span>{t('auction.winnerBadge')}</span>
        </span>

        {/* Название победившего лота */}
        <h2 className="vl-display mt-5 text-[clamp(1.8rem,5vw,2.6rem)] font-bold leading-tight text-mist">
          {winner.title}
        </h2>

        {/* Статистика победы */}
        <div className="mt-6 flex items-center justify-center gap-6 rounded-2xl border border-mist/[0.08] bg-dusk/70 p-4 font-num">
          <div>
            <span className="block text-[10px] uppercase tracking-[0.14em] text-shade">
              {t('auction.finalBid')}
            </span>
            <span className="text-xl font-bold text-peach">{winner.amount.toLocaleString()} {currency}</span>
          </div>
          <div className="h-8 w-px bg-mist/[0.1]" />
          <div>
            <span className="block text-[10px] uppercase tracking-[0.14em] text-shade">
              {t('auction.poolShare')}
            </span>
            <span className="text-xl font-bold text-mint">{percent.toFixed(1)}%</span>
          </div>
        </div>

        {/* Кнопки действий */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={resetWinner}
            className={`${btnPrimary} px-8 py-3 text-sm font-semibold shadow-lg shadow-peach/25`}
          >
            {t('auction.confirmWinner')}
          </button>
          <button
            type="button"
            onClick={resetWinner}
            className={`${btnGhost} px-5 py-3 text-sm text-shade hover:text-mist`}
          >
            {t('auction.closeModal')}
          </button>
        </div>
      </div>
    </div>
  );
}
