import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuctionStore, AuctionLot } from '../../store/auctionStore';
import { btnPrimary } from '../../theme/publicUi';
import { IconCheck, IconClose, IconInbox, IconPencil, IconSearch, IconTrophy } from './auctionIcons';

interface AuctionLotsListProps {
  searchQuery?: string;
}

export function AuctionLotsList({ searchQuery = '' }: AuctionLotsListProps) {
  const { t } = useTranslation();
  const lots = useAuctionStore((s) => s.lots);
  const currency = useAuctionStore((s) => s.currency);
  const addBid = useAuctionStore((s) => s.addBid);
  const addLot = useAuctionStore((s) => s.addLot);
  const updateLot = useAuctionStore((s) => s.updateLot);
  const removeLot = useAuctionStore((s) => s.removeLot);

  const [customBidLotId, setCustomBidLotId] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [editingLotId, setEditingLotId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const totalBank = lots.reduce((sum, l) => sum + l.amount, 0);

  // Сортировка: сверху лоты с наибольшей суммой
  const sortedLots = [...lots].sort((a, b) => {
    if (b.amount !== a.amount) return b.amount - a.amount;
    return a.createdAt - b.createdAt;
  });

  // Фильтрация по поисковому запросу
  const cleanQuery = searchQuery.trim().toLowerCase();
  const filteredLots = cleanQuery
    ? sortedLots.filter((l) => l.title.toLowerCase().includes(cleanQuery))
    : sortedLots;

  const handleCustomSubmit = (lotId: string) => {
    const amt = parseFloat(customAmount.replace(',', '.'));
    if (!isNaN(amt) && amt > 0) {
      addBid(lotId, amt);
    }
    setCustomBidLotId(null);
    setCustomAmount('');
  };

  const handleStartEditTitle = (lot: AuctionLot) => {
    setEditingLotId(lot.id);
    setEditingTitle(lot.title);
  };

  const handleSaveTitle = (lotId: string) => {
    if (editingTitle.trim()) {
      updateLot(lotId, { title: editingTitle.trim() });
    }
    setEditingLotId(null);
  };

  if (lots.length === 0) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-mist/[0.1] bg-plum/40 p-8 text-center">
        <IconInbox className="text-shade animate-pulse" />
        <h4 className="vl-display mt-3 text-base font-bold text-mist">{t('auction.emptyLotsTitle')}</h4>
        <p className="mt-1 text-xs text-shade">{t('auction.emptyLotsSubtitle')}</p>
      </div>
    );
  }

  if (filteredLots.length === 0 && cleanQuery) {
    return (
      <div className="flex h-60 flex-col items-center justify-center rounded-3xl border border-dashed border-mist/[0.08] bg-plum/40 p-8 text-center">
        <IconSearch className="h-8 w-8 text-shade" />
        <h4 className="vl-display mt-3 text-base font-semibold text-mist">
          {t('auction.noSearchMatches')}
        </h4>
        <p className="mt-1 text-xs text-shade">
          По запросу «{searchQuery}» лотов не найдено
        </p>
        <button
          type="button"
          onClick={() => addLot(searchQuery, 0)}
          className={`${btnPrimary} mt-4 px-5 py-2 text-xs sm:text-sm font-bold`}
        >
          + Добавить «{searchQuery}»
        </button>
      </div>
    );
  }

  return (
    <div className="flex max-h-[calc(100vh-270px)] min-h-[420px] flex-col gap-2.5 overflow-y-auto pr-1.5 scrollbar-thin">
      {filteredLots.map((lot: AuctionLot) => {
        const percent = totalBank > 0 ? (lot.amount / totalBank) * 100 : 0;
        const originalIndex = sortedLots.findIndex((l) => l.id === lot.id);
        const isLeader = originalIndex === 0 && lot.amount > 0;
        const isSecond = originalIndex === 1 && lot.amount > 0;
        const isThird = originalIndex === 2 && lot.amount > 0;
        const isCustomOpen = customBidLotId === lot.id;
        const isEditing = editingLotId === lot.id;

        return (
          <div
            key={lot.id}
            className={`group relative flex shrink-0 flex-col justify-between overflow-hidden rounded-2xl border transition-all duration-200 ${
              isLeader
                ? 'border-peach/60 bg-gradient-to-r from-plum/95 via-plum/90 to-plum/95 shadow-lg shadow-peach/10 ring-1 ring-peach/25'
                : isSecond
                ? 'border-slate-400/30 bg-plum/85 hover:border-slate-400/50 hover:bg-plum/95'
                : isThird
                ? 'border-amber-600/30 bg-plum/85 hover:border-amber-600/50 hover:bg-plum/95'
                : 'border-mist/[0.08] bg-plum/65 hover:border-mist/20 hover:bg-plum/90'
            }`}
          >
            {/* Внутренняя основная строка карточки */}
            <div className="flex items-center justify-between gap-3.5 px-4 py-3 sm:px-4.5">
              {/* Левая часть: Ранг, Название, Донатер, Сумма и Процент */}
              <div className="relative z-10 flex min-w-0 flex-1 items-center gap-3.5">
                {/* Бейдж места / Корона */}
                <div
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-num text-xs sm:text-sm font-black transition-transform group-hover:scale-105 ${
                    isLeader
                      ? 'bg-gradient-to-tr from-amber-500 via-peach to-amber-300 text-dusk shadow-md shadow-peach/30'
                      : isSecond
                      ? 'bg-gradient-to-tr from-slate-400 via-slate-200 to-slate-300 text-dusk shadow-sm'
                      : isThird
                      ? 'bg-gradient-to-tr from-amber-700 via-amber-600 to-amber-500 text-mist shadow-sm'
                      : 'border border-mist/[0.08] bg-dusk/80 text-shade'
                  }`}
                  style={{
                    borderLeft: !isLeader && !isSecond && !isThird ? `3px solid ${lot.color}` : undefined,
                  }}
                >
                  {isLeader ? <IconTrophy className="h-4 w-4" /> : `#${originalIndex + 1}`}
                </div>

                <div className="min-w-0 flex-1">
                  {/* Заголовок лота / Инлайн редактирование */}
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 py-0.5">
                      <input
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={() => handleSaveTitle(lot.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveTitle(lot.id);
                          if (e.key === 'Escape') setEditingLotId(null);
                        }}
                        autoFocus
                        className="w-full rounded-lg border border-peach/50 bg-dusk px-2.5 py-1 text-sm font-bold text-mist outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveTitle(lot.id)}
                        className="rounded-lg bg-peach px-2 py-1 text-xs font-bold text-dusk"
                      >
                        <IconCheck className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <h4
                        className="truncate font-bold text-mist text-sm sm:text-base cursor-pointer hover:text-peach transition-colors"
                        onClick={() => handleStartEditTitle(lot)}
                        title="Нажмите, чтобы отредактировать название"
                      >
                        {lot.title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleStartEditTitle(lot)}
                        className="opacity-0 transition-opacity text-shade hover:text-peach group-hover:opacity-80"
                        title="Редактировать"
                      >
                        <IconPencil />
                      </button>
                    </div>
                  )}

                  {/* Сумма ставки и процент доли */}
                  <div className="mt-1 flex items-center gap-2 font-num text-xs sm:text-sm">
                    <span className="font-black text-peach tracking-tight text-sm sm:text-[15px]">
                      {lot.amount.toLocaleString()}{' '}
                      <span className="text-xs font-bold opacity-80">{currency}</span>
                    </span>
                    <span className="text-shade/60">•</span>
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[11px] font-bold"
                      style={{
                        backgroundColor: `${lot.color}18`,
                        color: lot.color,
                        border: `1px solid ${lot.color}35`,
                      }}
                    >
                      {percent.toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Правая часть: Кнопки быстрых ставок */}
              <div className="relative z-10 flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => addBid(lot.id, 50)}
                  className="rounded-xl border border-mist/[0.08] bg-dusk/70 px-2.5 py-1.5 font-num text-xs font-bold text-haze transition-all hover:border-peach/40 hover:bg-peach/10 hover:text-peach active:scale-95 shadow-sm"
                >
                  +50
                </button>
                <button
                  type="button"
                  onClick={() => addBid(lot.id, 100)}
                  className="rounded-xl border border-mist/[0.08] bg-dusk/70 px-2.5 py-1.5 font-num text-xs font-bold text-haze transition-all hover:border-peach/40 hover:bg-peach/10 hover:text-peach active:scale-95 shadow-sm"
                >
                  +100
                </button>
                <button
                  type="button"
                  onClick={() => addBid(lot.id, 500)}
                  className="rounded-xl border border-mist/[0.08] bg-dusk/70 px-2.5 py-1.5 font-num text-xs font-bold text-haze transition-all hover:border-peach/40 hover:bg-peach/10 hover:text-peach active:scale-95 shadow-sm"
                >
                  +500
                </button>
                <button
                  type="button"
                  onClick={() => addBid(lot.id, 1000)}
                  className="hidden rounded-xl border border-mist/[0.08] bg-dusk/70 px-2.5 py-1.5 font-num text-xs font-bold text-haze transition-all hover:border-peach/40 hover:bg-peach/10 hover:text-peach active:scale-95 shadow-sm sm:inline-block"
                >
                  +1K
                </button>

                {/* Своя сумма */}
                {isCustomOpen ? (
                  <div className="flex items-center gap-1">
                    <div className="relative">
                      <input
                        type="number"
                        value={customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        placeholder={currency}
                        autoFocus
                        className="w-18 rounded-xl border border-peach/50 bg-dusk px-2 py-1 font-num text-xs font-bold text-mist outline-none"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleCustomSubmit(lot.id);
                          if (e.key === 'Escape') setCustomBidLotId(null);
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCustomSubmit(lot.id)}
                      className="rounded-xl bg-peach px-2 py-1 font-num text-xs font-bold text-dusk hover:bg-peach/90"
                    >
                      ✓
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCustomBidLotId(lot.id)}
                    className="rounded-xl border border-mist/[0.08] bg-dusk/70 px-2 py-1.5 font-num text-xs font-medium text-shade hover:text-mist hover:border-mist/20 active:scale-95 transition-all shadow-sm"
                    title={t('auction.customBid')}
                  >
                    +…
                  </button>
                )}

                {/* Удалить лот */}
                <button
                  type="button"
                  onClick={() => removeLot(lot.id)}
                  className="rounded-xl p-1.5 text-shade opacity-0 transition-all hover:bg-rose/10 hover:text-rose group-hover:opacity-100"
                  title={t('auction.deleteLot')}
                >
                  <IconClose className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Тонкий прогресс-бар доли лота внизу карточки */}
            <div className="h-1 w-full bg-dusk/60 overflow-hidden">
              <div
                className="h-full transition-all duration-500 rounded-r-full"
                style={{
                  width: `${Math.max(percent > 0 ? 1 : 0, percent)}%`,
                  backgroundColor: lot.color,
                  boxShadow: isLeader ? `0 0 8px ${lot.color}` : undefined,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
