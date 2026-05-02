import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import type { ViewerFollowsResponse } from '../api/viewerAuth.api';
import { winnersApi } from '../api/winners.api';
import type { Winner, WinnerFollowsResult } from '../api/winners.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { glassPanel, glassNested } from '../components/streamer-dashboard/dashboardUi';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/[0.08] bg-black/35 px-6 py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
        <svg className="h-7 w-7 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
        </svg>
      </div>
      <p className="max-w-xs text-sm leading-relaxed text-zinc-400">{message}</p>
    </div>
  );
}

function winnerFollowsToGridState(data: WinnerFollowsResult): ViewerFollowsResponse {
  if (data.available) {
    return { follows: data.follows, total: data.total, needsFollowScopeConsent: false };
  }
  if (data.reason === 'no_scope') {
    return { follows: [], total: 0, needsFollowScopeConsent: true, hint: data.message };
  }
  return { follows: [], total: 0, needsFollowScopeConsent: false, hint: data.message };
}

export default function WinnerSubscriptionsPage() {
  const { winnerId } = useParams<{ winnerId: string }>();
  const navigate = useNavigate();

  const [winner, setWinner] = useState<Winner | null>(null);
  const [follows, setFollows] = useState<WinnerFollowsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!winnerId) return;
    const controller = new AbortController();

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const [w, f] = await Promise.all([
          winnersApi.getById(winnerId!),
          winnersApi.getFollows(winnerId!),
        ]);
        setWinner(w);
        setFollows(f);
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

  const filteredFollows =
    follows?.available === true
      ? follows.follows.filter(
          (f) =>
            f.broadcasterName.toLowerCase().includes(search.toLowerCase()) ||
            f.broadcasterLogin.toLowerCase().includes(search.toLowerCase()),
        )
      : [];

  const filteredGridState: ViewerFollowsResponse | null =
    follows?.available === true
      ? { follows: filteredFollows, total: filteredFollows.length, needsFollowScopeConsent: false }
      : follows
        ? winnerFollowsToGridState(follows)
        : null;

  const searchMiss =
    follows?.available === true && filteredFollows.length === 0 && search.trim().length > 0;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-[#0c0c10] px-4 py-8 pb-12 text-white [-webkit-overflow-scrolling:touch]">
      <div className="mx-auto max-w-7xl">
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

          {error && <div className="p-8 text-center text-sm text-zinc-500">{error}</div>}

          {!loading && !error && winner && (
            <div className="relative p-6 sm:p-8">
              <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />

              <div className={`${glassNested} mb-6 overflow-hidden p-5`}>
                <div className="flex items-center gap-4">
                  {getTwitchAvatarUrl(winner.user?.twitchAvatar, 150) ? (
                    <img
                      src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 150)}
                      alt={winner.twitchUsername}
                      className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-violet-500/30 ring-offset-2 ring-offset-zinc-900/80"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10 text-xl text-zinc-500 ring-2 ring-white/10">
                      ?
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Победитель</p>
                    <p className="mt-0.5 truncate text-lg font-semibold text-white">{winner.twitchUsername}</p>
                    <a
                      href={`https://www.twitch.tv/${winner.twitchUsername}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-500 transition-colors hover:text-violet-400"
                    >
                      twitch.tv/{winner.twitchUsername}
                    </a>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Подписки (Follow)
                    {follows?.available === true && (
                      <span className="ml-2 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-medium text-zinc-400">
                        {follows.total}
                      </span>
                    )}
                  </h3>
                  {follows?.available === true && (
                    <input
                      type="text"
                      placeholder="Поиск по каналу..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-violet-500/40 focus:outline-none focus:ring-1 focus:ring-violet-500/20 sm:max-w-xs"
                    />
                  )}
                </div>

                {searchMiss ? (
                  <EmptyState message={`Канал «${search}» не найден среди подписок.`} />
                ) : (
                  <FollowedChannelsGrid isLoading={false} followsState={filteredGridState} />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
