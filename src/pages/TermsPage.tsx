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

const TermsPage = () => {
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
        <p className="text-xs text-gray-500 mb-2">{t('terms.updated')}</p>
        <h1 className="text-3xl font-bold text-white mb-6">{t('terms.title')}</h1>
        <p className="text-gray-400 text-sm leading-relaxed mb-10">{t('terms.intro')}</p>

        <Section title={t('terms.s1Title')}>
          <p>{t('terms.s1Body')}</p>
        </Section>

        <Section title={t('terms.s2Title')}>
          <p>{t('terms.s2Body')}</p>
        </Section>

        <Section title={t('terms.s3Title')}>
          <ul className="list-disc pl-5 space-y-2">
            <li>{t('terms.s3li1')}</li>
            <li>{t('terms.s3li2')}</li>
            <li>{t('terms.s3li3')}</li>
            <li>{t('terms.s3li4')}</li>
            <li>{t('terms.s3li5')}</li>
          </ul>
        </Section>

        <Section title={t('terms.s4Title')}>
          <p>{t('terms.s4Body')}</p>
        </Section>

        <Section title={t('terms.s5Title')}>
          <p>{t('terms.s5Body')}</p>
        </Section>

        <Section title={t('terms.s6Title')}>
          <p>{t('terms.s6Body')}</p>
        </Section>

        <Section title={t('terms.s7Title')}>
          <p>{t('terms.s7Body')}</p>
        </Section>

        <Section title={t('terms.s8Title')}>
          <p>{t('terms.s8Body')}</p>
        </Section>

        <Section title={t('terms.s9Title')}>
          <p>{t('terms.s9Body')}</p>
        </Section>

        <Section title={t('terms.s10Title')}>
          <p>
            {t('terms.s10Body')}{' '}
            <Link to="/privacy" className="text-twitch-purple hover:text-purple-400">
              vibeloot.live/privacy
            </Link>
            {t('terms.s10BodyAfter')}
          </p>
        </Section>

        <Section title={t('terms.s11Title')}>
          <p>{t('terms.s11Body')}</p>
        </Section>

        <div className="pt-6 border-t border-gray-800">
          <Link
            to="/"
            className="inline-flex items-center text-sm font-medium text-twitch-purple hover:text-purple-400 transition-colors"
          >
            {t('terms.homeLink')}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default TermsPage;
