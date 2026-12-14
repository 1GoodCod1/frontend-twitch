import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LegalLayout, type LegalSection } from '../components/public/LegalLayout';

const PrivacyPolicyPage = () => {
  const { t } = useTranslation();

  const sections: LegalSection[] = [
    { title: t('privacy.s1Title'), body: <p>{t('privacy.s1Body')}</p> },
    {
      title: t('privacy.s2Title'),
      body: (
        <>
          <p>
            <strong className="font-semibold text-mist">{t('privacy.s2p1Strong')}</strong> {t('privacy.s2p1')}
          </p>
          <p>
            <strong className="font-semibold text-mist">{t('privacy.s2p2Strong')}</strong> {t('privacy.s2p2')}
          </p>
          <p>
            <strong className="font-semibold text-mist">{t('privacy.s2p3Strong')}</strong> {t('privacy.s2p3')}
          </p>
          <p>
            <strong className="font-semibold text-mist">{t('privacy.s2p4Strong')}</strong> {t('privacy.s2p4')}
          </p>
        </>
      ),
    },
    {
      title: t('privacy.s3Title'),
      body: (
        <ul className="space-y-2">
          {[t('privacy.s3li1'), t('privacy.s3li2'), t('privacy.s3li3'), t('privacy.s3li4'), t('privacy.s3li5')].map(
            (li, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lilac" aria-hidden />
                <span>{li}</span>
              </li>
            ),
          )}
        </ul>
      ),
    },
    { title: t('privacy.s4Title'), body: <p>{t('privacy.s4Body')}</p> },
    { title: t('privacy.s5Title'), body: <p>{t('privacy.s5Body')}</p> },
    { title: t('privacy.s6Title'), body: <p>{t('privacy.s6Body')}</p> },
    { title: t('privacy.s7Title'), body: <p>{t('privacy.s7Body')}</p> },
    { title: t('privacy.s8Title'), body: <p>{t('privacy.s8Body')}</p> },
    {
      title: t('privacy.s9Title'),
      body: (
        <p>
          {t('privacy.s9Body')}{' '}
          <Link to="/privacy" className="text-peach hover:underline">
            1mpstudio.xyz/privacy
          </Link>
          {t('privacy.s9BodyAfter')}
        </p>
      ),
    },
  ];

  return (
    <LegalLayout
      updated={t('privacy.updated')}
      title={t('privacy.title')}
      intro={t('privacy.intro')}
      sections={sections}
      homeLabel={t('privacy.homeLink')}
    />
  );
};

export default PrivacyPolicyPage;
