import { useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { FairnessCertificateView } from '../components/fairness/FairnessCertificateView';
import { glassPanel } from '../components/streamer-dashboard/dashboardUi';

export default function FairnessPage() {
  const { giveawayId } = useParams<{ giveawayId: string }>();
  const [searchParams] = useSearchParams();
  const rollParam = Number(searchParams.get('roll'));
  const rollIndex = Number.isInteger(rollParam) && rollParam > 0 ? rollParam : null;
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
          to="/fairness"
          className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm"
        >
          ← Все розыгрыши
        </Link>
        {viewer && (
          <Link
            to="/viewer/dashboard"
            className="text-xs font-medium text-peach transition-colors hover:text-mist sm:text-sm"
          >
            Мои участия
          </Link>
        )}
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-7 sm:py-10">
          <div className="vl-rise mx-auto w-full max-w-3xl">
            <div className="mb-5 flex flex-col items-start gap-2">
              <Link
                to="/fairness"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--hud-bg-solid)] px-3 py-1.5 text-xs font-medium text-haze transition-colors hover:text-mist"
              >
                ← Назад
              </Link>
              <h1 className="text-2xl font-bold tracking-tight text-mist sm:text-3xl">
                Проверка честности
              </h1>
            </div>

            {giveawayId ? (
              <FairnessCertificateView
                giveawayId={giveawayId}
                rollIndex={rollIndex}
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
          © 2026 1MP Studio
        </span>
        <Link to="/privacy" className="text-xs text-shade transition-colors hover:text-mist">
          Политика конфиденциальности
        </Link>
      </PublicFooter>
    </PublicPage>
  );
}
