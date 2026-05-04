import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi, type FollowedChannel, type TwitchUserStats } from '../api/public.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';
import { VibeLootLogo } from '../components/VibeLootLogo';

const glassCard =
  'rounded-3xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] backdrop-blur-2xl';

function EmptyState({ message }: { message: string }) {
  return (
    <div className={`${glassCard} py-20 text-center animate-page-in`}>
      <div className="flex flex-col items-center gap-4 opacity-40">
        <div className="rounded-2xl bg-white/[0.03] p-5 border border-white/5">
          <svg className="h-8 w-8 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <p className="text-sm max-w-xs mx-auto">{message}</p>
      </div>
    </div>
  );
}

export default function UserFollowsPage() {
  const { t } = useTranslation();
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();

  const [stats, setStats] = useState<TwitchUserStats | null>(null);
  const [edges, setEdges] = useState<FollowedChannel[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!username) return;
    
    async function load() {
      try {
        setLoading(true);
        setError(null);
        
        const user = await publicApi.findTwitchUser(username!);
        if (!user) throw new Error(t('userFollows.userNotFound'));

        const [userStats, follows] = await Promise.all([
          publicApi.getTwitchUserStats(user.id),
          publicApi.getTwitchUserFollows(user.id),
        ]);
        setStats(userStats);
        setEdges(follows);
      } catch (err) {
        console.error('Follows page error:', err);
        setError(t('userFollows.loadError'));
      } finally {
        setLoading(false);
      }
    }

    void load();
  }, [username, t]);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  const filteredEdges = edges
    ? edges.filter((ch) =>
        ch.channelName.toLowerCase().includes(search.toLowerCase()) ||
        ch.channelLogin.toLowerCase().includes(search.toLowerCase())
      )
    : [];

  const totalPages = Math.ceil(filteredEdges.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedEdges = filteredEdges.slice(startIndex, startIndex + pageSize);

  const searchMiss = edges !== null && filteredEdges.length === 0 && search.trim().length > 0;

  // Reset to page 1 when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0a0b10] text-zinc-400 selection:bg-twitch-purple/30 selection:text-white">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(124,58,237,0.1),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_100%_100%,rgba(45,212,191,0.03),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_0%_100%,rgba(139,92,246,0.03),transparent_60%)]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Header */}
        <nav className="sticky top-0 z-50 border-b border-white/[0.05] bg-[#0a0b10]/60 backdrop-blur-xl">
          <div className="container mx-auto px-4 sm:px-6 lg:px-12">
            <div className="flex h-16 items-center justify-between">
              <div className="flex items-center gap-3">
                 <button
                  onClick={() => navigate(-1)}
                  className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-medium text-white transition-all hover:border-white/20 hover:bg-white/[0.06] active:scale-95"
                >
                  <svg className="h-4 w-4 text-zinc-400 group-hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  <span>{t('common.back')}</span>
                </button>
              </div>
              <VibeLootLogo to="/" size="sm" />
              <div className="w-24 hidden sm:block" /> {/* Spacer */}
            </div>
          </div>
        </nav>

        <main className="container mx-auto max-w-6xl flex-1 px-4 py-12 lg:px-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 animate-pulse">
              <div className="h-12 w-12 rounded-full border-2 border-white/10 border-t-twitch-purple animate-spin" />
              <p className="mt-4 text-sm font-bold uppercase tracking-widest text-zinc-600">{t('userFollows.loading')}</p>
            </div>
          ) : error ? (
            <div className={`${glassCard} p-12 text-center`}>
              <p className="text-zinc-500 mb-6">{error}</p>
              <Link to="/" className="rounded-xl bg-white/[0.05] border border-white/10 px-6 py-2.5 text-sm font-bold text-white hover:bg-white/[0.1] transition-all">
                {t('userFollows.home')}
              </Link>
            </div>
          ) : stats && (
            <div className="animate-page-in">
              {/* Profile Context Header */}
              <div className={`${glassCard} mb-12 p-8 sm:p-10`}>
                <div className="flex items-center gap-6">
                  <img
                    src={getTwitchAvatarUrl(stats.avatar, 150)}
                    alt={stats.displayName}
                    className="h-20 w-20 rounded-full object-cover ring-4 ring-twitch-purple/20"
                  />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 mb-1">{t('userFollows.subtitle')}</p>
                    <h2 className="text-3xl font-black text-white">{stats.displayName}</h2>
                    <p className="text-zinc-500">@{stats.username}</p>
                  </div>
                </div>
              </div>

              {/* Follows List Control */}
              <div className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-zinc-500">
                    {t('userFollows.channelsTitle')}
                  </h3>
                  {edges && (
                    <span className="rounded-lg bg-twitch-purple/10 border border-twitch-purple/20 px-2.5 py-0.5 text-xs font-black text-twitch-purple">
                      {edges.length}
                    </span>
                  )}
                </div>

                <div className="relative w-full sm:max-w-xs group">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-twitch-purple">
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  </div>
                  <input
                    type="text"
                    placeholder={t('userFollows.searchPlaceholder')}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.05] bg-black/40 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-700 focus:border-twitch-purple/30 focus:outline-none focus:ring-4 focus:ring-twitch-purple/5 transition-all outline-none"
                  />
                </div>
              </div>

              {searchMiss ? (
                <EmptyState message={t('userFollows.notFound', { query: search })} />
              ) : (
                <>
                  <FollowedChannelsGrid isLoading={false} edges={paginatedEdges} />
                  
                  {totalPages > 1 && (
                    <div className="mt-12 flex items-center justify-center gap-2">
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.03] text-zinc-400 transition-all hover:bg-white/[0.06] hover:text-white disabled:opacity-20 active:scale-90"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                      </button>
                      
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <button
                          key={page}
                          onClick={() => handlePageChange(page)}
                          className={`h-10 min-w-[40px] rounded-xl border px-2 text-sm font-bold transition-all active:scale-90 ${
                            currentPage === page
                              ? 'border-twitch-purple/30 bg-twitch-purple/20 text-white'
                              : 'border-white/5 bg-white/[0.03] text-zinc-500 hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          {page}
                        </button>
                      ))}

                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.03] text-zinc-400 transition-all hover:bg-white/[0.06] hover:text-white disabled:opacity-20 active:scale-90"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-white/[0.05] bg-[#0a0b10]/80 py-10">
          <div className="container mx-auto px-4 text-center">
             <div className="text-xs text-zinc-700">{t('userFollows.footer')}</div>
          </div>
        </footer>
      </div>
    </div>
  );
}
