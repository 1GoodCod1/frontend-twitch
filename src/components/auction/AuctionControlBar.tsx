import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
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

export function AuctionControlBar({ onOpenBulk, searchQuery, onSearchChange }: AuctionControlBarProps) {
  const { t } = useTranslation();
  const [newTitle, setNewTitle] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [isEditingCurrency, setIsEditingCurrency] = useState(false);
  const [customCurrencyInput, setCustomCurrencyInput] = useState('');

  const addLot = useAuctionStore((s) => s.addLot);
  const clearLots = useAuctionStore((s) => s.clearLots);
  const restoreLots = useAuctionStore((s) => s.restoreLots);
  /** «Очистить всё» — в два нажатия: сначала «Точно?», потом удаление с кнопкой «Вернуть» */
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => {
    if (!confirmClear) return;
    const id = window.setTimeout(() => setConfirmClear(false), 3000);
    return () => window.clearTimeout(id);
  }, [confirmClear]);
  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    const backup = useAuctionStore.getState().lots;
    clearLots();
    toast(
      (tt) => (
        <span className="flex items-center gap-3">
          <span>Удалено лотов: {backup.length}</span>
          <button
            type="button"
            onClick={() => {
              restoreLots(backup);
              toast.dismiss(tt.id);
            }}
            className="rounded-lg bg-kick px-2.5 py-1 text-xs font-bold text-[var(--stv-on-accent)]"
          >
            Вернуть
          </button>
        </span>
      ),
      { duration: 8000 },
    );
  };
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

  const field =
    'h-11 rounded-xl bg-[var(--hud-bg-3)] text-sm text-mist outline-none ring-1 ring-transparent transition-shadow placeholder:text-shade focus:ring-[color-mix(in_srgb,var(--color-kick)_55%,transparent)]';

  return (
    <div className="flex flex-col gap-2.5">
      {/* Строка 1: добавить лот — главное действие */}
      <form onSubmit={handleAddLot} className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={t('auction.addLotPlaceholder')}
          className={`${field} min-w-0 basis-full px-4 sm:min-w-[12rem] sm:flex-1 sm:basis-auto`}
        />
        <div className="relative">
          <input
            type="number"
            value={newAmount}
            onChange={(e) => setNewAmount(e.target.value)}
            placeholder="0"
            min="0"
            className={`${field} w-32 pl-4 pr-10 font-num font-bold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-xs font-bold text-peach">
            {currency}
          </span>
        </div>
        <button
          type="submit"
          disabled={!newTitle.trim()}
          className={`${btnPrimary} h-11 flex-1 rounded-xl px-5 text-sm font-bold sm:flex-none`}
        >
          {t('auction.addLotBtn')}
        </button>
      </form>

      {/* Строка 2: поиск · валюта · вставка списком · очистить */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 basis-full sm:max-w-sm sm:flex-1 sm:basis-auto">
          <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-shade">
            <IconSearch />
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t('auction.searchPlaceholder')}
            className="h-10 w-full rounded-xl bg-[var(--hud-bg-3)] pl-9 pr-8 text-sm text-mist outline-none placeholder:text-shade"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute inset-y-0 right-2.5 grid place-items-center text-shade hover:text-mist"
            >
              <IconClose className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {/* Валюта */}
          <div className="flex h-10 items-center gap-0.5 rounded-xl bg-[var(--hud-bg-3)] p-1" title="Валюта ставок">
            {PRESET_CURRENCIES.map((curr) => (
              <button
                key={curr}
                type="button"
                onClick={() => setCurrency(curr)}
                className={`h-8 min-w-[2rem] rounded-lg px-2 font-num text-xs font-bold transition-colors ${
                  currency === curr ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
                }`}
              >
                {curr}
              </button>
            ))}
            {isEditingCurrency ? (
              <form onSubmit={handleCustomCurrencySubmit} className="flex items-center gap-1 pl-1">
                <input
                  type="text"
                  value={customCurrencyInput}
                  onChange={(e) => setCustomCurrencyInput(e.target.value)}
                  placeholder="валюта"
                  autoFocus
                  onBlur={() => setIsEditingCurrency(false)}
                  className="h-8 w-20 rounded-lg bg-[var(--hud-bg-solid)] px-2 text-xs font-bold text-mist outline-none"
                />
                <button
                  type="submit"
                  className="grid h-8 w-8 place-items-center rounded-lg bg-kick text-[var(--stv-on-accent)]"
                >
                  <IconCheck className="h-3 w-3" />
                </button>
              </form>
            ) : !PRESET_CURRENCIES.includes(currency) ? (
              <button
                type="button"
                onClick={() => {
                  setCustomCurrencyInput(currency);
                  setIsEditingCurrency(true);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-kick px-2 font-num text-xs font-bold text-[var(--stv-on-accent)]"
                title="Сменить валюту"
              >
                {currency}
                <IconPencil className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setCustomCurrencyInput('');
                  setIsEditingCurrency(true);
                }}
                className="h-8 rounded-lg px-2 text-xs text-shade hover:text-mist"
                title="Своя валюта"
              >
                +…
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenBulk}
            className={`${btnGhost} inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold text-haze hover:text-mist`}
          >
            <IconList />
            {t('auction.bulkImportBtn')}
          </button>
          {lotsCount > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold transition-colors ${
                confirmClear ? 'bg-rose text-white' : 'bg-[var(--hud-bg-3)] text-shade hover:bg-rose/10 hover:text-rose'
              }`}
              title={t('auction.clearAllLots')}
            >
              <IconClose className="h-3.5 w-3.5" />
              {confirmClear ? 'Точно очистить?' : t('auction.clear')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
