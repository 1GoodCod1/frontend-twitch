import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useAuctionStore, AuctionLot } from '../../store/auctionStore';
import { btnPrimary } from '../../theme/publicUi';
import { IconCheck, IconClose, IconInbox, IconPencil, IconSearch } from './auctionIcons';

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
  const restoreLots = useAuctionStore((s) => s.restoreLots);

  /** Удаление без подтверждения, но с кнопкой «Вернуть» на 6 секунд */
  const removeWithUndo = (lot: AuctionLot) => {
    removeLot(lot.id);
    toast(
      (tt) => (
        <span className="flex items-center gap-3">
          <span className="min-w-0 truncate">Лот «{lot.title}» удалён</span>
          <button
            type="button"
            onClick={() => {
              restoreLots([lot]);
              toast.dismiss(tt.id);
            }}
            className="shrink-0 rounded-lg bg-kick px-2.5 py-1 text-xs font-bold text-[var(--stv-on-accent)]"
          >
            Вернуть
          </button>
        </span>
      ),
      { duration: 6000 },
    );
  };

  const [customBidLotId, setCustomBidLotId] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState('');
  const [editingLotId, setEditingLotId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [autoScroll, setAutoScroll] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const pauseScrollRef = useRef(false);
  const resumeScrollRef = useRef<number | null>(null);

  const totalBank = lots.reduce((sum, l) => sum + l.amount, 0);

  // Сортировка: сверху лоты с наибольшей суммой
  const sortedLots = [...lots].sort((a, b) => {
    if (b.amount !== a.amount) return b.amount - a.amount;
    return a.createdAt - b.createdAt;
  });

  // Фильтрация по поисковому запросу
  const cleanQuery = searchQuery.trim().toLowerCase();
  const filteredLots = cleanQuery ? sortedLots.filter((l) => l.title.toLowerCase().includes(cleanQuery)) : sortedLots;

  const handleCustomSubmit = (lotId: string) => {
    const amt = parseFloat(customAmount.replace(',', '.'));
    if (!isNaN(amt) && amt > 0) {
      addBid(lotId, amt);
    }
    setCustomBidLotId(null);
    setCustomAmount('');
  };

  useEffect(() => {
    if (!autoScroll) return;
    const el = scrollerRef.current;
    if (!el) return;
    let frame = 0;
    let last = performance.now();
    let hold = 0;
    const step = (now: number) => {
      const dt = now - last;
      last = now;
      const busy = pauseScrollRef.current || editingLotId != null || customBidLotId != null;
      if (!busy && el.scrollHeight > el.clientHeight + 8) {
        if (hold > 0) {
          hold -= dt;
        } else {
          el.scrollTop += dt * 0.055;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
            hold = 800;
            el.scrollTop = 0;
          }
        }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [autoScroll, editingLotId, customBidLotId, filteredLots.length]);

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
      <div className="flex min-h-[8rem] flex-1 flex-col items-center justify-center rounded-xl bg-[var(--hud-bg-3)] px-6 py-6 text-center">
        <IconInbox className="h-8 w-8 shrink-0 text-shade opacity-60" />
        <h4 className="vl-display mt-3 text-base font-bold text-mist">{t('auction.emptyLotsTitle')}</h4>
        <p className="mt-1 text-xs text-shade">{t('auction.emptyLotsSubtitle')}</p>
      </div>
    );
  }

  if (filteredLots.length === 0 && cleanQuery) {
    return (
      <div className="flex h-60 flex-col items-center justify-center rounded-2xl bg-[var(--hud-bg-3)] p-8 text-center">
        <IconSearch className="h-8 w-8 text-shade" />
        <h4 className="vl-display mt-3 text-base font-semibold text-mist">{t('auction.noSearchMatches')}</h4>
        <p className="mt-1 text-xs text-shade">По запросу «{searchQuery}» лотов не найдено</p>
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-2 flex items-center justify-end gap-2.5 px-1">
        <span className="text-[13px] font-semibold text-haze">Автоскролл</span>
        <button
          type="button"
          role="switch"
          aria-checked={autoScroll}
          onClick={() => setAutoScroll((on) => !on)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${autoScroll ? 'bg-kick' : 'bg-white/[0.12]'}`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200 ${
              autoScroll ? 'left-[1.375rem]' : 'left-0.5'
            }`}
          />
        </button>
      </div>
      <div
        ref={scrollerRef}
        onWheel={() => {
          pauseScrollRef.current = true;
          if (resumeScrollRef.current != null) window.clearTimeout(resumeScrollRef.current);
          resumeScrollRef.current = window.setTimeout(() => {
            pauseScrollRef.current = false;
          }, 1600);
        }}
        className="vl-scroll min-h-[16rem] flex-1 overflow-y-auto overscroll-contain pr-1"
      >
        {filteredLots.map((lot: AuctionLot, index) => {
          const percent = totalBank > 0 ? (lot.amount / totalBank) * 100 : 0;
          const isCustomOpen = customBidLotId === lot.id;
          const isEditing = editingLotId === lot.id;

          return (
            <div
              key={lot.id}
              className="group relative mb-1.5 flex min-h-[3.5rem] shrink-0 items-center gap-3 overflow-hidden rounded-xl py-3 pr-3 pl-4 transition-colors hover:bg-white/[0.03]"
            >
              <span
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(90deg, color-mix(in srgb, ${lot.color} 34%, transparent) 0%, color-mix(in srgb, ${lot.color} 28%, transparent) 34%, color-mix(in srgb, ${lot.color} 8%, transparent) 52%, transparent 68%)`,
                }}
                aria-hidden
              />
              <span className="relative w-6 shrink-0 font-num text-base font-semibold text-haze">{index + 1}</span>

              <div className="relative min-w-0 flex-1">
                {isEditing ? (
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
                    className="h-8 w-full rounded-lg bg-[var(--hud-bg-solid)] px-2 text-sm font-semibold text-mist outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStartEditTitle(lot)}
                    className="flex max-w-full items-center gap-1.5 text-left"
                  >
                    <span className="truncate text-base font-semibold text-mist">{lot.title}</span>
                    <span className="shrink-0 text-shade opacity-0 transition-opacity group-hover:opacity-70">
                      <IconPencil />
                    </span>
                  </button>
                )}
              </div>

              <span className="relative shrink-0 font-num text-lg font-bold text-mist">
                {lot.amount.toLocaleString()}
                <span className="ml-1 text-sm font-semibold text-peach">{currency}</span>
                <span className="ml-2 text-sm font-semibold text-haze">{percent.toFixed(1)}%</span>
              </span>

              {isCustomOpen ? (
                <span className="relative flex items-center gap-1">
                  <input
                    type="number"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    autoFocus
                    className="h-8 w-20 rounded-lg bg-[var(--hud-bg-solid)] px-2 font-num text-xs font-bold text-mist outline-none"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCustomSubmit(lot.id);
                      if (e.key === 'Escape') setCustomBidLotId(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleCustomSubmit(lot.id)}
                    className="grid h-8 w-8 place-items-center rounded-lg bg-kick text-[var(--stv-on-accent)]"
                  >
                    <IconCheck className="h-3.5 w-3.5" />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setCustomBidLotId(lot.id)}
                  className="relative h-9 rounded-lg px-2.5 font-num text-lg font-bold text-shade transition-colors hover:text-peach"
                  title={t('auction.customBid')}
                >
                  +
                </button>
              )}

              <button
                type="button"
                onClick={() => removeWithUndo(lot)}
                className="relative grid h-8 w-8 shrink-0 place-items-center rounded-lg text-shade transition-colors hover:text-rose"
                title={t('auction.deleteLot')}
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
