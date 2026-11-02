import { useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../api/auth.api';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { PublicBackdrop } from '../components/public/PublicChrome';
import { btnTwitch } from '../theme/publicUi';

const DEV_MODE = !import.meta.env.PROD && import.meta.env.VITE_DEV_MODE === 'true';

function AlertIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path
        fillRule="evenodd"
        d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
        clipRule="evenodd"
      />
    </svg>
  );
}

const LoginPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const errorParam = searchParams.get('error');
  const oauthError = errorParam === 'oauth_failed';
  const authFailed = errorParam === 'auth_failed';
  const hint = searchParams.get('hint') || '';
  const detailParam = searchParams.get('detail') || '';

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/streamer/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  if (!sessionChecked && !DEV_MODE) {
    return (
      <div className="vl relative flex min-h-screen items-center justify-center overflow-hidden">
        <PublicBackdrop />
        <div className="relative h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
      </div>
    );
  }

  return (
    <div className="vl relative min-h-screen overflow-hidden">
      <PublicBackdrop />

      <div className="relative z-10 grid min-h-screen grid-cols-1 lg:grid-cols-[minmax(0,1fr)_28rem]">
        {/* Афиша */}
        <div className="flex flex-col justify-between gap-10 px-6 py-8 sm:px-10 lg:py-12">
          <VibeLootLogo to="/" size="md" tone="soft" />

          <div className="vl-rise relative max-w-xl">
            <span className="relative inline-flex items-center gap-2 rounded-full border border-line/70 bg-plum/70 px-3.5 py-1.5 font-num text-[10px] uppercase tracking-[0.16em] text-haze">
              <span className="vl-pulse h-1.5 w-1.5 rounded-full bg-peach" aria-hidden />
              {t('welcome.modeStreamerTag')}
            </span>
            <h1 className="vl-display relative mt-6 text-[clamp(2.2rem,5.5vw,3.5rem)] font-semibold text-mist">
              {t('login.title')}
            </h1>
            <p className="relative mt-5 max-w-md text-[15px] leading-[1.8] text-haze">{t('welcome.modeStreamerDesc')}</p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-shade">
            <Link to="/" className="transition-colors hover:text-peach">
              {t('publicGiveaway.aboutLink')}
            </Link>
            <Link to="/privacy" className="transition-colors hover:text-peach">
              {t('login.privacyLink')}
            </Link>
          </div>
        </div>

        {/* Панель входа */}
        <div className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:pl-0 lg:pr-12">
        <div className="vl-rise vl-d2 vl-topline relative flex flex-col gap-7 rounded-xl border border-line/80 bg-plum/90 p-6 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.9)] backdrop-blur-md sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <VibeLootLogo size="sm" tone="soft" showText={false} />
            <LanguageSwitcher tone="soft" />
          </div>
          <p className="-mt-3 font-num text-[10px] uppercase tracking-[0.18em] text-shade">{t('login.subtitle')}</p>

          {authFailed && (
            <div className="flex flex-col gap-3 rounded-2xl bg-rose/[0.1] p-4 text-left text-sm leading-relaxed text-rose">
              <div className="flex gap-3">
                <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
                <p className="font-medium">{t('login.authFailedTitle')}</p>
              </div>
              <p className="pl-8 text-[13px] leading-relaxed text-haze">
                {t('login.authFailedViewerHint')}{' '}
                <Link className="text-peach underline underline-offset-4 hover:text-mist" to="/">
                  {t('login.authFailedViewerHintHome')}
                </Link>
                {t('login.authFailedViewerSuffix')}
              </p>
              {DEV_MODE && detailParam && (
                <p className="break-words rounded-xl bg-dusk/60 p-2.5 font-num text-xs text-haze">{detailParam}</p>
              )}
            </div>
          )}

          {oauthError && (
            <div className="flex flex-col gap-2 rounded-2xl bg-rose/[0.1] p-4 text-left text-sm leading-relaxed text-rose">
              <div className="flex gap-3">
                <AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
                <p className="font-medium">{t('login.oauthFailedTitle')}</p>
              </div>
              {DEV_MODE && hint && (
                <p className="break-words pl-8 font-num text-xs text-peach">
                  {t('login.oauthHintDev')} {decodeURIComponent(hint)}
                </p>
              )}
            </div>
          )}

          <button type="button" onClick={() => authApi.login()} className={`${btnTwitch} w-full px-4 py-4 text-base font-bold shadow-[0_6px_20px_rgba(145,70,255,0.4)]`}>
            <svg className="h-5 w-5 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
            </svg>
            {t('login.signInTwitch')}
          </button>

          {DEV_MODE && (
            <div className="rounded-2xl bg-mint/[0.1] p-4 text-center">
              <p className="mb-3 text-sm text-mint">{t('login.devModeActive')}</p>
              <Link
                to="/streamer/dashboard"
                className="inline-flex rounded-full bg-mint/20 px-4 py-2.5 text-sm font-medium text-mint transition-colors hover:bg-mint/30"
              >
                {t('login.devSkipAuth')}
              </Link>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
