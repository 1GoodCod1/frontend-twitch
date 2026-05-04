import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VibeLootLogo } from '../components/VibeLootLogo';

const NotFoundPage = () => {
  const { t } = useTranslation();
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#101118] flex items-center justify-center p-4 sm:p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-5%,rgba(124,58,237,0.11),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_42%_at_0%_100%,rgba(45,212,191,0.08),transparent_52%)]" />

      <div className="relative z-10 w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <VibeLootLogo showText size="md" />
        </div>

        <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-8 backdrop-blur-sm shadow-[0_24px_80px_-24px_rgba(0,0,0,0.6)]">
          <div className="mb-6 inline-flex items-center justify-center">
            <div className="text-[120px] font-bold leading-none bg-gradient-to-br from-twitch-purple via-purple-400 to-teal-400 bg-clip-text text-transparent">
              404
            </div>
          </div>

          <h1 className="mb-3 text-2xl font-semibold text-white">
            {t('notFound.title')}
          </h1>

          <p className="mb-8 text-sm text-panel-muted leading-relaxed">
            {t('notFound.description')}
          </p>

          <Link
            to="/"
            className="group relative inline-flex w-full items-center justify-center overflow-hidden rounded-xl bg-twitch-purple px-4 py-3.5 text-sm font-semibold text-white shadow-[0_12px_40px_-8px_rgba(145,70,255,0.55)] transition-all duration-200 hover:bg-[#7c3aed] hover:shadow-[0_16px_48px_-8px_rgba(145,70,255,0.65)]"
          >
            {t('notFound.home')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
