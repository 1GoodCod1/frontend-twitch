import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mb-10">
    <h2 className="text-lg font-semibold text-white mb-3">{title}</h2>
    <div className="text-gray-400 text-sm leading-relaxed space-y-3">{children}</div>
  </section>
);

const PrivacyPolicyPage = () => {
  const { t } = useTranslation();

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

        <Section title={t('privacy.s2Title')}>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p1Strong')}</strong> {t('privacy.s2p1')}
          </p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p2Strong')}</strong> {t('privacy.s2p2')}
          </p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p3Strong')}</strong> {t('privacy.s2p3')}
          </p>
          <p>
            <strong className="text-gray-300">{t('privacy.s2p4Strong')}</strong> {t('privacy.s2p4')}
          </p>
        </Section>

        <Section title={t('privacy.s3Title')}>
          <ul className="list-disc pl-5 space-y-2">
            <li>{t('privacy.s3li1')}</li>
            <li>{t('privacy.s3li2')}</li>
            <li>{t('privacy.s3li3')}</li>
            <li>{t('privacy.s3li4')}</li>
            <li>{t('privacy.s3li5')}</li>
          </ul>
        </Section>

        <Section title={t('privacy.s4Title')}>
          <p>{t('privacy.s4Body')}</p>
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
          <p>
            {t('privacy.s9Body')}{' '}
            <Link to="/privacy" className="text-twitch-purple hover:text-purple-400">
              vibeloot.live/privacy
            </Link>
            {t('privacy.s9BodyAfter')}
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
