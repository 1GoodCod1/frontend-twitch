import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi, TwitchUserStats, FollowedChannel } from '../api/public.api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../utils/errors';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { UserFollowsExplorer } from '../components/user/UserFollowsExplorer';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { btnGhost, btnLilac } from '../theme/publicUi';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { analyzeAndEnrichFollows } from '../utils/followPatterns';

export default function UserProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { t, i18n } = useTranslation();
  const isRu = i18n.language.startsWith('ru');
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [follows, setFollows] = useState<FollowedChannel[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [followsLoading, setFollowsLoading] = useState(true);
  const [followsError, setFollowsError] = useState<string | null>(null);

  useEffect(() => {
    if (!username) return;

    const loadData = async () => {
      setLoading(true);
      setFollowsLoading(true);
      setFollowsError(null);
      try {
        const user = await publicApi.findTwitchUser(username as string);
        if (!user || !user.id) {
          throw new Error(t('userProfile.loadError'));
        }

        const [stats, followsList] = await Promise.all([
          publicApi.getTwitchUserStats(user.id),
          publicApi.getTwitchUserFollows(user.id).catch(() => {
            setFollowsError(t('userProfile.channelsLoadError'));
            return [] as FollowedChannel[];
          }),
        ]);
        setUserStats(stats);
        setFollows(followsList);
      } catch (error) {
        toast.error(getErrorMessage(error, t('userProfile.notFoundToast')));
        setUserStats(null);
        setFollows(null);
      } finally {
        setLoading(false);
        setFollowsLoading(false);
      }
    };

    void loadData();
  }, [username, t]);

  const { enriched: enrichedFollows, analytics } = useMemo(
    () => analyzeAndEnrichFollows(follows ?? [], isRu),
    [follows, isRu]
  );

  useEffect(() => {
    if (loading || followsLoading) return;
    if (window.location.hash !== '#channels') return;
    requestAnimationFrame(() => {
      document.getElementById('channels')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, [loading, followsLoading]);

  if (loading) {
    return (
      <div className="vl flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
      </div>
    );
  }

  if (!userStats) {
    return (
      <div className="vl flex min-h-screen flex-col items-center justify-center gap-5 p-4 text-center">
        <h1 className="vl-display text-2xl font-semibold text-mist">{t('userProfile.notFoundTitle')}</h1>
        <Link to="/" className={`${btnGhost} px-6 py-3`}>
          {t('userProfile.backHome')}
        </Link>
      </div>
    );
  }

  const board = [
    { label: t('userProfile.statAge'), val: `${userStats.accountAgeDays} ${t('common.daysShort')}`, color: 'text-mist' },
    { label: t('userProfile.statFollowing'), val: userStats.followingCount ?? follows?.length ?? '—', color: 'text-lilac' },
    { label: t('userProfile.statFollowers'), val: userStats.followersCount || 0, color: 'text-mist' },
    { label: t('userProfile.messagesInStream'), val: userStats.messageCount ?? 0, color: 'text-mint' },
    { label: t('userProfile.statEntries'), val: userStats.participationCount || 0, color: 'text-peach' },
    { label: t('userProfile.statWins'), val: userStats.winsHistory?.length || 0, color: 'text-mint' },
  ];

  const winCount = userStats.giveawayEvents?.length ?? userStats.winsHistory?.length ?? 0;

  return (
    <PublicPage>
      <PublicNav width="full" logoSize="sm">
        <LanguageSwitcher tone="soft" />
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="full" className="py-8 sm:py-12 lg:px-10">
          <div className="vl-rise flex flex-col gap-10">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-5">
                <img
                  src={getTwitchAvatarUrl(userStats.avatar, 150)}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-2xl bg-elevated object-cover ring-2 ring-line/80 sm:h-[4.5rem] sm:w-[4.5rem]"
                />
                <div className="min-w-0">
                  <h1 className="vl-display truncate text-2xl font-semibold text-mist sm:text-3xl">{userStats.displayName}</h1>
                  <p className="font-num text-sm text-shade sm:text-base">@{userStats.username}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/user/${userStats.username}/history`}
                  className={`${btnLilac} text-sm`}
                >
                  {t('userProfile.participationHistory')}
                  {winCount > 0 ? ` (${winCount})` : ''}
                </Link>
                <a
                  href={`https://twitch.tv/${userStats.username}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btnGhost} px-4 py-2.5 text-sm`}
                >
                  Twitch ↗
                </a>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {board.map((cell) => (
                <div
                  key={cell.label}
                  className="rounded-2xl border border-line/70 bg-elevated px-4 py-5 text-center shadow-sm transition-colors hover:border-line"
                >
                  <div className={`vl-display text-2xl font-semibold sm:text-[1.75rem] ${cell.color}`}>{cell.val}</div>
                  <div className="mt-2 font-num text-[10px] uppercase tracking-[0.12em] text-shade sm:text-[11px]">{cell.label}</div>
                </div>
              ))}
            </div>

            <section id="channels" className="scroll-mt-24">
              <UserFollowsExplorer
                enriched={enrichedFollows}
                analytics={analytics}
                isLoading={followsLoading}
                error={followsError}
              />
            </section>
          </div>
        </Container>
      </main>

      <PublicFooter width="full">
        <span />
        <Link to="/privacy" className="transition-colors hover:text-peach">
          {t('userProfile.footerPrivacy')}
        </Link>
      </PublicFooter>
    </PublicPage>
  );
}
