import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuctionStore } from '../../store/auctionStore';
import { btnGhost, btnPrimary } from '../../theme/publicUi';
import { IconCheck, IconClose, IconList, IconPencil, IconSearch } from './auctionIcons';

const PRESET_CURRENCIES = ['₽', 'pts', '$', '€'];

interface AuctionControlBarProps {
  onOpenBulk: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export function AuctionControlBar({
  onOpenBulk,
  searchQuery,
  onSearchChange,
}: AuctionControlBarProps) {
  const { t } = useTranslation();
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [isEditingCurrency, setIsEditingCurrency] = useState(false);
  const [customCurrencyInput, setCustomCurrencyInput] = useState('');

  const addLot = useAuctionStore((s) => s.addLot);
  const clearLots = useAuctionStore((s) => s.clearLots);
  const lotsCount = useAuctionStore((s) => s.lots.length);
  const currency = useAuctionStore((s) => s.currency);
  const setCurrency = useAuctionStore((s) => s.setCurrency);

  const handleAddLot = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const amt = parseFloat(newAmount.replace(',', '.')) || 0;
    addLot(newTitle.trim(), amt);
    setNewTitle('');
    setNewAmount('');
  };

  const handleCustomCurrencySubmit = (e: FormEvent) => {
    e.preventDefault();
    if (customCurrencyInput.trim()) {
      setCurrency(customCurrencyInput.trim());
    }
    setIsEditingCurrency(false);
    setCustomCurrencyInput('');
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Строка 1: Поиск лотов + Быстрый выбор валюты + Служебные кнопки */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Поле поиска лота */}
        <div className="relative min-w-[180px] flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-shade">
            <IconSearch />
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('auction.searchPlaceholder')}
            className="w-full rounded-xl border border-mist/[0.08] bg-dusk/70 py-2 pl-9 pr-8 text-xs sm:text-sm text-mist outline-none transition-colors placeholder:text-shade focus:border-peach/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute inset-y-0 right-2.5 grid place-items-center text-xs text-shade hover:text-mist"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Переключатель валюты */}
        <div className="flex items-center gap-1 rounded-xl border border-mist/[0.08] bg-dusk/70 p-1">
          {PRESET_CURRENCIES.map((curr) => {
            const isSelected = currency === curr;
            return (
              <button
                key={curr}
                type="button"
                onClick={() => setCurrency(curr)}
                className={`rounded-lg px-2 py-1 font-num text-xs font-bold transition-all ${
                  isSelected
                    ? 'bg-peach text-dusk shadow-sm'
                    : 'text-shade hover:text-mist hover:bg-mist/10'
                }`}
                title={`Установить валюту: ${curr}`}
              >
                {curr}
              </button>
            );
          })}

          {/* Своя валюта */}
          {isEditingCurrency ? (
            <form onSubmit={handleCustomCurrencySubmit} className="flex items-center gap-1">
              <input
                type="text"
                value={customCurrencyInput}
                onChange={(e) => setCustomCurrencyInput(e.target.value)}
                placeholder="валюта"
                autoFocus
                onBlur={() => setIsEditingCurrency(false)}
                className="w-16 rounded-md border border-peach/50 bg-plum px-1.5 py-0.5 text-[11px] font-bold text-peach outline-none"
              />
              <button
                type="submit"
                className="rounded-md bg-peach px-1.5 py-0.5 text-[11px] font-bold text-dusk"
              >
                <IconCheck className="h-3 w-3" />
              </button>
            </form>
          ) : (
            !PRESET_CURRENCIES.includes(currency) ? (
              <button
                type="button"
                onClick={() => {
                  setCustomCurrencyInput(currency);
                  setIsEditingCurrency(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-peach px-2 py-1 font-num text-xs font-bold text-dusk shadow-sm"
                title="Нажмите для смены валюты"
              >
                {currency}
                <IconPencil className="h-3 w-3 text-dusk/80" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCustomCurrencyInput('');
                  setIsEditingCurrency(true);
                }}
                className="rounded-lg px-1.5 py-1 text-xs text-shade hover:text-mist hover:bg-mist/10"
                title="Своя валюта"
              >
                +…
              </button>
            )
          )}
        </div>

        {/* Кнопки списка и очистки */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenBulk}
            className={`${btnGhost} inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-haze hover:text-mist`}
          >
            <IconList />
            {t('auction.bulkImportBtn')}
          </button>
          {lotsCount > 0 && (
            <button
              type="button"
              onClick={clearLots}
              className="rounded-xl px-2 py-1.5 text-xs text-shade transition-colors hover:text-rose hover:bg-rose/10"
              title={t('auction.clearAllLots')}
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="rounded-xl bg-dusk/70 px-2.5 py-1 font-num text-xs font-bold text-shade">
            {lotsCount} {t('auction.lotsCount')}
          </span>
        </div>
      </div>

      {/* Строка 2: Форма добавления нового лота */}
      <form
        onSubmit={handleAddLot}
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-mist/[0.08] bg-plum/90 p-2 shadow-inner"
      >
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={t('auction.addLotPlaceholder')}
          className="min-w-[160px] flex-1 rounded-xl border border-mist/[0.08] bg-dusk/90 px-3.5 py-2 text-xs sm:text-sm text-mist outline-none placeholder:text-shade focus:border-peach/40"
        />
        <div className="relative">
          <input
            type="number"
            value={newAmount}
            onChange={(e) => setNewAmount(e.target.value)}
            placeholder={`0 ${currency}`}
            min="0"
            className="w-24 rounded-xl border border-mist/[0.08] bg-dusk/90 py-2 pl-3 pr-7 font-num text-xs sm:text-sm text-mist outline-none placeholder:text-shade focus:border-peach/40 sm:w-28"
          />
          <span className="pointer-events-none absolute inset-y-0 right-2.5 grid place-items-center text-xs font-bold text-peach/70">
            {currency}
          </span>
        </div>
        <button
          type="submit"
          disabled={!newTitle.trim()}
          className={`${btnPrimary} shrink-0 px-4 py-2 text-xs sm:text-sm font-bold shadow-md shadow-peach/15`}
        >
          {t('auction.addLotBtn')}
        </button>
      </form>
    </div>
  );
}
