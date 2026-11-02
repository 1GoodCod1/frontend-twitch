import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format, formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { publicApi, TwitchUserStats } from '../api/public.api';
import { getErrorMessage } from '../utils/errors';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { btnGhost, panel } from '../theme/publicUi';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { WinnerStatusBadge } from '../components/common/WinnerStatusBadge';

function SummaryCell({ label, value, valueClassName = 'text-mist' }: { label: string; value: number; valueClassName?: string }) {
  return (
    <div className="bg-plum px-4 py-3.5 sm:px-6">
      <p className="truncate font-num text-[10px] uppercase tracking-[0.14em] text-shade">{label}</p>
      <p className={`mt-1 font-num text-2xl font-semibold tabular-nums ${valueClassName}`}>{value}</p>
    </div>
  );
}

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

  const wins = userStats.giveawayEvents ?? userStats.winsHistory ?? [];
  const wonCount = wins.filter((item) => !('status' in item) || item.status === 'WON').length;
  const rerollCount = wins.filter((item) => 'status' in item && item.status === 'REROLLED').length;
  const byStreamer = new Map<string, typeof wins>();
  for (const win of wins) {
    const name = win.streamerName || '—';
    const rows = byStreamer.get(name) ?? [];
    rows.push(win);
    byStreamer.set(name, rows);
  }
  const streamerGroups = [...byStreamer.entries()].sort((a, b) => {
    const aTime = Math.max(...a[1].map((item) => new Date(item.wonAt).getTime()));
    const bTime = Math.max(...b[1].map((item) => new Date(item.wonAt).getTime()));
    return bTime - aTime;
  });

  return (
    <PublicPage>
      <PublicNav width="lg" logoSize="sm">
        <LanguageSwitcher tone="soft" />
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="lg" className="py-6 sm:py-10">
          <div className="vl-rise flex flex-col gap-6">
            <section className={`${panel} overflow-hidden`}>
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-6">
                <div className="min-w-0">
                  <h1 className="vl-display text-2xl font-semibold text-mist">{t('userProfile.participationHistory')}</h1>
                  <p className="mt-1 font-mono text-sm text-shade">@{userStats.username}</p>
                </div>
                <Link to={`/user/${userStats.username}`} className={`${btnGhost} px-4 py-2 text-xs`}>
                  ← {t('userProfile.backToProfile')}
                </Link>
              </div>
              {wins.length > 0 && (
                <div className="grid grid-cols-3 gap-px border-t border-line/70 bg-line/70">
                  <SummaryCell label={t('public.statEntries')} value={wins.length} />
                  <SummaryCell label={t('winnerModal.outcomeWon')} value={wonCount} valueClassName="text-emerald-400" />
                  <SummaryCell label={t('winnerModal.outcomeRerolled')} value={rerollCount} valueClassName="text-amber-400" />
                </div>
              )}
            </section>

            {wins.length > 0 ? (
                <div className="flex flex-col gap-4">
                  {streamerGroups.map(([streamer, group]) => {
                    const rows = [...group].sort(
                      (a, b) => new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime(),
                    );
                    return (
                    <section key={streamer} className={`${panel} overflow-hidden`}>
                      <div className="flex items-center gap-3 border-b border-line/70 bg-veil/30 px-4 py-3 sm:px-5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-veil font-num text-xs font-bold uppercase text-mist">
                          {streamer.slice(0, 1)}
                        </span>
                        <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-mist">{streamer}</h2>
                        <span className="shrink-0 rounded-full border border-line/70 px-2 py-0.5 font-num text-xs tabular-nums text-haze">{rows.length}</span>
                      </div>
                      <ul className="divide-y divide-line/60">
                        {rows.map((win, idx) => {
                          const status = 'status' in win ? (win.status as string) : 'WON';
                          const rerollReason = 'rerollReason' in win ? (win.rerollReason as string | null) : null;
                          const winObj = win as { giveawayTitle?: string; giveaway?: { title?: string } };
                          const title =
                            winObj.giveaway?.title ||
                            winObj.giveawayTitle ||
                            t('winnersHistory.defaultTitle', 'Розыгрыш');
                          const when = new Date(win.wonAt);
                          return (
                            <li key={`${streamer}-${idx}`} className="grid gap-2 px-4 py-3.5 transition-colors hover:bg-mist/[0.02] sm:grid-cols-[8.5rem_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-5">
                              <div className="font-num text-xs leading-snug">
                                <p className="tabular-nums text-mist">{format(when, 'd MMM yyyy, HH:mm', { locale: dfLocale })}</p>
                                <p className="text-shade">{formatDistanceToNow(when, { addSuffix: true, locale: dfLocale })}</p>
                              </div>
                              <div className="flex min-w-0 items-center gap-3">
                                <WinnerStatusBadge
                                  status={status}
                                  rerollReason={rerollReason}
                                />
                                <p className="min-w-0 flex-1 truncate text-sm font-medium text-mist">{title}</p>
                              </div>
                              <span className="hidden sm:block" />
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                    );
                  })}
                </div>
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
