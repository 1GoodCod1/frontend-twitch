import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { publicApi, TwitchUserStats } from '../api/public.api';
import { format, formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { StrogoLiveLogo } from '../components/StrogoLiveLogo';

interface StreamStatus {
  live: boolean;
  title?: string;
  viewerCount?: number;
  gameName?: string;
  startedAt?: string;
}

const glassCard =
  'rounded-2xl border border-white/[0.08] bg-zinc-900/50 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)] ring-1 ring-white/[0.04] backdrop-blur-xl';

function GamepadGlyph({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden>
      <rect width="20" height="12" x="2" y="6" rx="2" ry="2" />
      <path strokeLinecap="round" d="M6 12h4M8 10v4" />
      <circle cx="15.5" cy="12.5" r=".75" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="10.5" r=".75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function UserProfilePage() {
  const { username } = useParams<{ username: string }>();
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [streamStatus, setStreamStatus] = useState<StreamStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadUserProfile = async () => {
      if (!username) {
        setError('Имя пользователя не указано');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setError(null);

        const user = await publicApi.findTwitchUser(username);
        if (!user || !user.id) {
          throw new Error('Пользователь не найден в Twitch');
        }

        const [stats, stream] = await Promise.all([
          publicApi.getTwitchUserStats(user.id),
          publicApi.getStreamLive(user.id).catch(() => ({ live: false })),
        ]);

        setUserStats(stats);
        setStreamStatus(stream);
      } catch (err: unknown) {
        console.error('Error loading user profile:', err);
        const errorMessage = getErrorMessage(err, 'Не удалось загрузить профиль пользователя');
        setError(errorMessage);
        toast.error(errorMessage);
      } finally {
        setIsLoading(false);
      }
    };

    loadUserProfile();
  }, [username]);

  const formatAccountAge = (days: number) => {
    const years = Math.floor(days / 365);
    const months = Math.floor((days % 365) / 30);
    const remainingDays = days % 30;

    const parts: string[] = [];
    if (years > 0) parts.push(`${years} ${years === 1 ? 'год' : years < 5 ? 'года' : 'лет'}`);
    if (months > 0) parts.push(`${months} ${months === 1 ? 'месяц' : months < 5 ? 'месяца' : 'месяцев'}`);
    if (remainingDays > 0 || parts.length === 0)
      parts.push(`${remainingDays} ${remainingDays === 1 ? 'день' : remainingDays < 5 ? 'дня' : 'дней'}`);

    return parts.join(' ');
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
            <div className="flex h-16 items-center justify-center gap-3 sm:gap-4">
              <StrogoLiveLogo to="/" size="md" />
              <span className="shrink-0 text-zinc-600">/</span>
              <span className="truncate text-sm text-zinc-400 sm:text-base">Профиль пользователя</span>
            </div>
          </div>
        </nav>

        <div className="container mx-auto max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-24">
              <div className="relative mb-5 h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple shadow-[0_0_24px_rgba(145,70,255,0.35)]" />
              <p className="text-sm text-zinc-400">Загрузка профиля...</p>
            </div>
          ) : error ? (
            <div
              className={`${glassCard} animate-page-in mx-auto max-w-lg p-8 text-center sm:p-10`}
            >
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/10 text-rose-300">
                <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M15.182 16.318A4.486 4.486 0 0012.016 15a4.486 4.486 0 00-3.198 1.318M21 12a9 9 0 11-18 0 9 9 0 0118 0zM9.75 9.75c0 .414-.168.75-.375.75S9 10.164 9 9.75 9.168 9 9.375 9s.375.336.375.75zm-.375 0h.008v.015h-.008V9.75zm5.625 0c0 .414-.168.75-.375.75s-.375-.336-.375-.75.168-.75.375-.75.375.336.375.75zm-.375 0h.008v.015h-.008V9.75z"
                  />
                </svg>
              </div>
              <h2 className="mb-2 text-xl font-semibold text-rose-200 sm:text-2xl">Пользователь не найден</h2>
              <p className="mb-6 text-sm leading-relaxed text-zinc-400">{error}</p>
              <Link
                to="/"
                className="inline-flex items-center justify-center rounded-xl bg-twitch-purple px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_32px_-8px_rgba(145,70,255,0.5)] transition-all hover:bg-[#7c3aed] hover:shadow-[0_14px_40px_-8px_rgba(145,70,255,0.6)] focus:outline-none focus-visible:ring-2 focus-visible:ring-twitch-purple focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10]"
              >
                Вернуться к поиску
              </Link>
            </div>
          ) : userStats ? (
            <div className="space-y-6">
              {/* Шапка профиля */}
              <div className={`${glassCard} animate-page-in relative overflow-hidden p-6 sm:p-8`}>
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-twitch-purple/50 to-transparent" />
                <div className="flex flex-col items-center gap-6 md:flex-row md:items-start">
                  <div className="relative shrink-0">
                    {getTwitchAvatarUrl(userStats.avatar, 300) ? (
                      <img
                        src={getTwitchAvatarUrl(userStats.avatar, 300)}
                        alt={userStats.displayName}
                        className="h-32 w-32 rounded-full object-cover ring-4 ring-cyan-500/25 ring-offset-4 ring-offset-zinc-900/90 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.6)]"
                      />
                    ) : (
                      <div className="flex h-32 w-32 items-center justify-center rounded-full bg-twitch-purple/25 ring-4 ring-twitch-purple/40">
                        <span className="text-4xl font-bold text-white">
                          {userStats.displayName?.charAt(0)?.toUpperCase() || '?'}
                        </span>
                      </div>
                    )}
                    <div className="absolute -bottom-1 -right-1 rounded-full bg-twitch-purple p-2 shadow-lg shadow-twitch-purple/40 ring-2 ring-zinc-900">
                      <svg className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                      </svg>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 text-center md:text-left">
                    <div className="mb-1 flex flex-wrap items-center justify-center gap-3 md:justify-start">
                      <h1 className="text-3xl font-semibold tracking-tight text-white">{userStats.displayName}</h1>
                      {streamStatus?.live && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-red-200 shadow-[0_0_20px_rgba(239,68,68,0.2)]">
                          <span className="relative flex h-2 w-2">
                            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
                            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
                          </span>
                          Live
                        </span>
                      )}
                    </div>
                    <p className="mb-4 text-lg text-zinc-400">@{userStats.username}</p>

                    {streamStatus?.live && (
                      <div className="mb-5 rounded-xl border border-rose-500/20 bg-rose-500/[0.06] p-4 text-left backdrop-blur-sm">
                        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
                          {streamStatus.gameName && (
                            <div className="flex items-center gap-2 text-zinc-300">
                              <GamepadGlyph className="h-5 w-5 shrink-0 text-violet-400" />
                              <span className="text-zinc-500">Играет в:</span>
                              <span className="font-medium text-white">{streamStatus.gameName}</span>
                            </div>
                          )}
                          {streamStatus.viewerCount !== undefined && (
                            <div className="flex items-center gap-2">
                              <svg
                                className="h-5 w-5 shrink-0 text-zinc-500"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={1.5}
                                  d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                                />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              </svg>
                              <span className="text-zinc-500">Зрителей:</span>
                              <span className="font-medium text-white">{streamStatus.viewerCount.toLocaleString('ru-RU')}</span>
                            </div>
                          )}
                          {streamStatus.startedAt && (
                            <div className="flex items-center gap-2">
                              <svg
                                className="h-5 w-5 shrink-0 text-zinc-500"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                                aria-hidden
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={1.5}
                                  d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
                                />
                              </svg>
                              <span className="text-zinc-500">Стрим:</span>
                              <span className="font-medium text-white">
                                {formatDistanceToNow(new Date(streamStatus.startedAt), { locale: ru })}
                              </span>
                            </div>
                          )}
                        </div>
                        {streamStatus.title && (
                          <p className="mt-3 line-clamp-2 border-t border-white/[0.06] pt-3 text-sm leading-relaxed text-zinc-300">
                            {streamStatus.title}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap justify-center gap-3 md:justify-start">
                      <Link
                        to="/viewer/dashboard"
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-5 py-2.5 text-sm font-semibold text-cyan-100 shadow-[0_8px_28px_-10px_rgba(34,211,238,0.35)] transition-all hover:border-cyan-400/45 hover:bg-cyan-500/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10]"
                        title="Список Twitch Follow — в личном кабинете зрителя после входа"
                      >
                        <svg className="h-4 w-4 shrink-0 opacity-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} aria-hidden>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                        Каналы (кабинет зрителя)
                      </Link>
                      <a
                        href={`https://twitch.tv/${userStats.username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={
                          streamStatus?.live
                            ? 'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_36px_-8px_rgba(225,29,72,0.45)] transition-all hover:from-red-500 hover:to-rose-500 hover:shadow-[0_16px_40px_-8px_rgba(225,29,72,0.55)] focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10]'
                            : 'group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-twitch-purple px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_32px_-8px_rgba(145,70,255,0.5)] transition-all hover:bg-[#7c3aed] hover:shadow-[0_14px_40px_-8px_rgba(145,70,255,0.6)] focus:outline-none focus-visible:ring-2 focus-visible:ring-twitch-purple focus-visible:ring-offset-2 focus-visible:ring-offset-[#0c0c10]'
                        }
                      >
                        {!streamStatus?.live && (
                          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                        )}
                        <svg className="relative h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                          <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                        </svg>
                        <span className="relative">{streamStatus?.live ? 'Смотреть стрим' : 'Открыть Twitch'}</span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Основная статистика */}
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="rounded-xl border border-white/[0.06] bg-black/30 p-5 backdrop-blur-sm transition-colors hover:border-white/10">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Возраст аккаунта</span>
                    <span className="text-lg opacity-80" aria-hidden>
                      📅
                    </span>
                  </div>
                  <p className="text-lg font-bold tabular-nums text-white sm:text-xl">{formatAccountAge(userStats.accountAgeDays)}</p>
                  {userStats.createdAt && (
                    <p className="mt-1 text-xs text-zinc-500">с {format(new Date(userStats.createdAt), 'dd MMM yyyy', { locale: ru })}</p>
                  )}
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-black/30 p-5 backdrop-blur-sm transition-colors hover:border-white/10">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Участий</span>
                    <span className="text-lg opacity-80" aria-hidden>
                      🎯
                    </span>
                  </div>
                  <p className="text-xl font-bold tabular-nums text-white">{userStats.participationCount || 0}</p>
                  <p className="mt-1 text-xs text-zinc-500">в розыгрышах</p>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-black/30 p-5 backdrop-blur-sm transition-colors hover:border-emerald-500/20">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Побед</span>
                    <span className="text-lg opacity-80" aria-hidden>
                      🏆
                    </span>
                  </div>
                  <p className="text-xl font-bold tabular-nums text-emerald-400">{userStats.winsHistory?.length || 0}</p>
                  <p className="mt-1 text-xs text-zinc-500">выигрышей</p>
                </div>

                <div className="rounded-xl border border-white/[0.06] bg-black/30 p-5 backdrop-blur-sm transition-colors hover:border-white/10">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm text-zinc-400">Сообщений</span>
                    <span className="text-lg opacity-80" aria-hidden>
                      💬
                    </span>
                  </div>
                  <p className="text-xl font-bold tabular-nums text-white">{userStats.messageCount || 0}</p>
                  <p className="mt-1 text-xs text-zinc-500">в чате</p>
                </div>
              </div>

              {userStats.winsHistory && userStats.winsHistory.length > 0 && (
                <div className={`${glassCard} p-6 sm:p-8`}>
                  <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white">
                    <span className="text-base" aria-hidden>
                      🏆
                    </span>
                    История побед
                  </h3>
                  <div className="space-y-3">
                    {userStats.winsHistory.map((win, index) => (
                      <div
                        key={index}
                        className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-black/25 p-4 backdrop-blur-sm transition-colors hover:border-white/10 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-white">{win.giveawayTitle}</p>
                          <p className="mt-1 flex items-center gap-1.5 text-sm text-zinc-400">
                            <svg className="h-4 w-4 shrink-0 text-zinc-500" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                              <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                            </svg>
                            {win.streamerName}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-3">
                          <span className="text-sm text-zinc-500">
                            {formatDistanceToNow(new Date(win.wonAt), { addSuffix: true, locale: ru })}
                          </span>
                          <span className="inline-flex rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200">
                            Победитель
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(!userStats.winsHistory || userStats.winsHistory.length === 0) &&
                (!userStats.participationCount || userStats.participationCount === 0) && (
                  <div className={`${glassCard} px-6 py-14 text-center sm:px-10`}>
                    <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-violet-500/25 bg-gradient-to-br from-violet-500/20 to-cyan-500/10 text-violet-300">
                      <GamepadGlyph className="h-9 w-9" />
                    </div>
                    <h3 className="mb-2 text-xl font-semibold text-white">Нет истории участия</h3>
                    <p className="mx-auto max-w-md text-sm leading-relaxed text-zinc-400">
                      Этот пользователь ещё не участвовал в розыгрышах на нашей платформе
                    </p>
                  </div>
                )}
            </div>
          ) : null}
        </div>

        <footer className="mt-auto border-t border-white/[0.08] py-8 text-center text-sm text-zinc-500">
          <Link
            to="/privacy"
            className="text-zinc-400 transition-colors hover:text-cyan-300/90 hover:underline hover:underline-offset-4"
          >
            Политика конфиденциальности
          </Link>
        </footer>
      </div>
    </div>
  );
}

export default UserProfilePage;