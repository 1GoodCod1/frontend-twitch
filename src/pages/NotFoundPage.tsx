import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { PublicBackdrop } from '../components/public/PublicChrome';
import { btnGhost, btnPrimary } from '../theme/publicUi';

/** 404 без карточки по центру: цифра уходит за край, текст прижат к низу. */
const NotFoundPage = () => {
  const { t } = useTranslation();

  return (
    <div className="vl relative flex min-h-screen flex-col overflow-hidden">
      <PublicBackdrop />

      <div className="relative z-10 flex min-h-screen flex-col px-6 py-8 sm:px-10 lg:py-12">
        <VibeLootLogo to="/" size="md" tone="soft" />

        <div className="vl-rise flex flex-1 flex-col justify-center">
          <div className="relative">
            {/* Цифра как графика: обрезана правым краем экрана */}
            <span
              className="vl-display pointer-events-none block select-none text-[clamp(7rem,26vw,20rem)] font-semibold leading-[0.8] text-lilac/20"
              aria-hidden
            >
              404
            </span>

            <div className="mt-8 max-w-lg border-l-2 border-peach/60 pl-6 sm:pl-8">
              <h1 className="vl-display text-[clamp(1.6rem,4vw,2.4rem)] font-semibold text-mist">
                {t('notFound.title')}
              </h1>
              <p className="mt-4 text-[15px] leading-[1.8] text-haze">{t('notFound.description')}</p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to="/" className={`${btnPrimary} px-7 py-3.5`}>
                  {t('notFound.home')}
                </Link>
                <Link to="/draw" className={`${btnGhost} px-6 py-3.5`}>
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
