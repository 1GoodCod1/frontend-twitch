import { useState, type SyntheticEvent, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { publicApi, TwitchUser, TwitchUserStats } from '../api/public.api';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { StrogoLiveLogo } from '../components/StrogoLiveLogo';
import { CryptoSupportBlock } from '../components/CryptoSupportBlock';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { viewerAuthApi } from '../api/viewerAuth.api';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../api/auth.api';
import { useGiveawaysStore } from '../store/giveawaysStore';
import { useWinnersStore } from '../store/winnersStore';

const glassCard =
  'rounded-2xl border border-white/[0.08] bg-zinc-900/50 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)] ring-1 ring-white/[0.04] backdrop-blur-xl';

const PublicPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TwitchUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<TwitchUser | null>(null);
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingStats, setIsLoadingStats] = useState(false);

  const viewer = useViewerAuthStore((s) => s.viewer);
  const viewerAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const viewerSessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const viewerAuthLoading = useViewerAuthStore((s) => s.isLoading);
  const fetchViewerMe = useViewerAuthStore((s) => s.fetchMe);
  const logoutViewer = useViewerAuthStore((s) => s.logout);

  const streamer = useAuthStore((s) => s.user);
  const streamerAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const streamerSessionChecked = useAuthStore((s) => s.sessionChecked);
  const streamerAuthLoading = useAuthStore((s) => s.isLoading);

  const hasStreamerSession = streamerSessionChecked && streamerAuthenticated && !!streamer;
  const hasViewerSession = viewerSessionChecked && viewerAuthenticated && !!viewer;
  /** Не показываем «Войти», пока обе проверки сессии не завершились — избегаем ложной кнопки при входе как стример */
  const navAuthResolved = streamerSessionChecked && viewerSessionChecked;

  const logoutStreamer = async () => {
    try {
      await authApi.logout();
    } catch {
      /* ignore */
    }
    useAuthStore.getState().logout();
    useGiveawaysStore.getState().reset();
    useWinnersStore.getState().reset();
  };

  useEffect(() => {
    if (!viewerSessionChecked) {
      void fetchViewerMe();
    }
  }, [viewerSessionChecked, fetchViewerMe]);

  useEffect(() => {
    const ve = searchParams.get('viewer_error');
    if (!ve) return;
    const detail = searchParams.get('detail');
    const hint = searchParams.get('hint');
    const raw = (hint ?? detail)?.trim();
    let msg =
      raw ||
      (ve === 'invite_required'
        ? 'Для этого входа нужно приглашение.'
        : 'Не удалось войти как зритель через Twitch.');
    try {
      if (raw) msg = decodeURIComponent(raw);
    } catch {
      // оставить msg как есть
    }
    toast.error(msg, { duration: 8500 });
    const next = new URLSearchParams(searchParams);
    next.delete('viewer_error');
    next.delete('detail');
    next.delete('hint');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleSearch = async (e: SyntheticEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || searchQuery.length < 3) {
      toast.error('Введите минимум 3 символа для поиска');
      return;
    }

    try {
      setIsSearching(true);
      const results = await publicApi.searchTwitchUsers(searchQuery.trim());
      setSearchResults(results);
      if (results.length === 0) {
        toast.error('Пользователи не найдены');
      }
    } catch (error: unknown) {
      console.error('Search error:', error);
      toast.error(getErrorMessage(error, 'Ошибка при поиске пользователей'));
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectUser = async (user: TwitchUser) => {
    try {
      setIsLoadingStats(true);
      setSelectedUser(user);
      if (!user || !user.id) {
        throw new Error('Неверные данные пользователя');
      }
      const stats = await publicApi.getTwitchUserStats(user.id);
      setUserStats(stats);
    } catch (error: unknown) {
      console.error('Stats error:', error);
      toast.error(getErrorMessage(error, 'Ошибка при загрузке статистики'));
      setUserStats(null);
    } finally {
      setIsLoadingStats(false);
    }
  };

  const handleUsernameSearch = async (username: string) => {
    try {
      setIsLoadingStats(true);
      const user = await publicApi.findTwitchUser(username);
      if (!user || !user.id) {
        throw new Error('Пользователь не найден в Twitch');
      }
      setSelectedUser(user);
      const stats = await publicApi.getTwitchUserStats(user.id);
      setUserStats(stats);
      setSearchResults([]);
      setSearchQuery(user.display_name || user.login);
    } catch (error: unknown) {
      console.error('User search error:', error);
      toast.error(getErrorMessage(error, 'Пользователь не найден'));
      setSelectedUser(null);
      setUserStats(null);
    } finally {
      setIsLoadingStats(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#101118]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-5%,rgba(124,58,237,0.11),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_42%_at_0%_100%,rgba(45,212,191,0.08),transparent_52%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_38%_at_100%_85%,rgba(167,139,250,0.07),transparent_50%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      <div className="relative z-10 flex min-h-screen flex-col">
        <nav className="sticky top-0 z-20 border-b border-white/[0.09] bg-zinc-900/35 backdrop-blur-2xl">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center">
              <div />
              <StrogoLiveLogo to="/" size="md" />
              <div className="flex items-center justify-end gap-2">
                {!navAuthResolved && (streamerAuthLoading || viewerAuthLoading) ? (
                  <div
                    className="h-9 w-[10rem] max-w-[40vw] animate-pulse rounded-xl bg-white/[0.06]"
                    aria-hidden
                  />
                ) : hasStreamerSession ? (
                  <>
                    <Link
                      to="/streamer/dashboard"
                      className="flex items-center gap-2 rounded-xl border border-cyan-500/25 bg-cyan-950/35 px-3 py-1.5 text-sm text-cyan-100/95 transition-colors hover:border-cyan-400/35 hover:bg-cyan-950/50 hover:text-white"
                      title="Стримерский кабинет"
                      aria-label="Стримерский кабинет"
                    >
                      {(streamer.profileImageUrl || streamer.twitchAvatar) && (
                        <img
                          src={getTwitchAvatarUrl(streamer.profileImageUrl || streamer.twitchAvatar, 70)}
                          alt={streamer.displayName || streamer.twitchChannelName || streamer.twitchUsername || ''}
                          className="h-6 w-6 rounded-full object-cover"
                        />
                      )}
                      <span className="hidden sm:inline max-w-[15rem] leading-tight">Стримерский кабинет</span>
                      <span className="inline sm:hidden rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-200/90">
                        Стр.
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void logoutStreamer()}
                      className="rounded-xl border border-zinc-600/40 bg-zinc-800/40 px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:text-white"
                    >
                      Выход
                    </button>
                  </>
                ) : hasViewerSession ? (
                  <>
                    <Link
                      to="/viewer/dashboard"
                      className="flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-800/40 px-3 py-1.5 text-sm text-zinc-200 transition-colors hover:bg-zinc-700/50 hover:text-white"
                    >
                      {viewer.twitchAvatar && (
                        <img
                          src={getTwitchAvatarUrl(viewer.twitchAvatar, 70)}
                          alt={viewer.twitchUsername}
                          className="h-6 w-6 rounded-full object-cover"
                        />
                      )}
                      <span className="hidden sm:inline max-w-[8rem] truncate">{viewer.twitchUsername}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void logoutViewer()}
                      className="rounded-xl border border-zinc-600/40 bg-zinc-800/40 px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:text-white"
                    >
                      Выход
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => viewerAuthApi.login()}
                    className="flex items-center gap-2 rounded-xl bg-twitch-purple px-4 py-1.5 text-sm font-semibold text-white shadow-[0_8px_24px_-6px_rgba(145,70,255,0.45)] transition-all hover:bg-[#7c3aed] hover:shadow-[0_10px_28px_-6px_rgba(145,70,255,0.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-twitch-purple"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
                    </svg>
                    <span>Войти через Twitch</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </nav>

        <div className="container mx-auto max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <div className="animate-page-in mb-10 text-center">
            <h1 className="mb-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Статистика пользователя Twitch
            </h1>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              Найдите пользователя по никнейму и посмотрите его статистику в розыгрышах
            </p>
            <div className="mx-auto mt-6 h-px max-w-[12rem] bg-gradient-to-r from-transparent via-cyan-500/40 to-transparent" />
          </div>

          {/* Поиск */}
          <div className={`${glassCard} animate-page-in p-6 sm:p-8`}>
            <form onSubmit={handleSearch} className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-zinc-300">
                  Поиск по никнейму Twitch
                </label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchQuery.trim().length >= 3) {
                        e.preventDefault();
                        handleSearch(e);
                      }
                    }}
                    placeholder="Введите никнейм (минимум 3 символа)"
                    className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-black/35 px-4 py-2.5 text-white placeholder:text-zinc-500 shadow-inner shadow-black/20 transition-colors focus:border-cyan-500/40 focus:outline-none focus:ring-2 focus:ring-cyan-500/25"
                    minLength={3}
                  />
                  <button
                    type="submit"
                    disabled={isSearching || searchQuery.length < 3}
                    className="group relative min-h-[44px] shrink-0 overflow-hidden rounded-xl bg-twitch-purple px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_32px_-8px_rgba(145,70,255,0.5)] transition-all duration-200 hover:bg-[#7c3aed] hover:shadow-[0_14px_40px_-8px_rgba(145,70,255,0.6)] focus:outline-none focus-visible:ring-2 focus-visible:ring-twitch-purple focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none sm:min-w-[7.5rem]"
                  >
                    <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                    <span className="relative">{isSearching ? 'Поиск...' : 'Поиск'}</span>
                  </button>
                  {searchQuery.trim().length >= 1 && (
                    <button
                      type="button"
                      onClick={() => handleUsernameSearch(searchQuery.trim())}
                      disabled={isLoadingStats || searchQuery.trim().length < 1}
                      className="min-h-[44px] shrink-0 rounded-xl border border-emerald-500/30 bg-emerald-600/90 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_28px_-6px_rgba(16,185,129,0.45)] transition-all hover:bg-emerald-500 hover:shadow-[0_12px_32px_-6px_rgba(16,185,129,0.5)] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                    >
                      {isLoadingStats ? 'Загрузка...' : 'Найти напрямую'}
                    </button>
                  )}
                </div>
              </div>
            </form>

            {searchResults.length > 0 && (
              <div className="mt-5 max-h-60 space-y-2 overflow-y-auto rounded-xl border border-white/[0.06] bg-black/25 p-2">
                {searchResults.map((user) => (
                  <div
                    key={user.id}
                    className="flex flex-col gap-3 rounded-xl border border-transparent p-3 transition-colors hover:border-white/10 hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectUser(user)}
                      className="flex flex-1 items-center space-x-3 text-left"
                    >
                      {getTwitchAvatarUrl(user.profile_image_url, 70) && (
                        <img
                          src={getTwitchAvatarUrl(user.profile_image_url, 70)}
                          alt={user.display_name}
                          className="h-11 w-11 shrink-0 rounded-full object-cover ring-2 ring-white/10"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium text-white">{user.display_name}</p>
                        <p className="text-sm text-zinc-400">@{user.login}</p>
                      </div>
                    </button>
                    <Link
                      to={`/user/${user.login}`}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-twitch-purple/35 bg-twitch-purple/15 px-4 py-2 text-sm font-medium text-cyan-100/95 transition-colors hover:border-twitch-purple/50 hover:bg-twitch-purple/30 hover:text-white"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                      Профиль
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Статистика пользователя */}
          {selectedUser && (
            <div className={`${glassCard} animate-page-in mt-6 p-6 sm:p-8`}>
              {isLoadingStats ? (
                <div className="flex h-64 items-center justify-center">
                  <div className="relative h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple shadow-[0_0_24px_rgba(145,70,255,0.35)]" />
                </div>
              ) : userStats ? (
                <div className="space-y-8">
                  <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center space-x-4">
                      {getTwitchAvatarUrl(userStats.avatar, 150) && (
                        <img
                          src={getTwitchAvatarUrl(userStats.avatar, 150)}
                          alt={userStats.displayName}
                          className="h-16 w-16 rounded-full object-cover ring-2 ring-cyan-500/30 ring-offset-2 ring-offset-zinc-900/80"
                        />
                      )}
                      <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-white">{userStats.displayName}</h2>
                        <p className="text-zinc-400">@{userStats.username}</p>
                      </div>
                    </div>
                    <Link
                      to={`/user/${userStats.username}`}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-twitch-purple px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_32px_-8px_rgba(145,70,255,0.45)] transition-all hover:bg-[#7c3aed] hover:shadow-[0_12px_36px_-8px_rgba(145,70,255,0.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-twitch-purple focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10]"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                        />
                      </svg>
                      Полный профиль
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <div className="rounded-xl border border-white/[0.06] bg-black/30 p-4 backdrop-blur-sm">
                      <h3 className="mb-1 text-sm text-zinc-400">Возраст аккаунта</h3>
                      <p className="text-2xl font-bold tabular-nums text-white">{userStats.accountAgeDays} дн.</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-black/30 p-4 backdrop-blur-sm">
                      <h3 className="mb-1 text-sm text-zinc-400">Участий в розыгрышах</h3>
                      <p className="text-2xl font-bold tabular-nums text-white">{userStats.participationCount || 0}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.06] bg-black/30 p-4 backdrop-blur-sm">
                      <h3 className="mb-1 text-sm text-zinc-400">Побед</h3>
                      <p className="text-2xl font-bold tabular-nums text-emerald-400">
                        {userStats.winsHistory?.length || 0}
                      </p>
                    </div>
                  </div>

                  {userStats.winsHistory && userStats.winsHistory.length > 0 && (
                    <div>
                      <h3 className="mb-4 text-lg font-semibold text-white">История побед</h3>
                      <div className="space-y-3">
                        {userStats.winsHistory.map((win, index) => (
                          <div
                            key={index}
                            className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-black/25 p-4 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="font-medium text-white">{win.giveawayTitle}</p>
                              <p className="text-sm text-zinc-400">Стример: {win.streamerName}</p>
                              <p className="mt-1 text-xs text-zinc-500">
                                {format(new Date(win.wonAt), 'dd MMM yyyy HH:mm', { locale: ru })}
                              </p>
                            </div>
                            <span className="inline-flex w-fit shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200">
                              Победитель
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(!userStats.winsHistory || userStats.winsHistory.length === 0) &&
                    (!userStats.participationCount || userStats.participationCount === 0) && (
                      <div className="rounded-xl border border-white/[0.06] bg-cyan-500/[0.04] py-10 text-center text-zinc-400">
                        <p>У пользователя нет истории участия в розыгрышах</p>
                      </div>
                    )}
                </div>
              ) : (
                <div className="py-10 text-center text-zinc-400">
                  <p>Не удалось загрузить статистику</p>
                </div>
              )}
            </div>
          )}

          {!selectedUser && !isLoadingStats && (
            <div className={`${glassCard} animate-page-in mt-6 px-6 py-14 text-center sm:px-10`}>
              <p className="mx-auto max-w-md text-base leading-relaxed text-zinc-400">
                Введите никнейм пользователя Twitch для поиска и просмотра статистики
              </p>
            </div>
          )}

          <div className="mt-10 sm:mt-12">
            <CryptoSupportBlock />
          </div>

          <footer className="mt-12 border-t border-white/[0.08] pt-8 text-center text-sm text-zinc-500">
            <Link to="/privacy" className="text-zinc-400 transition-colors hover:text-cyan-300/90 hover:underline hover:underline-offset-4">
              Политика конфиденциальности
            </Link>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default PublicPage;
