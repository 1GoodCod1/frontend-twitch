import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useViewerAuthStore } from '../../store/viewerAuthStore';
import { viewerAuthApi } from '../../api/viewerAuth.api';
import { authApi } from '../../api/auth.api';
import { resetRedirectFlag } from '../../api/axios';
import { useGiveawaysStore } from '../../store/giveawaysStore';
import { useWinnersStore } from '../../store/winnersStore';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { initialOf } from '../../utils/deterministicAvatar';
import { btnTwitch } from '../../theme/publicUi';

function TwitchGlyph() {
  return (
    <svg className="h-3.5 w-3.5 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden>
      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
    </svg>
  );
}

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

/** Профиль в шапке: одна плашка — аватар, ник (на широком экране) и выход */
function AccountPill({
  to,
  name,
  avatar,
  title,
  dotClass,
  onLogout,
  logoutLabel,
  busy = false,
}: {
  to: string;
  name: string;
  avatar?: string | null;
  title: string;
  dotClass: string;
  onLogout: () => void;
  logoutLabel: string;
  busy?: boolean;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      <Link
        to={to}
        title={title}
        aria-label={title}
        className="group flex items-center gap-2 rounded-xl py-1 pl-1 pr-1.5 transition-colors hover:bg-white/[0.06] lg:pr-2.5"
      >
        <span className="relative block h-7 w-7 shrink-0">
          {avatar ? (
            <img src={getTwitchAvatarUrl(avatar, 70) || avatar} alt="" className="h-7 w-7 rounded-full object-cover" />
          ) : (
            <span className="grid h-7 w-7 place-items-center rounded-full bg-kick-soft font-num text-xs font-bold text-peach">
              {initialOf(name)}
            </span>
          )}
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-[var(--color-canvas)] ${dotClass}`}
            aria-hidden
          />
        </span>
        <span className="hidden max-w-[120px] truncate text-[13px] font-semibold text-mist lg:block">{name}</span>
      </Link>
      <button
        type="button"
        onClick={onLogout}
        disabled={busy}
        title={logoutLabel}
        aria-label={logoutLabel}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-shade transition-colors hover:bg-rose/10 hover:text-rose disabled:cursor-wait disabled:opacity-50"
      >
        <LogoutIcon className="h-4 w-4" />
      </button>
    </div>
  );
}

export function PublicNavAuth() {
  const { t } = useTranslation();
  const streamer = useAuthStore((s) => s.user);
  const isStreamerAuth = useAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const fetchStreamerMe = useAuthStore((s) => s.fetchMe);
  const logoutStreamer = useAuthStore((s) => s.logout);

  const viewer = useViewerAuthStore((s) => s.viewer);
  const isViewerAuth = useViewerAuthStore((s) => s.isAuthenticated);
  const viewerSessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchViewerMe = useViewerAuthStore((s) => s.fetchMe);
  const logoutViewer = useViewerAuthStore((s) => s.logout);
  const [loggingOut, setLoggingOut] = useState(false);

  /**
   * Выход из шапки: раньше для стримера чистилось только состояние в браузере — cookie оставалась,
   * и после перезагрузки снова был вход. Теперь закрываем на сервере обе сессии (стример и зритель),
   * иначе после выхода стримера сразу всплывал профиль зрителя.
   */
  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await Promise.allSettled([
        isStreamerAuth ? authApi.logout() : Promise.resolve(),
        logoutViewer(), // сам вызывает /auth/viewer/logout и чистит состояние
      ]);
    } finally {
      logoutStreamer();
      useGiveawaysStore.getState().reset();
      useWinnersStore.getState().reset();
      resetRedirectFlag();
      setLoggingOut(false);
    }
    // Из личных кабинетов — на главную, на публичных страницах остаёмся
    const path = window.location.pathname;
    if (path.startsWith('/streamer') || path.startsWith('/viewer')) window.location.replace('/');
  };

  // Инициализация проверки сессий если они еще не запускались
  useEffect(() => {
    if (!sessionChecked) {
      void fetchStreamerMe();
    }
    if (!viewerSessionChecked) {
      void fetchViewerMe();
    }
  }, [sessionChecked, viewerSessionChecked, fetchStreamerMe, fetchViewerMe]);

  // 1. Стример
  if (isStreamerAuth && streamer) {
    const name =
      streamer.displayName || streamer.twitchChannelName || streamer.twitchUsername || streamer.username || 'Стример';
    return (
      <AccountPill
        to="/streamer/dashboard"
        name={name}
        avatar={streamer.profileImageUrl}
        title={`${name} — ${t('public.cabinet')}`}
        dotClass="bg-emerald-500"
        onLogout={() => void handleLogout()}
        logoutLabel={t('layout.logout')}
        busy={loggingOut}
      />
    );
  }

  // 2. Зритель
  if (isViewerAuth && viewer) {
    const name = viewer.twitchUsername || 'Зритель';
    return (
      <AccountPill
        to="/viewer/dashboard"
        name={name}
        avatar={viewer.twitchAvatar}
        title={`${name} — ${t('welcome.viewerCabinetTitle')}`}
        dotClass="bg-lilac"
        onLogout={() => void handleLogout()}
        logoutLabel={t('layout.logout')}
        busy={loggingOut}
      />
    );
  }

  // 3. Пока ни одна проверка не завершилась — заглушка скелетона
  if (!sessionChecked && !viewerSessionChecked) {
    return <div className="h-8 w-16 animate-pulse rounded-full bg-mist/[0.06]" />;
  }

  // 4. Проверка завершена и никто не залогинен — компактная кнопка входа
  return (
    <button
      type="button"
      onClick={() => viewerAuthApi.login()}
      className={`${btnTwitch} h-8 shrink-0 px-3 text-xs font-bold shadow-md shadow-[#9146FF]/20 sm:px-3.5`}
      aria-label={t('public.loginTwitch')}
    >
      <TwitchGlyph />
      {/* На телефоне коротко — длинная надпись раздвигала шапку шире экрана */}
      <span className="lg:hidden">{t('public.loginShort')}</span>
      <span className="hidden lg:inline">{t('public.loginTwitch')}</span>
    </button>
  );
}
