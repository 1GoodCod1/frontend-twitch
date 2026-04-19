import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { authApi, type InviteStatus } from '../api/auth.api';
import { StrogoBotLogo } from '../components/StrogoBotLogo';

const DEV_MODE = !import.meta.env.PROD && import.meta.env.VITE_DEV_MODE === 'true';

const LoginPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const errorParam = searchParams.get('error');
  const oauthError = errorParam === 'oauth_failed';
  const inviteRequired = errorParam === 'invite_required';
  const authFailed = errorParam === 'auth_failed';
  const hint = searchParams.get('hint') || '';
  /** В development бэкенд добавляет текст ошибки (см. OAuthExceptionFilter / twitch callback). */
  const detailParam = searchParams.get('detail') || '';

  const inviteFromUrl = searchParams.get('invite');
  const [inviteToken, setInviteToken] = useState<string | null>(inviteFromUrl);
  const [inviteStatus, setInviteStatus] = useState<InviteStatus | null>(null);
  const [inviteChecked, setInviteChecked] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/streamer/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    setInviteToken(inviteFromUrl);
  }, [inviteFromUrl]);

  useEffect(() => {
    if (!inviteFromUrl) {
      setInviteChecked(true);
      setInviteStatus(null);
      return;
    }

    setInviteChecked(false);
    authApi
      .getInviteStatus(inviteFromUrl)
      .then((status) => setInviteStatus(status))
      .catch(() => setInviteStatus({ valid: false, reason: 'not_found' }))
      .finally(() => setInviteChecked(true));
  }, [inviteFromUrl]);

  if (!sessionChecked && !DEV_MODE) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-panel">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-twitch-purple"></div>
      </div>
    );
  }

  const handleLogin = () => {
    if (inviteFromUrl) {
      if (!inviteToken || !inviteStatus?.valid) return;
      authApi.login(inviteToken);
      return;
    }
    authApi.login();
  };

  const inviteReasonText = (reason: NonNullable<InviteStatus['reason']>) => {
    switch (reason) {
      case 'expired':
        return 'Срок действия ссылки-приглашения истёк.';
      default:
        return 'Ссылка-приглашение не найдена или некорректна.';
    }
  };

  /** С приглашением в URL — только после валидации токена; без — попытка входа (стримеры без инвайта получат invite_required). */
  const canLogin = Boolean(
    inviteFromUrl ? inviteToken && inviteStatus?.valid : inviteChecked,
  );

  return (
    <div className="min-h-screen bg-panel flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6 p-8 bg-panel-elevated rounded-xl border border-panel-border">
        <div className="text-center">
          <div className="flex justify-center mb-6">
            <StrogoBotLogo to="/" size="lg" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Вход для стримера</h2>
          <p className="text-zinc-400 text-sm">Войдите через Twitch для продолжения</p>
        </div>

        {!inviteFromUrl && inviteChecked && (
          <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-200">
            <p>Для входа необходима персональная ссылка-приглашение от администратора.</p>
          </div>
        )}

        {inviteRequired && (
          <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm text-amber-200 space-y-2">
            <p>Для входа требуется персональное приглашение от администратора.</p>
            {detailParam && (
              <p className="text-xs text-amber-100/90 break-words font-mono bg-black/20 rounded p-2 border border-amber-500/20">
                {detailParam}
              </p>
            )}
          </div>
        )}

        {inviteFromUrl && inviteChecked && inviteStatus && !inviteStatus.valid && inviteStatus.reason && (
          <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
            {inviteReasonText(inviteStatus.reason)}
          </div>
        )}

        {inviteFromUrl && inviteStatus?.valid && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 space-y-1">
            <p>Приглашение действительно. Выполните вход через Twitch.</p>
            {inviteStatus.used && (
              <p className="text-emerald-200/80">
                Ссылка уже использована для регистрации — вы можете войти снова с тем же токеном до истечения срока.
              </p>
            )}
          </div>
        )}

        {authFailed && (
          <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300 space-y-2">
            <p className="font-medium">Не удалось завершить вход. Обратитесь к администратору.</p>
            {DEV_MODE && detailParam && (
              <p className="text-amber-200 text-xs break-words font-mono bg-black/20 rounded p-2 border border-red-500/20">
                {detailParam}
              </p>
            )}
          </div>
        )}

        {oauthError && (
          <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
            <p className="font-medium">Не удалось войти через Twitch. Попробуйте ещё раз или обратитесь к администратору.</p>
            {DEV_MODE && hint && (
              <p className="mt-2 text-amber-300 text-xs break-words">Ответ Twitch: {decodeURIComponent(hint)}</p>
            )}
          </div>
        )}

        <div className="space-y-4">
          <button
            type="button"
            onClick={handleLogin}
            disabled={!canLogin}
            className="w-full flex justify-center items-center px-4 py-3 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-twitch-purple hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-twitch-purple transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
              <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
            </svg>
            Войти через Twitch
          </button>

          {DEV_MODE && (
            <div className="text-center">
              <p className="text-gray-400 text-sm mb-2">Режим разработки активен</p>
              <Link
                to="/streamer/dashboard"
                className="inline-block px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-md transition-colors"
              >
                Перейти в панель стримера (без авторизации)
              </Link>
            </div>
          )}

          <p className="text-center text-xs text-zinc-500 pt-2">
            <Link to="/privacy" className="text-zinc-400 hover:text-white underline-offset-2 hover:underline">
              Политика конфиденциальности
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
