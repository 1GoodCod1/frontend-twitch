import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { publicApi, TwitchUserStats } from '../api/public.api';
import { getErrorMessage } from '../utils/errors';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { btnGhost, panel } from '../theme/publicUi';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { giveawayOutcomeLabel } from '../utils/giveawayOutcome';

export default function UserWinHistoryPage() {
  const { username } = useParams<{ username: string }>();
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const user = await publicApi.findTwitchUser(username);
        if (!user?.id) throw new Error(t('userProfile.loadError'));
        const stats = await publicApi.getTwitchUserStats(user.id);
        setUserStats(stats);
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

  const wins = userStats.giveawayEvents ?? userStats.winsHistory ?? [];

  return (
    <PublicPage>
      <PublicNav width="lg" logoSize="sm">
        <LanguageSwitcher tone="soft" />
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="lg" className="py-8 sm:py-12">
          <div className="vl-rise flex flex-col gap-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="vl-display text-2xl font-semibold text-mist">{t('userProfile.participationHistory')}</h1>
                <p className="mt-1 font-num text-sm text-shade">@{userStats.username}</p>
              </div>
              <Link to={`/user/${userStats.username}`} className={`${btnGhost} px-4 py-2 text-xs`}>
                {t('userProfile.backToProfile')}
              </Link>
            </div>

            {wins.length > 0 ? (
              <ol className="relative ml-3 border-l border-mist/[0.09] pl-7 sm:ml-4 sm:pl-9">
                {wins.map((win, idx) => (
                  <li key={idx} className="relative pb-8 last:pb-0">
                    <span
                      className="absolute -left-[calc(1.75rem+5px)] top-1.5 h-2.5 w-2.5 rounded-full bg-mint ring-4 ring-dusk sm:-left-[calc(2.25rem+5px)]"
                      aria-hidden
                    />
                    <p className="font-num text-[11px] uppercase tracking-[0.14em] text-shade">
                      {format(new Date(win.wonAt), 'dd MMM yyyy, HH:mm', { locale: dfLocale })}
                    </p>
                    <p className="mt-2 text-[17px] font-semibold text-mist">{giveawayOutcomeLabel(win, t)}</p>
                    <p className="mt-1 text-sm text-haze">
                      {t('userProfile.streamerLabel')} <span className="text-lilac">{win.streamerName}</span>
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <div className={`${panel} flex flex-col items-center gap-5 py-14 text-center`}>
                <h3 className="vl-display text-[1.4rem] font-semibold text-mist">{t('userProfile.noHistoryTitle')}</h3>
                <p className="max-w-md px-6 text-sm leading-relaxed text-haze">{t('userProfile.noHistoryBody')}</p>
              </div>
            )}
          </div>
        </Container>
      </main>

      <PublicFooter width="lg">
        <span />
        <Link to="/privacy" className="transition-colors hover:text-peach">
          {t('userProfile.footerPrivacy')}
        </Link>
      </PublicFooter>
    </PublicPage>
  );
}
