import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { VibeLootLogo } from '../VibeLootLogo';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { SparkIcon } from './PublicGiveawayIcons';

export function PublicGiveawayNav() {
  const { t } = useTranslation();

  return (
    <nav className="sticky top-0 z-50 border-b border-black/40 bg-[#101119]/80 backdrop-blur-xl">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-8">
        <VibeLootLogo to="/" size="md" />
        <div className="flex items-center gap-4">
          <span className="hidden items-center gap-1.5 rounded-md bg-twitch-purple/20 px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-twitch-purple/90 sm:inline-flex">
            <SparkIcon className="h-3 w-3" />
            {t('publicGiveaway.badge')}
          </span>
          <Link to="/welcome" className="hidden text-sm text-zinc-500 transition-colors hover:text-white sm:inline">
            {t('publicGiveaway.aboutLink')}
          </Link>
          <LanguageSwitcher />
        </div>
      </div>
    </nav>
  );
}
