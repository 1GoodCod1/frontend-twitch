import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { StrogoLogo } from '../components/StrogoLogo';
import { PublicBackdrop } from '../components/public/PublicChrome';
import { btnPrimary } from '../theme/publicUi';

/** 404 без карточки по центру: цифра уходит за край, текст прижат к низу. */
const NotFoundPage = () => {
  const { t } = useTranslation();

  return (
    <div className="vl relative flex min-h-screen flex-col overflow-hidden">
      <PublicBackdrop />

      <div className="relative z-10 flex min-h-screen flex-col px-6 py-8 sm:px-10 lg:py-12">
        <StrogoLogo to="/" size="md" tone="soft" />

        <div className="vl-rise flex flex-1 flex-col justify-center">
          <div className="relative">
            {/* Цифра как графика: обрезана правым краем экрана */}
            <span
              className="pointer-events-none block select-none font-num text-[clamp(7rem,26vw,20rem)] font-bold leading-[0.8] text-lilac/20"
              aria-hidden
            >
              404
            </span>

            <div className="mt-8 max-w-lg rounded-2xl bg-[var(--hud-bg-solid)] p-6 sm:p-8">
              <h1 className="font-sans text-[clamp(1.6rem,4vw,2.2rem)] font-bold tracking-tight text-mist">
                {t('notFound.title')}
              </h1>
              <p className="mt-3 text-[15px] leading-relaxed text-haze">{t('notFound.description')}</p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link to="/" className={`${btnPrimary} rounded-xl px-6 py-3`}>
                  {t('notFound.home')}
                </Link>
                <Link to="/draw" className="inline-flex items-center rounded-xl bg-[var(--hud-bg-3)] px-5 py-3 text-sm font-semibold text-mist transition-opacity hover:opacity-85">
                  {t('welcome.navQuick')}
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-shade">
          <Link to="/draw" className="transition-colors hover:text-peach">
            {t('welcome.navQuick')}
          </Link>
          <Link to="/privacy" className="transition-colors hover:text-peach">
            {t('public.footerPrivacy')}
          </Link>
          <Link to="/terms" className="transition-colors hover:text-peach">
            {t('public.footerTerms')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
