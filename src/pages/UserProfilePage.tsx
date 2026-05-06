import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi, TwitchUserStats } from '../api/public.api';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { VibeLootLogo } from '../components/VibeLootLogo';

interface StreamStatus {
  live: boolean;
  title?: string;
  viewerCount?: number;
  gameName?: string;
  startedAt?: string;
}

const glassCard =
  'rounded-3xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] backdrop-blur-2xl';

export default function UserProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [, setStreamStatus] = useState<StreamStatus | null>(null);

  useEffect(() => {
    if (!username) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const user = await publicApi.findTwitchUser(username as string);
        if (!user || !user.id) {
          throw new Error(t('userProfile.loadError'));
        }

        const stats = await publicApi.getTwitchUserStats(user.id);
        setUserStats(stats);

        // Получаем статус стрима
        try {
          const status = await publicApi.getStreamLive(user.id);
          setStreamStatus(status);
        } catch (e) {
          console.error('Stream status error:', e);
        }
      } catch (error) {
        toast.error(getErrorMessage(error, t('userProfile.notFoundToast')));
        setUserStats(null);
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [username, t]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0a0b10]">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple" />
      </div>
    );
  }

  if (!userStats) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#0a0b10] p-4 text-center">
        <h1 className="text-2xl font-bold text-white">{t('userProfile.notFoundTitle')}</h1>
        <Link to="/" className="mt-4 text-twitch-purple hover:underline">{t('userProfile.backHome')}</Link>
      </div>
    );
  }

  const statCards = [
    { label: t('userProfile.statAge'), val: `${userStats.accountAgeDays} ${t('common.daysShort')}`, icon: '📅' },
    { label: t('userProfile.statFollowing'), val: userStats.followingCount ?? '—', icon: '❤️', color: 'text-cyan-400' },
    { label: t('userProfile.statFollowers'), val: userStats.followersCount || 0, icon: '👥' },
    { label: t('userProfile.statEntries'), val: userStats.participationCount || 0, icon: '🎯' },
    { label: t('userProfile.statWins'), val: userStats.winsHistory?.length || 0, icon: '🏆', color: 'text-emerald-400' },
    { label: t('userProfile.statChat'), val: userStats.messageCount || 0, icon: '💬' },
  ];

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
            <div className="flex h-16 items-center">
              <div className="flex items-center gap-3">
                <VibeLootLogo to="/" size="sm" />
                <span className="text-zinc-700" aria-hidden>/</span>
                <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">{t('userProfile.badge')}</span>
              </div>
            </div>
          </div>
        </nav>

        <main className="container mx-auto max-w-5xl flex-1 px-4 py-12 lg:px-8">
          {/* Profile Header Card */}
          <div className={`${glassCard} mb-8 p-8 sm:p-10 animate-page-in`}>
            <div className="flex flex-col sm:flex-row items-center gap-8">
              <div className="relative shrink-0">
                <img
                  src={getTwitchAvatarUrl(userStats.avatar, 300)}
                  alt={userStats.displayName}
                  className="h-32 w-32 rounded-full object-cover ring-4 ring-twitch-purple/20 shadow-2xl"
                />
                <div className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-[#9146ff] shadow-lg ring-4 ring-[#16171d]">
                  <svg className="h-4 w-4 fill-white" viewBox="0 0 24 24"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" /></svg>
                </div>
              </div>

              <div className="flex-1 text-center sm:text-left">
                <h1 className="text-4xl font-black tracking-tight text-white mb-1">{userStats.displayName}</h1>
                <p className="text-lg text-zinc-500 mb-6">@{userStats.username}</p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
                  <Link
                    to={`/user/${userStats.username}/follows`}
                    className="flex items-center gap-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 px-6 py-2.5 text-sm font-bold text-cyan-100 transition-all hover:bg-cyan-500/20 hover:border-cyan-500/40 active:scale-95"
                  >
                    <span className="text-xs">❤️</span>
                    {t('userProfile.channels')}
                  </Link>
                  <a
                    href={`https://twitch.tv/${userStats.username}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-xl bg-twitch-purple/10 border border-twitch-purple/20 px-6 py-2.5 text-sm font-bold text-white transition-all hover:bg-twitch-purple/20 hover:border-twitch-purple/40 active:scale-95 shadow-lg shadow-purple-900/10"
                  >
                    <svg className="h-4 w-4 fill-white" viewBox="0 0 24 24"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" /></svg>
                    {t('userProfile.openTwitch')}
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-8 animate-page-in delay-100">
            {statCards.map((card, i) => (
              <div key={i} className="rounded-2xl bg-[#16171d]/60 border border-white/[0.04] p-4 text-center transition-all hover:border-white/10 hover:bg-[#1c1e26]">
                <div className="flex items-center justify-center gap-1.5 mb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-600">{card.label}</span>
                  <span className="text-xs grayscale opacity-70">{card.icon}</span>
                </div>
                <div className={`text-xl font-black tabular-nums ${card.color || 'text-white'}`}>{card.val}</div>
              </div>
            ))}
          </div>

          {/* Activity / History */}
          <div className={`${glassCard} p-10 text-center animate-page-in delay-200`}>
            {userStats.winsHistory && userStats.winsHistory.length > 0 ? (
              <div className="text-left">
                <div className="flex items-center gap-3 mb-8">
                  <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                    <span className="text-lg">🏆</span>
                  </div>
                  <h3 className="text-xl font-bold text-white tracking-tight">{t('userProfile.winHistory')}</h3>
                </div>
                <div className="space-y-4">
                  {userStats.winsHistory.map((win, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl bg-white/[0.02] border border-white/[0.04] hover:bg-white/[0.04] transition-all group">
                      <div>
                        <p className="font-bold text-white mb-1 group-hover:text-twitch-purple transition-colors">{win.giveawayTitle}</p>
                        <div className="flex items-center gap-3 text-sm text-zinc-500">
                          <span>{t('userProfile.streamerLabel')} <span className="text-zinc-300 font-medium">{win.streamerName}</span></span>
                          <span className="text-zinc-700" aria-hidden>·</span>
                          <span>{format(new Date(win.wonAt), 'dd MMM yyyy, HH:mm', { locale: dfLocale })}</span>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-4 py-1.5 text-xs font-bold text-emerald-400">{t('userProfile.winBadge')}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-12">
                <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.03] border border-white/[0.05] text-zinc-600 mb-6">
                  <span className="text-2xl">🎮</span>
                </div>
                <h3 className="text-2xl font-bold text-white mb-3 tracking-tight">{t('userProfile.noHistoryTitle')}</h3>
                <p className="max-w-md mx-auto text-sm leading-relaxed text-zinc-500">
                  {t('userProfile.noHistoryBody')}
                </p>
              </div>
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-white/[0.05] bg-[#0a0b10]/80 py-10">
          <div className="container mx-auto px-4 text-center">
            <Link to="/privacy" className="text-xs font-bold uppercase tracking-widest text-zinc-600 hover:text-zinc-400 transition-colors">{t('userProfile.footerPrivacy')}</Link>
          </div>
        </footer>
      </div>
    </div>
  );
}
