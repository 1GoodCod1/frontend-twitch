import { useState, useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useAuctionStore } from '../store/auctionStore';
import { useAuthStore } from '../store/authStore';
import { daService } from '../services/donationAlertsService';
import { Container, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { AuctionHeader } from '../components/auction/AuctionHeader';
import { AuctionControlBar } from '../components/auction/AuctionControlBar';
import { AuctionLotsList } from '../components/auction/AuctionLotsList';
import { AuctionWheel } from '../components/auction/AuctionWheel';
import { AuctionBulkImportModal } from '../components/auction/AuctionBulkImportModal';
import { AuctionIntegrationsModal } from '../components/auction/AuctionIntegrationsModal';
import { AuctionDonationAlert } from '../components/auction/AuctionDonationAlert';
import { api } from '../api/axios';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { IconCheck, IconChat, IconDonate, IconPencil, IconPlus } from '../components/auction/auctionIcons';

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
  const twitchReady = useAuthStore((s) => s.isAuthenticated);

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [showIntegrationsModal, setShowIntegrationsModal] = useState(false);
  const [integrationTab, setIntegrationTab] = useState<'da' | 'twitch'>('da');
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
      // Вход должен быть начат с этой страницы (метка совпадает) — иначе чужой сайт мог подсунуть свой аккаунт
      const expected = sessionStorage.getItem('da_oauth_state');
      sessionStorage.removeItem('da_oauth_state');
      if (!expected || params.get('state') !== expected) {
        toast.error('Вход в DonationAlerts не подтверждён — начните подключение заново');
        return;
      }

      api
        .post('/auth/donationalerts/token', { code, redirect_uri: redirectUri })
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
    if (!daConnected && daEnabled) setDaEnabled(false);
  }, [daConnected, daEnabled, setDaEnabled]);

  useEffect(() => {
    if (!twitchReady && twitchEnabled) setTwitchEnabled(false);
  }, [twitchReady, twitchEnabled, setTwitchEnabled]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      // Пробел на кнопке/ссылке нажимает её — таймер не трогаем (раньше срабатывало и то и другое)
      if (
        ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(target.tagName) ||
        target.isContentEditable ||
        target.closest('[role="dialog"], [role="switch"]')
      ) {
        if (e.key === 'Escape') {
          setShowBulkModal(false);
          setShowIntegrationsModal(false);
        }
        return;
      }

      if (e.code === 'Space' && !showBulkModal && !showIntegrationsModal && !e.repeat) {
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
  }, [status, startTimer, pauseTimer, showBulkModal, showIntegrationsModal]);

  const openIntegration = (tab: 'da' | 'twitch') => {
    setIntegrationTab(tab);
    setShowIntegrationsModal(true);
  };

  const intake: {
    key: string;
    on: boolean;
    set: (v: boolean) => void;
    available: boolean;
    icon: ReactNode;
    label: string;
    hint: string;
    tone: string;
    onLocked: () => void;
  }[] = [
    {
      key: 'da',
      on: daConnected && daEnabled,
      set: setDaEnabled,
      available: daConnected,
      icon: <IconDonate className="h-4 w-4" />,
      label: 'Донаты',
      hint: daConnected ? 'Ставки из донатов' : 'Сначала подключите DonationAlerts',
      tone: 'text-peach',
      onLocked: () => openIntegration('da'),
    },
    {
      key: 'tw',
      on: twitchReady && twitchEnabled,
      set: setTwitchEnabled,
      available: twitchReady,
      icon: <IconChat className="h-4 w-4" />,
      label: 'Twitch',
      hint: twitchReady ? 'Баллы канала и чат' : 'Сначала войдите через Twitch',
      tone: 'text-lilac',
      onLocked: () => openIntegration('twitch'),
    },
    {
      key: 'auto',
      on: autoCreateLots,
      set: setAutoCreateLots,
      available: true,
      icon: <IconPlus className="h-4 w-4" />,
      label: 'Авто-лоты',
      hint: 'Новый лот из доната, если такого нет',
      tone: 'text-mint',
      onLocked: () => {},
    },
  ];

  const titleNode = isEditingTitle ? (
    <div className="flex w-full max-w-md items-center gap-2">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoFocus
        onBlur={() => setIsEditingTitle(false)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setIsEditingTitle(false);
        }}
        className="h-10 w-full rounded-xl bg-[var(--hud-bg-3)] px-3 text-lg font-bold text-mist outline-none ring-1 ring-[var(--color-kick)]"
      />
      <button
        type="button"
        onClick={() => setIsEditingTitle(false)}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-kick text-[var(--stv-on-accent)]"
      >
        <IconCheck className="h-4 w-4" />
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setIsEditingTitle(true)}
      className="group flex min-w-0 items-center gap-2 text-left"
      title={t('auction.editTitle')}
    >
      <h1 className="m-0 truncate text-2xl font-black tracking-tight text-mist sm:text-[1.75rem]">{title}</h1>
      <span className="shrink-0 text-shade opacity-0 transition-opacity group-hover:opacity-100">
        <IconPencil />
      </span>
    </button>
  );

  return (
    <PublicPage>
      <PublicNav width="max">
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="max" className="flex flex-col gap-4 py-4 sm:py-5">
          {/* 1. Полоса: название · таймер · банк · интеграции */}
          <AuctionHeader title={titleNode} />

          {/* 2. Рабочая зона: лоты на всю ширину слева, колесо справа */}
          {/* Телефон: колесо → лоты → приём ставок; компьютер: лоты слева на всю высоту, справа колесо и приём */}
          <div className="vl-rise grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_26rem] 2xl:grid-cols-[minmax(0,1fr)_30rem]">
            <section className="order-2 flex h-full min-h-0 min-w-0 flex-col gap-3 rounded-2xl bg-[var(--hud-bg-solid)] p-3 sm:p-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
              <AuctionControlBar
                onOpenBulk={() => setShowBulkModal(true)}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />
              <AuctionLotsList searchQuery={searchQuery} />
            </section>

            <div className="order-1 lg:col-start-2 lg:row-start-1">
              <AuctionWheel />
            </div>

            {/* Приём ставок */}
            <aside className="order-3 lg:col-start-2 lg:row-start-2">
              <div className="rounded-2xl bg-[var(--hud-bg-solid)] p-2">
                <div className="px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-wider text-shade">
                  Приём ставок
                </div>
                {intake.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    role="switch"
                    aria-checked={row.available && row.on}
                    aria-disabled={!row.available}
                    onClick={() => {
                      if (!row.available) {
                        row.onLocked();
                        return;
                      }
                      row.set(!row.on);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      row.available ? 'hover:bg-white/[0.04]' : 'opacity-45'
                    }`}
                  >
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--hud-bg-3)] ${row.tone}`}
                    >
                      {row.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-mist">{row.label}</span>
                      <span className="block truncate text-xs text-shade">{row.hint}</span>
                    </span>
                    <span
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        row.available && row.on ? 'bg-kick' : 'bg-white/[0.12]'
                      }`}
                      aria-hidden
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200 ${
                          row.available && row.on ? 'left-[1.375rem]' : 'left-0.5'
                        }`}
                      />
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-3 rounded-2xl bg-[var(--hud-bg-solid)] p-2">
                <div className="px-3 pb-1 pt-2 text-[12px] font-semibold uppercase tracking-wider text-shade">
                  Интеграции
                </div>
                <button
                  type="button"
                  onClick={() => openIntegration('da')}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--hud-bg-3)] text-peach">
                    <IconDonate className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-mist">DonationAlerts</span>
                    <span className="block truncate text-xs text-shade">
                      {daConnected ? 'Подключено' : 'Не подключено'}
                    </span>
                  </span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${daConnected ? 'bg-mint' : 'bg-shade/50'}`} aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => openIntegration('twitch')}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--hud-bg-3)] text-lilac">
                    <IconChat className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-mist">Twitch</span>
                    <span className="block truncate text-xs text-shade">
                      {twitchReady ? 'Аккаунт подключён' : 'Нужен вход'}
                    </span>
                  </span>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${twitchReady ? 'bg-mint' : 'bg-shade/50'}`} aria-hidden />
                </button>
              </div>
            </aside>
          </div>
        </Container>
      </main>

      {/* Модалки */}
      {showBulkModal && <AuctionBulkImportModal onClose={() => setShowBulkModal(false)} />}
      {showIntegrationsModal && (
        <AuctionIntegrationsModal initialTab={integrationTab} onClose={() => setShowIntegrationsModal(false)} />
      )}
      <AuctionDonationAlert />
    </PublicPage>
  );
}
