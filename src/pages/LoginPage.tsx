import { useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../api/auth.api';
import { useTranslation } from 'react-i18next';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';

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
  const assistantNotBound = errorParam === 'assistant_not_bound';
  const hint = searchParams.get('hint') || '';
  const detailParam = searchParams.get('detail') || '';

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/streamer/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  if (!sessionChecked && !DEV_MODE) {
    return (
      <PublicPage>
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-mist/15 border-t-kick" />
        </div>
      </PublicPage>
    );
  }

  return (
    <PublicPage className="font-sans">
      <PublicNav width="lg" logoSize="md" />

      <main className="flex flex-1 items-center py-10 sm:py-14">
        <Container width="lg">
          <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Левая колонка */}
            <div className="vl-rise space-y-5 lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-kick-soft px-3 py-1 text-xs font-semibold text-peach">
                <span className="h-1.5 w-1.5 rounded-full bg-kick" />
                Кабинет стримера
              </span>

              <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-mist sm:text-4xl lg:text-[2.75rem]">
                {t('login.title')}
              </h1>

              <p className="max-w-md text-sm leading-relaxed text-haze sm:text-[15px]">
                {t('welcome.modeStreamerDesc')}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--hud-bg-solid)] px-3.5 py-2 text-xs font-medium text-mist">
                  <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                  Provably Fair (drand)
                </span>
                <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--hud-bg-solid)] px-3.5 py-2 text-xs font-medium text-mist">
                  <span className="h-1.5 w-1.5 rounded-full bg-peach" />
                  Раздачи и аирдроп
                </span>
                <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--hud-bg-solid)] px-3.5 py-2 text-xs font-medium text-mist">
                  <span className="h-1.5 w-1.5 rounded-full bg-lilac" />
                  Бот чата и ассистенты
                </span>
              </div>
            </div>

            {/* Правая колонка — карточка авторизации */}
            <div className="vl-rise vl-d2 lg:col-span-6">
              <div className="mx-auto flex w-full max-w-md flex-col gap-4 rounded-2xl bg-[var(--hud-bg-solid)] p-6 sm:p-8 lg:ml-auto lg:mr-0">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-mist">Авторизация</h2>
                  <p className="mt-1 text-xs text-haze">
                    Для владельцев каналов и закреплённых ассистентов
                  </p>
                </div>

                {assistantNotBound && (
                  <div className="flex flex-col gap-2 rounded-xl bg-rose/10 p-4 text-left text-sm leading-relaxed text-rose">
                    <div className="flex gap-2.5">
                      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="text-xs font-semibold">Ваш Twitch ID ещё не закреплён как ассистент</p>
                    </div>
                    <p className="pl-6.5 text-xs leading-relaxed text-haze">
                      Попросите стримера открыть <strong className="text-mist">«Ассистент»</strong> в кабинете и добавить ваш ник Twitch.
                    </p>
                    {detailParam && (
                      <p className="break-words rounded-lg bg-[var(--hud-bg-3)] p-2.5 font-mono text-[11px] text-haze">
                        {detailParam}
                      </p>
                    )}
                  </div>
                )}

                {authFailed && (
                  <div className="flex flex-col gap-2.5 rounded-xl bg-rose/10 p-4 text-left text-sm leading-relaxed text-rose">
                    <div className="flex gap-2.5">
                      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="text-xs font-semibold">{t('login.authFailedTitle')}</p>
                    </div>
                    <p className="text-xs leading-relaxed text-haze">
                      {t('login.authFailedViewerHint')}{' '}
                      <Link className="text-peach underline underline-offset-4 hover:text-mist" to="/">
                        {t('login.authFailedViewerHintHome')}
                      </Link>
                      {t('login.authFailedViewerSuffix')}
                    </p>
                    {DEV_MODE && detailParam && (
                      <p className="break-words rounded-lg bg-[var(--hud-bg-3)] p-2.5 font-mono text-[11px] text-haze">
                        {detailParam}
                      </p>
                    )}
                  </div>
                )}

                {oauthError && (
                  <div className="flex flex-col gap-2 rounded-xl bg-rose/10 p-4 text-left text-sm leading-relaxed text-rose">
                    <div className="flex gap-2.5">
                      <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
                      <p className="text-xs font-semibold">{t('login.oauthFailedTitle')}</p>
                    </div>
                    {DEV_MODE && hint && (
                      <p className="break-words font-mono text-[11px] text-peach">
                        {t('login.oauthHintDev')} {decodeURIComponent(hint)}
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => authApi.login()}
                  className="inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-[#9146FF] px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90 active:scale-[0.99]"
                >
                  <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                  </svg>
                  {t('login.signInTwitch')}
                </button>

                <div className="flex items-center gap-3 text-[11px] text-shade">
                  <span className="h-px flex-1 bg-[var(--hud-bg-3)]" />
                  <span>или</span>
                  <span className="h-px flex-1 bg-[var(--hud-bg-3)]" />
                </div>

                <button
                  type="button"
                  onClick={() => authApi.loginAsAssistant()}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--hud-bg-3)] px-5 text-sm font-medium text-mist transition-opacity hover:opacity-85 active:scale-[0.99]"
                >
                  <svg className="h-4 w-4 shrink-0 text-haze" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                  </svg>
                  <span>Войти как закреплённый ассистент</span>
                </button>

                {DEV_MODE && (
                  <div className="rounded-xl bg-mint-soft p-3.5 text-center">
                    <p className="mb-2.5 text-xs text-mint">{t('login.devModeActive')}</p>
                    <Link
                      to="/streamer/dashboard"
                      className="inline-flex rounded-lg bg-mint/20 px-4 py-2 text-xs font-semibold text-mint transition-opacity hover:opacity-85"
                    >
                      {t('login.devSkipAuth')}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Container>
      </main>

      <PublicFooter width="lg">
        <span className="text-xs text-shade">© 2026 1MP Studio</span>
      </PublicFooter>
    </PublicPage>
  );
};

export default LoginPage;
