import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useAuctionStore } from '../store/auctionStore';
import { daService } from '../services/donationAlertsService';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Container, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { AuctionHeader } from '../components/auction/AuctionHeader';
import { AuctionControlBar } from '../components/auction/AuctionControlBar';
import { AuctionLotsList } from '../components/auction/AuctionLotsList';
import { AuctionWheel } from '../components/auction/AuctionWheel';
import { AuctionBulkImportModal } from '../components/auction/AuctionBulkImportModal';
import { AuctionWinnerModal } from '../components/auction/AuctionWinnerModal';
import { AuctionIntegrationsModal } from '../components/auction/AuctionIntegrationsModal';
import { AuctionDonationAlert } from '../components/auction/AuctionDonationAlert';
import { api } from '../api/axios';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { btnGhost } from '../theme/publicUi';
import { IconCheck, IconChat, IconDonate, IconLink, IconPencil, IconPlus } from '../components/auction/auctionIcons';

export default function AuctionPage() {
  const { t } = useTranslation();
  const title = useAuctionStore((s) => s.title);
  const setTitle = useAuctionStore((s) => s.setTitle);
  const status = useAuctionStore((s) => s.status);
  const startTimer = useAuctionStore((s) => s.startTimer);
  const pauseTimer = useAuctionStore((s) => s.pauseTimer);
  const handleIncomingDonation = useAuctionStore((s) => s.handleIncomingDonation);
  const daToken = useAuctionStore((s) => s.daToken);
  const daConnected = useAuctionStore((s) => s.daConnected);
  const daEnabled = useAuctionStore((s) => s.daEnabled);
  const setDaEnabled = useAuctionStore((s) => s.setDaEnabled);
  const twitchEnabled = useAuctionStore((s) => s.twitchEnabled);
  const setTwitchEnabled = useAuctionStore((s) => s.setTwitchEnabled);
  const autoCreateLots = useAuctionStore((s) => s.autoCreateLotsFromDonations);
  const setAutoCreateLots = useAuctionStore((s) => s.setAutoCreateLots);

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showIntegrationsModal, setShowIntegrationsModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const handledCodeRef = useRef<string | null>(null);

  // 1. Автоматический обмен code на access_token через наш бэкенд (только 1 раз при монтировании)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code && handledCodeRef.current !== code) {
      handledCodeRef.current = code;
      const redirectUri = window.location.origin + '/auction';
      window.history.replaceState(null, '', window.location.pathname);

      api.post('/auth/donationalerts/token', { code, redirect_uri: redirectUri })
        .then((res) => {
          const token = res.data?.access_token;
          const socketToken = res.data?.socket_connection_token;
          const userId = res.data?.user_id;
          if (token) {
            useAuctionStore.getState().setDaToken(token);
            if (socketToken && userId) {
              daService.connectWithDetails(socketToken, userId, token);
            } else {
              daService.connect(token);
            }
            toast.success('DonationAlerts успешно подключен');
          }
        })
        .catch((err) => {
          console.error(err);
          toast.error('Ошибка авторизации DonationAlerts: ' + (err.response?.data?.message || err.message));
        });
    }

    // Fallback для hash токена (#access_token=...)
    if (window.location.hash.includes('access_token=')) {
      const match = window.location.hash.match(/access_token=([^&]+)/);
      if (match && match[1]) {
        const token = decodeURIComponent(match[1]);
        window.history.replaceState(null, '', window.location.pathname);
        useAuctionStore.getState().setDaToken(token);
        daService.connect(token);
        toast.success('DonationAlerts успешно подключен');
      }
    }
  }, []);

  // 2. Подписка на входящие донаты и синхронизация статуса
  useEffect(() => {
    const unsubscribeDonations = daService.subscribe((donation) => {
      handleIncomingDonation(donation);
    });

    const unsubscribeState = daService.subscribeState((state) => {
      useAuctionStore.getState().setDaConnected(state === 'connected');
    });

    if (daToken && daService.getStatus() === 'disconnected') {
      daService.connect(daToken);
    }

    return () => {
      unsubscribeDonations();
      unsubscribeState();
    };
  }, [daToken, handleIncomingDonation]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (status === 'running') {
          pauseTimer();
        } else {
          startTimer();
        }
      }

      if (e.key === 'Escape') {
        setShowBulkModal(false);
        setShowIntegrationsModal(false);
        setIsEditingTitle(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, startTimer, pauseTimer]);

  return (
    <PublicPage>
      <PublicNav width="wide">
        <LanguageSwitcher tone="soft" />
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="wide" className="py-5 sm:py-7">
          {/* Сетка рабочей зоны: Слева Колесо и Таймер, Справа Список лотов со скроллом */}
          <div className="vl-rise grid grid-cols-1 gap-6 lg:grid-cols-[440px_minmax(0,1fr)] xl:grid-cols-[480px_minmax(0,1fr)] lg:gap-7">
            {/* Левая колонка: Пульт стримера и Колесо */}
            <div className="flex flex-col gap-4">
              {/* Заголовок аукциона */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-1">
                {isEditingTitle ? (
                  <div className="flex items-center gap-2 w-full">
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      autoFocus
                      onBlur={() => setIsEditingTitle(false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') setIsEditingTitle(false);
                      }}
                      className="w-full rounded-xl border border-peach/50 bg-plum px-3 py-1.5 text-base font-bold text-mist outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setIsEditingTitle(false)}
                      className="rounded-lg bg-peach px-2.5 py-1 text-xs font-bold text-dusk"
                    >
                      <IconCheck className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="group flex items-center gap-2">
                    <h1 className="vl-display text-xl sm:text-2xl font-black text-mist">
                      {title}
                    </h1>
                    <button
                      type="button"
                      onClick={() => setIsEditingTitle(true)}
                      className="rounded-lg p-1 text-shade opacity-0 transition-opacity hover:text-peach group-hover:opacity-100"
                      title={t('auction.editTitle')}
                    >
                      <IconPencil />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowIntegrationsModal(true)}
                  className={`${btnGhost} inline-flex items-center gap-1.5 rounded-xl border-peach/30 px-3 py-1.5 text-xs sm:text-sm font-bold text-peach hover:border-peach/60 shadow-sm`}
                >
                  <IconLink className="h-3.5 w-3.5" />
                  {t('auction.integrationsBtn')}
                  <span
                    className={`ml-2 inline-block h-2 w-2 rounded-full ${
                      daConnected ? 'bg-mint animate-pulse' : 'bg-shade/40'
                    }`}
                  />
                </button>
              </div>

              {/* Таймер и кнопки времени */}
              <AuctionHeader />

              {/* Колесо Фортуны */}
              <AuctionWheel />

              {/* Быстрые ползунки включения/выключения интеграций */}
              <div className="flex flex-col gap-2.5 rounded-3xl border border-mist/[0.08] bg-plum/70 p-4 shadow-md backdrop-blur-md">
                <div className="flex items-center justify-between px-1">
                  <span className="font-num text-[11px] font-bold uppercase tracking-wider text-shade">
                    Приём ставок
                  </span>
                  <span className="font-num text-[10px] text-shade">
                    {[daEnabled && 'DA', twitchEnabled && 'Twitch', autoCreateLots && 'Авто-лоты'].filter(Boolean).join(' • ') || 'Отключено'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {/* DonationAlerts Toggle Slider */}
                  <div
                    onClick={() => {
                      const next = !daEnabled;
                      setDaEnabled(next);
                      toast(next ? 'Приём DonationAlerts включён' : 'Приём DonationAlerts выключен');
                    }}
                    className={`flex cursor-pointer select-none items-center justify-between gap-1 rounded-2xl border px-2.5 py-2 transition-all ${
                      daEnabled
                        ? 'border-peach/30 bg-peach/10 shadow-sm'
                        : 'border-mist/[0.08] bg-dusk/60 opacity-60 hover:opacity-90'
                    }`}
                    title={daEnabled ? 'DonationAlerts включен (нажмите для выключения)' : 'DonationAlerts выключен (нажмите для включения)'}
                  >
                    <div className="flex items-center gap-1.5">
                      <IconDonate className="h-3.5 w-3.5 text-peach/90" />
                      <span className="font-num text-[11px] font-bold text-mist">Донаты</span>
                    </div>
                    <div
                      className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
                        daEnabled ? 'bg-peach' : 'bg-mist/30'
                      }`}
                    >
                      <span
                        className={`inline-block h-2.5 w-2.5 transform rounded-full shadow transition duration-200 ${
                          daEnabled ? 'translate-x-2.5 bg-dusk' : 'translate-x-0 bg-mist'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Twitch Points & Chat Toggle Slider */}
                  <div
                    onClick={() => {
                      const next = !twitchEnabled;
                      setTwitchEnabled(next);
                      toast(next ? 'Приём Twitch включён' : 'Приём Twitch выключен');
                    }}
                    className={`flex cursor-pointer select-none items-center justify-between gap-1 rounded-2xl border px-2.5 py-2 transition-all ${
                      twitchEnabled
                        ? 'border-lilac/30 bg-lilac/10 shadow-sm'
                        : 'border-mist/[0.08] bg-dusk/60 opacity-60 hover:opacity-90'
                    }`}
                    title={twitchEnabled ? 'Twitch баллы/чат включен (нажмите для выключения)' : 'Twitch выключен (нажмите для включения)'}
                  >
                    <div className="flex items-center gap-1.5">
                      <IconChat className="h-3.5 w-3.5 text-lilac/90" />
                      <span className="font-num text-[11px] font-bold text-mist">Twitch</span>
                    </div>
                    <div
                      className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
                        twitchEnabled ? 'bg-lilac' : 'bg-mist/30'
                      }`}
                    >
                      <span
                        className={`inline-block h-2.5 w-2.5 transform rounded-full shadow transition duration-200 ${
                          twitchEnabled ? 'translate-x-2.5 bg-dusk' : 'translate-x-0 bg-mist'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Auto-Create Lots Toggle Slider */}
                  <div
                    onClick={() => {
                      const next = !autoCreateLots;
                      setAutoCreateLots(next);
                      toast(next ? 'Авто-создание лотов включено' : 'Авто-создание лотов выключено');
                    }}
                    className={`flex cursor-pointer select-none items-center justify-between gap-1 rounded-2xl border px-2.5 py-2 transition-all ${
                      autoCreateLots
                        ? 'border-mint/30 bg-mint/10 shadow-sm'
                        : 'border-mist/[0.08] bg-dusk/60 opacity-60 hover:opacity-90'
                    }`}
                    title={autoCreateLots ? 'Авто-лоты включены (нажмите для выключения)' : 'Авто-лоты выключены (нажмите для включения)'}
                  >
                    <div className="flex items-center gap-1.5">
                      <IconPlus className="h-3.5 w-3.5 text-mint/90" />
                      <span className="font-num text-[11px] font-bold text-mist">Авто-лоты</span>
                    </div>
                    <div
                      className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ${
                        autoCreateLots ? 'bg-mint' : 'bg-mist/30'
                      }`}
                    >
                      <span
                        className={`inline-block h-2.5 w-2.5 transform rounded-full shadow transition duration-200 ${
                          autoCreateLots ? 'translate-x-2.5 bg-dusk' : 'translate-x-0 bg-mist'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Нижняя сервисная строка */}
              <div className="flex items-center justify-between px-2 text-xs text-shade">
                <span>{t('auction.hotkeyTip')}</span>
              </div>
            </div>

            {/* Правая колонка: Список лотов со скроллом */}
            <div className="flex flex-col gap-3 rounded-3xl border border-mist/[0.08] bg-plum/50 p-4 shadow-md backdrop-blur-md sm:p-5">
              {/* Верхняя панель управления лотами */}
              <AuctionControlBar
                onOpenBulk={() => setShowBulkModal(true)}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />

              {/* Скроллируемый список лотов */}
              <div className="border-t border-mist/[0.06] pt-3">
                <AuctionLotsList searchQuery={searchQuery} />
              </div>
            </div>
          </div>
        </Container>
      </main>

      {/* Модалки */}
      {showBulkModal && <AuctionBulkImportModal onClose={() => setShowBulkModal(false)} />}
      {showIntegrationsModal && <AuctionIntegrationsModal onClose={() => setShowIntegrationsModal(false)} />}
      <AuctionWinnerModal />
      <AuctionDonationAlert />
    </PublicPage>
  );
}

