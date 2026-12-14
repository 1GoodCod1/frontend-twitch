import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LegalLayout, type LegalSection } from '../components/public/LegalLayout';

const TermsPage = () => {
  const { t } = useTranslation();

  const sections: LegalSection[] = [
    { title: t('terms.s1Title'), body: <p>{t('terms.s1Body')}</p> },
    { title: t('terms.s2Title'), body: <p>{t('terms.s2Body')}</p> },
    {
      title: t('terms.s3Title'),
      body: (
        <ul className="space-y-2">
          {[t('terms.s3li1'), t('terms.s3li2'), t('terms.s3li3'), t('terms.s3li4'), t('terms.s3li5')].map((li, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lilac" aria-hidden />
              <span>{li}</span>
            </li>
          ))}
        </ul>
      ),
    },
    { title: t('terms.s4Title'), body: <p>{t('terms.s4Body')}</p> },
    { title: t('terms.s5Title'), body: <p>{t('terms.s5Body')}</p> },
    { title: t('terms.s6Title'), body: <p>{t('terms.s6Body')}</p> },
    { title: t('terms.s7Title'), body: <p>{t('terms.s7Body')}</p> },
    { title: t('terms.s8Title'), body: <p>{t('terms.s8Body')}</p> },
    { title: t('terms.s9Title'), body: <p>{t('terms.s9Body')}</p> },
    {
      title: t('terms.s10Title'),
      body: (
        <p>
          {t('terms.s10Body')}{' '}
          <Link to="/privacy" className="text-peach hover:underline">
            1mpstudio.xyz/privacy
          </Link>
          {t('terms.s10BodyAfter')}
        </p>
      ),
    },
    { title: t('terms.s11Title'), body: <p>{t('terms.s11Body')}</p> },
  ];

  return (
    <LegalLayout
      updated={t('terms.updated')}
      title={t('terms.title')}
      intro={t('terms.intro')}
      sections={sections}
      homeLabel={t('terms.homeLink')}
    />
  );
};

export default TermsPage;
