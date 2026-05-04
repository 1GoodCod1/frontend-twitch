import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

const Section = ({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) => (
  <section className="mb-10 scroll-mt-24" id={id}>
    <h2 className="text-lg font-semibold text-white mb-3">{title}</h2>
    <div className="text-gray-400 text-sm leading-relaxed space-y-3">{children}</div>
  </section>
);

const PrivacyPolicyPage = () => {
  const { hash, pathname } = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    if (pathname !== '/privacy' || !hash) return;
    const id = hash.replace(/^#/, '');
    if (!id) return;
    const idFrame = requestAnimationFrame(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(idFrame);
  }, [hash, pathname]);

  return (
    <div className="min-h-screen bg-twitch-dark">
      <nav className="bg-twitch-dark-hover border-b border-gray-800">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <VibeLootLogo to="/" size="md" />
            <LanguageSwitcher />
          </div>
        </div>
      </nav>

      <div className="container mx-auto px-4 py-10 max-w-3xl pb-16">
        <p className="text-xs text-gray-500 mb-2">{t('privacy.updated')}</p>
        <h1 className="text-3xl font-bold text-white mb-6">{t('privacy.title')}</h1>
        <p className="text-gray-400 text-sm leading-relaxed mb-10">{t('privacy.intro')}</p>

        <Section title={t('privacy.s1Title')}>
          <p>{t('privacy.s1Body')}</p>
        </Section>

        <Section title={t('privacy.s2Title')} id="privacy-cookies-session">
          <p>{t('privacy.s2p1')}</p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p2Strong')}</strong> {t('privacy.s2p2')}
          </p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p3Strong')}</strong> {t('privacy.s2p3')}
          </p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p4Strong')}</strong> {t('privacy.s2p4')}
          </p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p5Strong')}</strong> {t('privacy.s2p5')}
          </p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p6Strong')}</strong> {t('privacy.s2p6')}
          </p>
        </Section>

        <Section title={t('privacy.s3Title')}>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-gray-300">{t('privacy.s3i1Strong')}</strong> {t('privacy.s3i1')}
            </li>
            <li>
              <strong className="text-gray-300">{t('privacy.s3i2Strong')}</strong>{' '}
              {t('privacy.s3i2Intro')}{' '}
              <Link to="/privacy#privacy-cookies-session" className="text-twitch-purple hover:text-purple-400">
                {t('privacy.section2Link')}
              </Link>
              {t('privacy.s3i2Rest')}
            </li>
            <li>
              <strong className="text-gray-300">{t('privacy.s3i3Strong')}</strong> {t('privacy.s3i3')}
            </li>
            <li>
              <strong className="text-gray-300">{t('privacy.s3i4Strong')}</strong> {t('privacy.s3i4')}
            </li>
            <li>
              <strong className="text-gray-300">{t('privacy.s3i5Strong')}</strong> {t('privacy.s3i5')}
            </li>
          </ul>
        </Section>

        <Section title={t('privacy.s4Title')}>
          <ul className="list-disc pl-5 space-y-2">
            <li>{t('privacy.s4li1')}</li>
            <li>{t('privacy.s4li2')}</li>
            <li>{t('privacy.s4li3')}</li>
            <li>{t('privacy.s4li4')}</li>
          </ul>
        </Section>

        <Section title={t('privacy.s5Title')}>
          <p>{t('privacy.s5Body')}</p>
        </Section>

        <Section title={t('privacy.s6Title')}>
          <p>{t('privacy.s6Body')}</p>
        </Section>

        <Section title={t('privacy.s7Title')}>
          <p>{t('privacy.s7Body')}</p>
        </Section>

        <Section title={t('privacy.s8Title')}>
          <p>{t('privacy.s8Body')}</p>
        </Section>

        <Section title={t('privacy.s9Title')}>
          <p>{t('privacy.s9Body')}</p>
        </Section>

        <Section title={t('privacy.s10Title')}>
          <p>
            {t('privacy.s10Body')}{' '}
            <Link to="/privacy" className="text-twitch-purple hover:text-purple-400">
              /privacy
            </Link>
            {t('privacy.s10BodyAfter')}
          </p>
        </Section>

        <div className="pt-6 border-t border-gray-800">
          <Link
            to="/"
            className="inline-flex items-center text-sm font-medium text-twitch-purple hover:text-purple-400 transition-colors"
          >
            {t('privacy.homeLink')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicyPage;
