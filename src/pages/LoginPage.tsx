import { useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../api/auth.api';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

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
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101118]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-15%,rgba(124,58,237,0.1),transparent)]" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_40%_at_100%_100%,rgba(45,212,191,0.07),transparent)]" />
        <div className="relative h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple shadow-[0_0_24px_rgba(145,70,255,0.35)]" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#101118] flex items-center justify-center p-4 sm:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-5%,rgba(124,58,237,0.11),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_42%_at_0%_100%,rgba(45,212,191,0.08),transparent_52%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_38%_at_100%_85%,rgba(167,139,250,0.07),transparent_50%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      <LanguageSwitcher className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6" size="md" />

      <div className="relative z-10 w-full max-w-md animate-page-in">
        <div className="rounded-2xl border border-white/[0.08] bg-zinc-900/55 p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.04] backdrop-blur-xl sm:p-10">
          <div className="text-center">
            <div className="mb-8 flex justify-center">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 shadow-inner shadow-black/20">
                <VibeLootLogo to="/" size="lg" />
              </div>
            </div>
            <h1 className="mb-3 text-[1.65rem] font-semibold tracking-tight text-white sm:text-3xl">
              {t('login.title')}
            </h1>
            <p className="mx-auto max-w-[22rem] text-sm leading-relaxed text-zinc-400">
              {t('login.subtitle')}
            </p>
            <div className="mx-auto mt-6 h-px max-w-[12rem] bg-gradient-to-r from-transparent via-cyan-500/40 to-transparent" />
          </div>

          <div className="mt-8 space-y-4">
            {authFailed && (
              <div className="flex flex-col gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.08] p-4 text-left text-sm leading-relaxed text-rose-100/95 backdrop-blur-sm">
                <div className="flex gap-3">
                  <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-rose-400/90" />
                  <p className="font-medium">{t('login.authFailedTitle')}</p>
                </div>
                <p className="pl-8 text-[0.8125rem] leading-relaxed text-rose-200/85">
                  {t('login.authFailedViewerHint')}{' '}
                  <Link className="text-cyan-300 underline underline-offset-2 hover:text-cyan-200" to="/">
                    {t('login.authFailedViewerHintHome')}
                  </Link>
                  {t('login.authFailedViewerSuffix')}
                </p>
                {DEV_MODE && detailParam && (
                  <p className="rounded-lg border border-rose-500/15 bg-black/25 p-2.5 font-mono text-xs text-rose-200/90 break-words">
                    {detailParam}
                  </p>
                )}
              </div>
            )}

            {oauthError && (
              <div className="flex flex-col gap-2 rounded-xl border border-rose-500/25 bg-rose-500/[0.08] p-4 text-left text-sm leading-relaxed text-rose-100/95 backdrop-blur-sm">
                <div className="flex gap-3">
                  <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-rose-400/90" />
                  <p className="font-medium">{t('login.oauthFailedTitle')}</p>
                </div>
                {DEV_MODE && hint && (
                  <p className="pl-8 text-xs text-amber-200/90 break-words">
                    {t('login.oauthHintDev')} {decodeURIComponent(hint)}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 space-y-5">
            <button
              type="button"
              onClick={() => authApi.login()}
              className="group relative w-full overflow-hidden rounded-xl bg-twitch-purple px-4 py-3.5 text-sm font-semibold text-white shadow-[0_12px_40px_-8px_rgba(145,70,255,0.55)] transition-all duration-200 hover:bg-[#7c3aed] hover:shadow-[0_16px_48px_-8px_rgba(145,70,255,0.65)] focus:outline-none focus-visible:ring-2 focus-visible:ring-twitch-purple focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10]"
            >
              <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
              <span className="relative flex items-center justify-center gap-2.5">
                <svg className="h-5 w-5 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
                {t('login.signInTwitch')}
              </span>
            </button>

            {DEV_MODE && (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-center">
                <p className="mb-3 text-sm text-emerald-200/90">{t('login.devModeActive')}</p>
                <Link
                  to="/streamer/dashboard"
                  className="inline-flex rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-500"
                >
                  {t('login.devSkipAuth')}
                </Link>
              </div>
            )}

            <p className="pt-1 text-center text-xs text-zinc-500">
              <Link
                to="/privacy"
                className="text-zinc-400 transition-colors hover:text-cyan-300/90 hover:underline hover:underline-offset-4"
              >
                {t('login.privacyLink')}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
