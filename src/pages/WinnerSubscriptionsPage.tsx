import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { winnersApi } from '../api/winners.api';
import type { Winner } from '../api/winners.api';
import { publicApi, type FollowedChannel } from '../api/public.api';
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



export default function WinnerSubscriptionsPage() {
  const { t } = useTranslation();
  const { winnerId } = useParams<{ winnerId: string }>();
  const navigate = useNavigate();

  const [winner, setWinner] = useState<Winner | null>(null);
  const [follows, setFollows] = useState<FollowedChannel[] | null>(null);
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
        const w = await winnersApi.getById(winnerId!);
        setWinner(w);
        
        try {
          const follows = await publicApi.getTwitchUserFollows(w.twitchUserId);
          setFollows(follows);
        } catch {
          setFollows([]);
        }
      } catch {
        if (controller.signal.aborted) return;
        setError(t('winnerSubscriptions.loadError'));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [winnerId, t]);

  const filteredFollows = follows
    ? follows.filter((ch) =>
        ch.channelName.toLowerCase().includes(search.toLowerCase()) ||
        ch.channelLogin.toLowerCase().includes(search.toLowerCase())
      )
    : [];

  const searchMiss = follows !== null && filteredFollows.length === 0 && search.trim().length > 0;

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
          {t('common.back')}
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
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{t('winnerSubscriptions.winnerLabel')}</p>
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
                    {t('winnerSubscriptions.subscriptionsTitle')}
                    {follows !== null && (
                      <span className="ml-2 rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[11px] font-medium text-zinc-400">
                        {follows.length}
                      </span>
                    )}
                  </h3>
                  {follows !== null && (
                    <input
                      type="text"
                      placeholder={t('winnerSubscriptions.searchPlaceholder')}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-violet-500/40 focus:outline-none focus:ring-1 focus:ring-violet-500/20 sm:max-w-xs"
                    />
                  )}
                </div>

                {searchMiss ? (
                  <EmptyState message={t('winnerSubscriptions.notFound', { query: search })} />
                ) : (
                  <FollowedChannelsGrid isLoading={false} edges={filteredFollows} />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
