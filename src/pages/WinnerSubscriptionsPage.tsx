import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { winnersApi } from '../api/winners.api';
import type { Winner } from '../api/winners.api';
import { publicApi, type FollowedChannel } from '../api/public.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { glassPanel } from '../components/streamer-dashboard/dashboardUi';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-mist/[0.08] bg-veil/60 px-6 py-14 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-mist/10 bg-mist/[0.04]">
        <svg className="h-7 w-7 text-shade" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
        </svg>
      </div>
      <p className="max-w-xs text-sm leading-relaxed text-haze">{message}</p>
    </div>
  );
}



import { analyzeAndEnrichFollows } from '../utils/followPatterns';

export default function WinnerSubscriptionsPage() {
  const { t, i18n } = useTranslation();
  const isRu = i18n.language.startsWith('ru');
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

  const { enriched } = analyzeAndEnrichFollows(follows || [], isRu);

  const filteredFollows = enriched.filter((ch) =>
    ch.channelName.toLowerCase().includes(search.toLowerCase()) ||
    ch.channelLogin.toLowerCase().includes(search.toLowerCase())
  );

  const searchMiss = follows !== null && filteredFollows.length === 0 && search.trim().length > 0;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-[#0c0c10] px-4 py-8 pb-12 text-mist [-webkit-overflow-scrolling:touch]">
      <div className="mx-auto max-w-7xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 rounded-xl border border-mist/10 bg-mist/[0.04] px-4 py-2 text-sm font-medium text-mist transition-colors hover:border-mist/15 hover:bg-mist/[0.08] hover:text-mist"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          {t('common.back')}
        </button>

        <div className={`${glassPanel} overflow-hidden`}>
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lilac/45 to-transparent" />

          {loading && (
            <div className="flex items-center justify-center p-16">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
            </div>
          )}

          {error && <div className="p-8 text-center text-sm text-shade">{error}</div>}

          {!loading && !error && winner && (
            <div className="relative p-6 sm:p-8">
              <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-lilac/10 blur-3xl" />

              <div className="mb-6 flex flex-col gap-4 rounded-3xl border border-mist/[0.08] bg-plum/50 p-5 shadow-lg backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative shrink-0">
                    {getTwitchAvatarUrl(winner.user?.twitchAvatar, 150) ? (
                      <img
                        src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 150)}
                        alt={winner.twitchUsername}
                        className="h-16 w-16 rounded-2xl object-cover ring-2 ring-lilac/40 shadow-lg shadow-purple-900/30"
                      />
                    ) : (
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-elevated to-veil text-xl font-bold text-mist ring-kick/30 shadow-lg ring-2 ring-white/10">
                        {(winner.twitchUsername.slice(0, 2) || '??').toUpperCase()}
                      </div>
                    )}
                    <div className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-lg bg-peach text-dusk shadow-md">
                      <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
                      </svg>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <p className="font-num text-[10px] font-bold uppercase tracking-wider text-peach">{t('winnerSubscriptions.winnerLabel')}</p>
                    <div className="flex items-center gap-2.5">
                      <p className="truncate text-xl font-black text-mist">{winner.twitchUsername}</p>
                      {follows !== null && (
                        <span className="rounded-full bg-peach/15 px-2.5 py-0.5 font-num text-xs font-bold text-peach ring-1 ring-peach/30">
                          {follows.length}
                        </span>
                      )}
                    </div>
                    <a
                      href={`https://www.twitch.tv/${winner.twitchUsername}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-xs text-shade transition-colors hover:text-mist"
                    >
                      twitch.tv/{winner.twitchUsername} ↗
                    </a>
                  </div>
                </div>

                {follows !== null && (
                  <div className="relative w-full sm:max-w-xs">
                    <svg
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-shade"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      placeholder={t('winnerSubscriptions.searchPlaceholder')}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full rounded-2xl border border-mist/[0.08] bg-dusk/80 py-2.5 pl-10 pr-9 text-xs sm:text-sm text-mist outline-none transition-colors placeholder:text-shade focus:border-peach/40"
                    />
                    {search && (
                      <button
                        type="button"
                        onClick={() => setSearch('')}
                        className="absolute inset-y-0 right-3 grid place-items-center text-sm text-shade hover:text-mist"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div>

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
