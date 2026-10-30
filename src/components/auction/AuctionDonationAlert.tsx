import { useEffect } from 'react';
import { useAuctionStore } from '../../store/auctionStore';
import toast from 'react-hot-toast';
import { IconChat, IconClose, IconDonate, IconPlus } from './auctionIcons';

export function AuctionDonationAlert() {
  const recentDonations = useAuctionStore((s) => s.recentDonations);
  const dismissDonation = useAuctionStore((s) => s.dismissDonation);
  const autoCreateLots = useAuctionStore((s) => s.autoCreateLotsFromDonations);
  const addLot = useAuctionStore((s) => s.addLot);
  const currency = useAuctionStore((s) => s.currency);

  useEffect(() => {
    if (recentDonations.length === 0) return;
    const latest = recentDonations[0];
    const duration = autoCreateLots ? 5000 : 12000;
    const timer = setTimeout(() => {
      dismissDonation(latest.id);
    }, duration);
    return () => clearTimeout(timer);
  }, [recentDonations, dismissDonation, autoCreateLots]);

  if (recentDonations.length === 0) return null;

  const current = recentDonations[0];

  const handleManualAddLot = () => {
    let cleanTitle = (current.message || '').replace(/^([!#]\w+\s*)/, '').trim();
    if (!cleanTitle) {
      cleanTitle = `Лот от ${current.username}`;
    }
    addLot(cleanTitle, current.amount, current.username);
    toast.success(`Создан лот «${cleanTitle}» (+${current.amount.toLocaleString()} ${currency})`);
    dismissDonation(current.id);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 flex max-w-sm flex-col gap-2">
      <div
        key={current.id}
        className="vl-rise flex flex-col gap-2.5 rounded-3xl border border-peach/40 bg-plum/95 p-4 shadow-2xl backdrop-blur-xl ring-1 ring-peach/20"
      >
        <div className="flex items-start gap-3.5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-peach/15 text-peach">
            {current.source === 'twitch_points' ? (
              <IconChat className="h-5 w-5 text-lilac" />
            ) : (
              <IconDonate className="h-5 w-5" />
            )}
          </div>

          <div className="min-w-0 flex-1 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-bold text-mist text-xs">
                {current.username}
              </span>
              <span className="font-num text-xs font-black text-peach shrink-0">
                +{current.amount.toLocaleString()} {current.currency || currency}
              </span>
            </div>

            <p className="mt-1 truncate text-xs text-haze">
              {current.message || 'Без сообщения'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => dismissDonation(current.id)}
            className="rounded-lg p-1 text-shade opacity-60 hover:opacity-100 hover:text-mist transition-opacity"
            title="Закрыть оповещение"
          >
            <IconClose className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Кнопка ручного добавления (отображается, только когда Авто-лоты ВЫКЛЮЧЕНЫ) */}
        {!autoCreateLots && (
          <div className="flex items-center justify-end border-t border-mist/[0.06] pt-2">
            <button
              type="button"
              onClick={handleManualAddLot}
              className="flex items-center gap-1.5 rounded-xl bg-peach/15 px-3 py-1.5 text-xs font-bold text-peach hover:bg-peach/25 transition-colors shadow-sm"
            >
              <IconPlus className="h-3.5 w-3.5" />
              <span>Создать лот из доната</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
