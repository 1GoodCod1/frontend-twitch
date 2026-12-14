import { useEffect, useState } from 'react';
import { DashboardNavSlotContext } from './DashboardNavSlot';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useGiveawaysStore } from '../store/giveawaysStore';
import { useWinnersStore } from '../store/winnersStore';
import { authApi } from '../api/auth.api';
import { assistantApi, type StreamerAssistant } from '../api/assistant.api';
import { channelBotApi } from '../api/channelBot.api';
import { giveawaysApi } from '../api/giveaways.api';
import { GiveawayStatus } from '../api/giveaways.api';
import { resetRedirectFlag } from '../api/axios';
import { SocketProvider } from '../context/SocketContext';
import { useSocketContext } from '../context/useSocketContext';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { initialOf } from '../utils/deterministicAvatar';
import { notifyDepositsChanged } from '../utils/depositLedger';
import { useStreamerLayoutLive } from '../hooks/useStreamerLayoutLive';
import { StreamerNavLiveIndicator } from './StreamerNavLiveIndicator';
import { MapArtBackdrop } from './maps/MapArtBackdrop';
import { HUB_EVENTS } from '../utils/streamerHubEvents';
import { HudDropdown } from './HudDropdown';
import { SectionLauncher } from './streamer/SectionLauncher';
import { useHudSoundEnabled } from '../utils/hudSound';
import { useAppearanceStore } from '../store/appearanceStore';
import { SitesManagerModal } from './sites/SitesManagerModal';
import { AssistantManagerModal } from './assistant/AssistantManagerModal';
import { StrogoLogo } from './StrogoLogo';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY } from '../i18n';
import { APPEARANCE_STORAGE_KEY } from '../store/appearanceStore';

function LogoutIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
      />
    </svg>
  );
}

function BotChip() {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  useEffect(() => {
    let cancel = false;
    void channelBotApi
      .status()
      .then((row) => {
        if (!cancel) setShow(row.ready && (!row.enabled || row.moderator === false));
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, []);
  if (!show) return null;
  return (
    <NavLink to="/streamer/bot" className="hidden text-[12px] text-shade hover:text-mist sm:inline">
      {t('botConnect.chip')}
    </NavLink>
  );
}

function useBandTitle(): string {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  if (pathname === '/streamer/dashboard') return t('streamerHub.nav');
  if (pathname.startsWith('/streamer/airdrop')) return 'Аирдроп';
  if (pathname.startsWith('/streamer/skin-drops')) return 'Раздачи скинов';
  if (pathname.startsWith('/streamer/admin')) return 'Админка';
  if (pathname.startsWith('/streamer/bot')) return t('botConnect.title');
  if (pathname.startsWith('/streamer/commands')) return t('botCommands.title');
  if (pathname.startsWith('/streamer/deposits')) return t('depositStats.title');
  if (pathname.startsWith('/streamer/winners')) return t('winnersHistory.title');
  if (pathname.startsWith('/streamer/blocklist')) return t('blockedUsers.title');
  return t('depositStats.giveawaysNav');
}

function MenuIcon({ d }: { d: string }) {
  return (
    <svg className="hud-menu-icon" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
}

const ICON_ADMIN = 'M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6zm-2.5 9 1.8 1.8L15 10';

const LayoutContent = () => {
  const { t } = useTranslation();
  const [soundOn, setSoundOn] = useHudSoundEnabled();
  const openAppearance = useAppearanceStore((s) => s.openModal);
  const accentColor = useAppearanceStore((s) => s.accentColor);
  const bandTitle = useBandTitle();
  const user = useAuthStore((s) => s.user);
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const beginLogout = useAuthStore((s) => s.beginLogout);
  const logout = useAuthStore((s) => s.logout);
  const giveawaysRaw = useGiveawaysStore((s) => s.giveaways);
  const fetchGiveaways = useGiveawaysStore((s) => s.fetchGiveaways);
  const giveaways = Array.isArray(giveawaysRaw) ? giveawaysRaw : [];
  const { socket, disconnect } = useSocketContext();
  const { showInNav: showLiveDot, streamerLive: streamerNavLive } = useStreamerLayoutLive();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [logoutConfirmLoading, setLogoutConfirmLoading] = useState(false);
  const [navSlot, setNavSlot] = useState<HTMLDivElement | null>(null);
  const [assistantModalOpen, setAssistantModalOpen] = useState(false);
  const [pinnedAssistant, setPinnedAssistant] = useState<StreamerAssistant | null>(null);
  const isAssistantSession = user?.accessRole === 'ASSISTANT';
  const isAdminOwner = user?.role === 'ADMIN' && !isAssistantSession;

  useEffect(() => {
    let cancel = false;
    void assistantApi
      .get()
      .then((res) => {
        if (!cancel) setPinnedAssistant(res.assistant);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [user?.id]);

  // Real-time синхронизация прав ассистента, депозитов и старта розыгрышей между стримером и ассистентом
  useEffect(() => {
    if (!socket) return;
    const onAssistantUpdated = (payload?: { assistant?: StreamerAssistant | null }) => {
      if (payload && 'assistant' in payload) {
        setPinnedAssistant(payload.assistant ?? null);
      } else {
        void assistantApi
          .get()
          .then((res) => setPinnedAssistant(res.assistant))
          .catch(() => undefined);
      }
      void fetchMe();
    };
    const onDepositsUpdated = () => {
      notifyDepositsChanged();
    };
    const onGiveawayStarted = () => {
      void fetchGiveaways();
    };

    socket.on('assistant-updated', onAssistantUpdated);
    socket.on('deposits-updated', onDepositsUpdated);
    socket.on('giveaway-started', onGiveawayStarted);
    return () => {
      socket.off('assistant-updated', onAssistantUpdated);
      socket.off('deposits-updated', onDepositsUpdated);
      socket.off('giveaway-started', onGiveawayStarted);
    };
  }, [socket, fetchMe, fetchGiveaways]);

  // «Ассистент» с главной кабинета и из лаунчера разделов
  useEffect(() => {
    const onAssistant = () => setAssistantModalOpen(true);
    window.addEventListener(HUB_EVENTS.assistant, onAssistant);
    return () => window.removeEventListener(HUB_EVENTS.assistant, onAssistant);
  }, []);

  const activeGiveaways = giveaways.filter((g) => g.status === GiveawayStatus.ACTIVE);
  const hasActiveGiveaways = activeGiveaways.length > 0;

  const doLogout = async () => {
    // 1. Мгновенно скрываем защищённый UI и разрываем сокет, но НЕ редиректим до ответа сервера
    beginLogout();
    useGiveawaysStore.getState().reset();
    useWinnersStore.getState().reset();
    try {
      disconnect();
      // 2. Сначала гарантированно завершаем сессию на сервере и очищаем httpOnly cookies
      await authApi.logout().catch(() => {});

      let savedLang: string | null = null;
      let savedAppearance: string | null = null;
      let savedSound: string | null = null;
      try {
        savedLang = localStorage.getItem(LANG_STORAGE_KEY);
        savedAppearance = localStorage.getItem(APPEARANCE_STORAGE_KEY);
        savedSound = localStorage.getItem('strogo-hud-sound');
      } catch {
        /* ignore */
      }
      localStorage.clear();
      sessionStorage.clear();
      if (savedLang === 'en' || savedLang === 'ru') {
        try {
          localStorage.setItem(LANG_STORAGE_KEY, savedLang);
        } catch {
          /* ignore */
        }
      }
      if (savedAppearance) {
        try {
          localStorage.setItem(APPEARANCE_STORAGE_KEY, savedAppearance);
        } catch {
          /* ignore */
        }
      }
      if (savedSound) {
        try {
          localStorage.setItem('strogo-hud-sound', savedSound);
        } catch {
          /* ignore */
        }
      }
      resetRedirectFlag();
    } catch (_error) {}
    logout();
    window.location.replace('/streamer/login');
  };

  const handleLogout = () => {
    if (hasActiveGiveaways && !isAssistantSession) {
      setShowLogoutConfirm(true);
      return;
    }
    void doLogout();
  };

  const handleLogoutConfirm = async () => {
    setLogoutConfirmLoading(true);
    try {
      await giveawaysApi.endAll();
    } catch (_e) {
    } finally {
      setLogoutConfirmLoading(false);
    }
    setShowLogoutConfirm(false);
    await doLogout();
  };

  return (
    <div className="vl stv-shell relative flex h-screen min-h-0 flex-col overflow-hidden">
      <MapArtBackdrop />

      <DashboardNavSlotContext.Provider value={navSlot}>
      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Шапка без плашек, прямо на фоне: логотип · Кабинет / Раздел ▾ (лаунчер, Ctrl+K) · кнопки страницы · эфир · профиль.
          Оформление, звук, админка и выход — только в меню аватара */}
      <header className="relative z-40 shrink-0 px-3 pt-3">
        <h1 className="sr-only">{bandTitle}</h1>
        <div className="mx-auto flex w-fit max-w-full items-center gap-3 py-1">
          <StrogoLogo to="/" size="sm" className="shrink-0 px-1" />
          <SectionLauncher
            login={(user?.twitchUsername || user?.twitchChannelName || '').toLowerCase()}
            isAdmin={isAdminOwner}
          />
          <div ref={setNavSlot} className="flex min-w-0 items-center gap-2 empty:hidden" />
          {showLiveDot && <StreamerNavLiveIndicator streamerLive={streamerNavLive} />}
          <BotChip />
          {user && (
            <HudDropdown
              label={user.displayName || user.twitchChannelName || t('layout.profile')}
              align="right"
              width={260}
              buttonClassName="hud-profile-btn"
              buttonContent={
                <span className="hud-profile-pic">
                  {user.profileImageUrl || user.twitchAvatar ? (
                    <img
                      src={getTwitchAvatarUrl(user.profileImageUrl || user.twitchAvatar, 70) || (user.profileImageUrl || user.twitchAvatar)}
                      alt=""
                    />
                  ) : (
                    <span className="hud-num text-sm text-peach">{initialOf(user.displayName || user.twitchChannelName || 'S')}</span>
                  )}
                </span>
              }
            >
              {(close) => (
                <>
                  <div className="hud-menu-head">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold text-mist">
                        {user.displayName || user.twitchChannelName}
                      </span>
                      {isAssistantSession && user.actor ? (
                        <span className="block truncate font-mono text-[11px] text-mint">
                          {t('layout.assistant')} @{user.actor.displayName}
                        </span>
                      ) : (
                        user.twitchChannelName && (
                          <span className="block truncate font-mono text-[11px] text-shade">twitch.tv/{user.twitchChannelName}</span>
                        )
                      )}
                    </span>
                  </div>
                  {isAdminOwner && (
                    <NavLink to="/streamer/admin" role="menuitem" className={({ isActive }) => `hud-menu-item ${isActive ? 'is-active' : ''}`}>
                      <MenuIcon d={ICON_ADMIN} />
                      <span className="flex-1">{t('layout.navAdmin')}</span>
                    </NavLink>
                  )}
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={soundOn}
                    className="hud-menu-item"
                    onClick={() => setSoundOn(!soundOn)}
                  >
                    <MenuIcon d={soundOn ? 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12' : 'M4 9h4l5-4v14l-5-4H4zm12 0 6 6m0-6-6 6'} />
                    <span className="flex-1">{t('layout.menuSound')}</span>
                    <span className={`hud-menu-switch ${soundOn ? 'is-on' : ''}`} aria-hidden />
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="hud-menu-item"
                    onClick={() => {
                      close();
                      openAppearance();
                    }}
                  >
                    <span className="hud-menu-swatch" style={{ background: accentColor }} aria-hidden />
                    <span className="flex-1">{t('layout.menuColor')}</span>
                  </button>
                  <span className="hud-menu-sep" aria-hidden />
                  <button
                    type="button"
                    role="menuitem"
                    className="hud-menu-item is-danger"
                    onClick={() => {
                      close();
                      handleLogout();
                    }}
                  >
                    <LogoutIcon className="hud-menu-icon" />
                    <span className="flex-1">{t('layout.logout')}</span>
                  </button>
                </>
              )}
            </HudDropdown>
          )}
        </div>
      </header>

      <main className="relative z-30 flex min-h-0 flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>

      {showLogoutConfirm && (
        <div className="hud-backdrop z-50">
          <div className="hud-panel hud-modal w-full max-w-md overflow-hidden p-6">
            <span className="hud-title flex items-center gap-3 text-[22px]">
              <span className="hud-stripes-live h-5 w-7" aria-hidden />
              {t('layout.logoutConfirmTitle')}
            </span>
            <p className="mt-5 text-sm leading-relaxed text-haze">{t('layout.logoutConfirmBody')}</p>
            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                disabled={logoutConfirmLoading}
                className="hud-btn hud-btn-ghost h-11 px-5 text-[15px]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleLogoutConfirm}
                disabled={logoutConfirmLoading}
                className="hud-btn hud-btn-solid-danger h-11 px-5 text-[15px]"
              >
                {logoutConfirmLoading ? t('layout.logoutConfirmBusy') : t('layout.logoutConfirmAction')}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
      <SitesManagerModal />
      <AssistantManagerModal
        open={assistantModalOpen}
        onClose={() => setAssistantModalOpen(false)}
        assistant={pinnedAssistant}
        onAssistantChanged={(next) => setPinnedAssistant(next)}
      />
      </DashboardNavSlotContext.Provider>
    </div>
  );
};

const Layout = () => {
  return (
    <SocketProvider>
      <LayoutContent />
    </SocketProvider>
  );
};

export default Layout;
