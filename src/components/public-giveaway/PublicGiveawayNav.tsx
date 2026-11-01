import { LanguageSwitcher } from '../LanguageSwitcher';
import { PublicNav } from '../public/PublicChrome';

export function PublicGiveawayNav() {
  return (
    <PublicNav width="wide">
      <LanguageSwitcher tone="soft" />
    </PublicNav>
  );
}
