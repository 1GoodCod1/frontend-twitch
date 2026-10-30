import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { NavLink, PublicNav } from '../public/PublicChrome';
import { SparkIcon } from './PublicGiveawayIcons';
import { chipPeach } from './publicGiveawayUi';

export function PublicGiveawayNav() {
  const { t } = useTranslation();

  return (
    <PublicNav width="wide">
      <span className={`${chipPeach} hidden sm:inline-flex`}>
        <SparkIcon className="h-3 w-3" />
        {t('publicGiveaway.badge')}
      </span>
      <NavLink to="/">{t('publicGiveaway.aboutLink')}</NavLink>
      <LanguageSwitcher tone="soft" />
    </PublicNav>
  );
}
