import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../../store/authStore';
import { useViewerAuthStore } from '../../store/viewerAuthStore';
import { viewerAuthApi } from '../../api/viewerAuth.api';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { btnPrimary } from '../../theme/publicUi';

function TwitchGlyph() {
  return (
    <svg className="h-4 w-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden>
      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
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

  // 1. Если залогинен стример — показываем сразу!
  if (isStreamerAuth && streamer) {
    return (
      <div className="flex items-center gap-2.5">
        <Link
          to="/streamer/dashboard"
          className="vl-hover flex items-center gap-2 rounded-full border border-peach/30 bg-peach/10 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-peach hover:border-peach/50 transition-colors shadow-sm"
        >
          {streamer.profileImageUrl && (
            <img src={streamer.profileImageUrl} alt="" className="h-5 w-5 rounded-full ring-1 ring-peach/40" />
          )}
          <span>{streamer.displayName || t('public.cabinet')}</span>
        </Link>
        <button
          type="button"
          onClick={logoutStreamer}
          className="text-xs text-shade transition-colors hover:text-rose"
          title={t('layout.logout')}
        >
          {t('layout.logout')}
        </button>
      </div>
    );
  }

  // 2. Если залогинен зритель — показываем сразу!
  if (isViewerAuth && viewer) {
    return (
      <div className="flex items-center gap-2.5">
        <Link
          to="/viewer/dashboard"
          className="vl-hover flex items-center gap-2 rounded-full border border-lilac/30 bg-lilac/10 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-lilac hover:border-lilac/50 transition-colors shadow-sm"
        >
          {viewer.twitchAvatar && (
            <img src={getTwitchAvatarUrl(viewer.twitchAvatar, 70)} alt="" className="h-5 w-5 rounded-full ring-1 ring-lilac/40" />
          )}
          <span className="max-w-[7rem] truncate">{viewer.twitchUsername}</span>
        </Link>
        <button
          type="button"
          onClick={logoutViewer}
          className="text-xs text-shade transition-colors hover:text-rose"
          title={t('layout.logout')}
        >
          {t('layout.logout')}
        </button>
      </div>
    );
  }

  // 3. Пока ни одна проверка не завершилась — заглушка скелетона
  if (!sessionChecked && !viewerSessionChecked) {
    return <div className="h-9 w-20 animate-pulse rounded-full bg-mist/[0.06]" />;
  }

  // 4. Проверка завершена и никто не залогинен — кнопка входа
  return (
    <button
      type="button"
      onClick={() => viewerAuthApi.login()}
      className={`${btnPrimary} px-4 py-2 text-xs font-bold shadow-md shadow-peach/20`}
    >
      <TwitchGlyph />
      <span>{t('public.loginTwitch')}</span>
    </button>
  );
}
