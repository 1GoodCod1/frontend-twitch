import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { publicApi, TwitchUserStats, FollowedChannel } from '../api/public.api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../utils/errors';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { UserFollowsExplorer } from '../components/user/UserFollowsExplorer';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { btnGhost, btnLilac, panel } from '../theme/publicUi';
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
      <PublicPage>
        <div className="flex flex-1 items-center justify-center">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
        </div>
      </PublicPage>
    );
  }

  if (!userStats) {
    return (
      <PublicPage>
        <div className="flex flex-1 flex-col items-center justify-center gap-5 p-4 text-center">
          <h1 className="vl-display text-2xl font-semibold text-mist">{t('userProfile.notFoundTitle')}</h1>
          <Link to="/" className={`${btnGhost} px-6 py-3`}>
            {t('userProfile.backHome')}
          </Link>
        </div>
      </PublicPage>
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
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="full" className="py-6 sm:py-10 lg:px-10">
          <div className="vl-rise flex flex-col gap-8">
            <section className={`${panel} overflow-hidden`}>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-4 px-5 py-5 sm:px-7 sm:py-6">
                <img
                  src={getTwitchAvatarUrl(userStats.avatar, 150)}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-2xl bg-elevated object-cover ring-1 ring-line sm:h-20 sm:w-20"
                />
                <div className="min-w-0 flex-1">
                  <h1 className="truncate font-sans text-2xl font-bold text-mist sm:text-[2rem]">{userStats.displayName}</h1>
                  <p className="mt-1 font-mono text-sm text-shade">@{userStats.username}</p>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <Link
                    to={`/user/${userStats.username}/history`}
                    className={`${btnLilac} flex-1 text-sm sm:flex-none`}
                  >
                    {t('userProfile.participationHistory')}
                    {winCount > 0 && (
                      <span className="rounded-lg bg-kick/20 px-1.5 font-num text-xs tabular-nums">{winCount}</span>
                    )}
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

              <dl className="grid grid-cols-2 gap-2 px-5 pb-5 sm:grid-cols-3 sm:px-7 sm:pb-6 lg:grid-cols-6">
                {board.map((cell) => {
                  const isEntries = cell.label === t('userProfile.statEntries');
                  return (
                    <div key={cell.label} className="rounded-xl bg-[var(--hud-bg-3)] px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="truncate text-xs text-haze">{cell.label}</dt>
                        {isEntries && (
                          <Link
                            to={`/user/${userStats.username}/history`}
                            className="shrink-0 rounded-lg bg-[var(--hud-bg-solid)] px-2 py-0.5 text-[11px] font-medium text-peach transition-opacity hover:opacity-85"
                          >
                            Подробнее →
                          </Link>
                        )}
                      </div>
                      <dd className={`font-num mt-1.5 text-2xl font-bold tabular-nums ${cell.color}`}>{cell.val}</dd>
                    </div>
                  );
                })}
              </dl>
            </section>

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
