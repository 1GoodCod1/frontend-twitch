import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { winnersApi } from '../api/winners.api';
import { publicApi } from '../api/public.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getDurationSegments } from '../utils/duration';
import { glassPanel, glassNested } from '../components/streamer-dashboard/dashboardUi';
import type { Winner } from '../api/winners.api';
import type { TwitchUserStats } from '../api/public.api';

const iconBox = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1';

function SubCard({ stats, streamerName }: { stats: TwitchUserStats; streamerName: string }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Followage */}
      <div className="relative flex min-h-[100px] flex-col rounded-xl border border-rose-500/25 bg-black/35 p-5 backdrop-blur-sm transition-colors hover:border-rose-400/40">
        <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-rose-500/10 blur-2xl" />
        <div className="relative flex flex-1 items-start gap-3">
          <div className={`${iconBox} bg-rose-500/20 ring-rose-400/25`}>
            <svg className="h-6 w-6 text-rose-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-400/95">
              Отслеживает <span className="normal-case">{streamerName}</span>
            </p>
            {stats.followedAt ? (
              <>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {getDurationSegments(stats.followedAt).map((seg, i) => (
                    <span
                      key={`f-${seg.label}-${i}`}
                      className="inline-flex items-baseline gap-0.5 rounded-md bg-rose-500/20 px-2 py-0.5 font-mono text-sm text-rose-200"
                    >
                      <span className="font-semibold text-rose-300">{seg.value}</span>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-amber-300/95">{seg.label}</span>
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-zinc-500">
                  с {format(new Date(stats.followedAt), 'dd MMM yyyy', { locale: ru })}
                </p>
              </>
            ) : stats.followage != null ? (
              <p className="mt-1.5 inline-flex rounded-lg bg-rose-500/20 px-2.5 py-1 font-mono text-sm font-semibold text-rose-200">
                {stats.followage} дн.
              </p>
            ) : (
              <p className="mt-2 text-sm text-zinc-500">Не отслеживает</p>
            )}
          </div>
        </div>
      </div>

      {/* Дата создания аккаунта */}
      <div className="relative flex min-h-[100px] flex-col rounded-xl border border-sky-500/25 bg-black/35 p-5 backdrop-blur-sm transition-colors hover:border-sky-400/40">
        <div className="pointer-events-none absolute -left-6 -top-6 h-20 w-20 rounded-full bg-sky-500/10 blur-2xl" />
        <div className="relative flex flex-1 items-start gap-3">
          <div className={`${iconBox} bg-sky-500/20 ring-sky-400/25`}>
            <svg className="h-6 w-6 text-sky-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400/95">Аккаунт создан</p>
            {stats.createdAt ? (
              <>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {getDurationSegments(stats.createdAt).map((seg, i) => (
                    <span
                      key={`c-${seg.label}-${i}`}
                      className="inline-flex items-baseline gap-0.5 rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-sm text-sky-200"
                    >
                      <span className="font-semibold text-sky-300">{seg.value}</span>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-amber-300/95">{seg.label}</span>
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[11px] text-zinc-500">
                  {format(new Date(stats.createdAt), 'dd MMM yyyy', { locale: ru })}
                </p>
              </>
            ) : (
              <p className="mt-1.5 inline-flex rounded-lg bg-sky-500/20 px-2.5 py-1 font-mono text-sm font-semibold text-sky-200">
                {stats.accountAgeDays} дн.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function WinnerSubscriptionsPage() {
  const { winnerId } = useParams<{ winnerId: string }>();
  const navigate = useNavigate();

  const [winner, setWinner] = useState<Winner | null>(null);
  const [stats, setStats] = useState<TwitchUserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!winnerId) return;
    const controller = new AbortController();

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const w = await winnersApi.getById(winnerId!);
        setWinner(w);
        const s = await publicApi.getTwitchUserStatsWithAuth(
          w.twitchUserId,
          w.streamer?.twitchChannelId,
          controller.signal,
          null,
        );
        setStats(s);
      } catch {
        if (controller.signal.aborted) return;
        setError('Не удалось загрузить данные');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [winnerId]);

  const streamerName =
    winner?.streamer?.twitchChannelName ?? winner?.streamer?.twitchUsername ?? 'канал';

  return (
    <div className="min-h-screen bg-[#0c0c10] px-4 py-8 text-white">
      <div className="mx-auto max-w-2xl">
        {/* Кнопка назад */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.08] hover:text-white"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Назад
        </button>

        <div className={`${glassPanel} overflow-hidden`}>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-violet-500/45 to-transparent" />

          {loading && (
            <div className="flex items-center justify-center p-16">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-violet-500" />
            </div>
          )}

          {error && (
            <div className="p-8 text-center text-sm text-zinc-500">{error}</div>
          )}

          {!loading && !error && winner && (
            <div className="relative p-6 sm:p-8">
              <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />

              {/* Шапка пользователя */}
              <div className={`${glassNested} mb-6 overflow-hidden p-5`}>
                <div className="flex items-center gap-4">
                  {getTwitchAvatarUrl(winner.user?.twitchAvatar, 150) ? (
                    <img
                      src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 150)}
                      alt={winner.twitchUsername}
                      className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-violet-500/30 ring-offset-2 ring-offset-zinc-900/80"
                    />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/10 text-xl text-zinc-500 ring-2 ring-white/10">
                      ?
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Победитель</p>
                    <p className="mt-0.5 truncate text-lg font-semibold text-white">
                      {winner.twitchUsername}
                    </p>
                    <a
                      href={`https://www.twitch.tv/${winner.twitchUsername}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-500 transition-colors hover:text-violet-400"
                    >
                      twitch.tv/{winner.twitchUsername}
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                  </div>
                </div>
              </div>

              {/* SubCard */}
              <div>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Подписки
                </h3>
                {stats ? (
                  <SubCard stats={stats} streamerName={streamerName} />
                ) : (
                  <div className="flex items-center justify-center rounded-2xl border border-white/[0.08] bg-black/35 p-10">
                    <p className="text-sm text-zinc-500">Статистика недоступна</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
