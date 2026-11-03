import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useViewerAuthStore } from '../../store/viewerAuthStore';
import { viewerAuthApi } from '../../api/viewerAuth.api';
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

  // Инициализация проверки сессий если они еще не запускались
  useEffect(() => {
    if (!sessionChecked) {
      void fetchStreamerMe();
    }
    if (!viewerSessionChecked) {
      void fetchViewerMe();
    }
  }, [sessionChecked, viewerSessionChecked, fetchStreamerMe, fetchViewerMe]);

  // 1. Если залогинен стример — чистые иконки аватарки и выхода
  if (isStreamerAuth && streamer) {
    const name = streamer.displayName || streamer.twitchChannelName || streamer.twitchUsername || streamer.username || 'Стример';
    return (
      <div className="flex items-center gap-2">
        <Link
          to="/streamer/dashboard"
          className="group relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95"
          title={`${name} — ${t('public.cabinet')}`}
          aria-label={`${name} — ${t('public.cabinet')}`}
        >
          {streamer.profileImageUrl ? (
            <img
              src={getTwitchAvatarUrl(streamer.profileImageUrl, 70) || streamer.profileImageUrl}
              alt={name}
              className="h-8 w-8 rounded-full border border-line-soft object-cover transition-all group-hover:border-peach group-hover:ring-2 group-hover:ring-peach/30"
            />
          ) : (
            <span className="grid h-8 w-8 place-items-center rounded-full border border-line-soft bg-elevated font-num text-xs font-bold text-peach transition-all group-hover:border-peach">
              {initialOf(name)}
            </span>
          )}
          {/* Индикатор статуса онлайн */}
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-canvas bg-emerald-500" />
        </Link>

        <button
          type="button"
          onClick={logoutStreamer}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-soft bg-elevated/70 text-shade transition-all hover:border-rose/50 hover:bg-rose/10 hover:text-rose active:scale-95"
          title={t('layout.logout')}
          aria-label={t('layout.logout')}
        >
          <LogoutIcon />
        </button>
      </div>
    );
  }

  // 2. Если залогинен зритель — чистые иконки аватарки и выхода
  if (isViewerAuth && viewer) {
    const name = viewer.twitchUsername || 'Зритель';
    return (
      <div className="flex items-center gap-2">
        <Link
          to="/viewer/dashboard"
          className="group relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 active:scale-95"
          title={`${name} — ${t('welcome.viewerCabinetTitle')}`}
          aria-label={`${name} — ${t('welcome.viewerCabinetTitle')}`}
        >
          {viewer.twitchAvatar ? (
            <img
              src={getTwitchAvatarUrl(viewer.twitchAvatar, 70) || viewer.twitchAvatar}
              alt={name}
              className="h-8 w-8 rounded-full border border-line-soft object-cover transition-all group-hover:border-lilac group-hover:ring-2 group-hover:ring-lilac/30"
            />
          ) : (
            <span className="grid h-8 w-8 place-items-center rounded-full border border-line-soft bg-elevated font-num text-xs font-bold text-lilac transition-all group-hover:border-lilac">
              {initialOf(name)}
            </span>
          )}
          <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-canvas bg-lilac" />
        </Link>

        <button
          type="button"
          onClick={logoutViewer}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-soft bg-elevated/70 text-shade transition-all hover:border-rose/50 hover:bg-rose/10 hover:text-rose active:scale-95"
          title={t('layout.logout')}
          aria-label={t('layout.logout')}
        >
          <LogoutIcon />
        </button>
      </div>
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
      className={`${btnTwitch} h-8 px-3.5 text-xs font-bold shadow-md shadow-[#9146FF]/20`}
    >
      <TwitchGlyph />
      <span>{t('public.loginTwitch')}</span>
    </button>
  );
}
