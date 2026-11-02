import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { FairnessCertificateView } from '../components/fairness/FairnessCertificateView';
import { glassPanel } from '../components/streamer-dashboard/dashboardUi';

export default function FairnessPage() {
  const { giveawayId } = useParams<{ giveawayId: string }>();
  const viewer = useViewerAuthStore((s) => s.viewer);
  const sessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchMe = useViewerAuthStore((s) => s.fetchMe);

  useEffect(() => {
    if (!sessionChecked) {
      void fetchMe();
    }
  }, [sessionChecked, fetchMe]);

  return (
    <PublicPage>
      <PublicNav width="xl" logoSize="sm">
        <Link
          to="/"
          className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm"
        >
          ← На главную
        </Link>
        {viewer && (
          <Link
            to="/viewer/dashboard"
            className="text-xs font-medium text-peach transition-colors hover:text-mist sm:text-sm"
          >
            Мои участия
          </Link>
        )}
        <LanguageSwitcher tone="soft" />
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-7 sm:py-10">
          <div className="vl-rise mx-auto w-full max-w-5xl">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-mist sm:text-3xl tracking-tight">
                Проверка честности
              </h1>
              <p className="mt-1 text-xs text-haze sm:text-sm">
                Криптографический сертификат розыгрыша и верификация случайности в браузере
              </p>
            </div>

            {giveawayId ? (
              <FairnessCertificateView
                giveawayId={giveawayId}
                viewerTwitchId={viewer?.twitchUserId ?? null}
              />
            ) : (
              <div className={`${glassPanel} p-8 text-center text-sm text-shade`}>
                Не указан идентификатор розыгрыша.
              </div>
            )}
          </div>
        </Container>
      </main>

      <PublicFooter width="xl">
        <span className="text-xs text-shade">
          © 2026 VibeLoot
        </span>
        <Link to="/privacy" className="text-xs text-shade transition-colors hover:text-mist">
          Политика конфиденциальности
        </Link>
      </PublicFooter>
    </PublicPage>
  );
}
