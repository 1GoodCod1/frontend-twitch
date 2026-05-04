import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { twitchGlobalBadgeImageUrl } from '../../utils/twitchChatRich';
import { twitchBadgeAbbrev } from '../../utils/twitchBadgeAbbrev';
import { sortBadges } from './sortBadges';
import { ChatBadgeItem } from './ChatBadgeItem';
import type { TwitchBadge } from './types';

interface ChatBadgesProps {
  badges: TwitchBadge[];
}

export const ChatBadges = memo(function ChatBadges({ badges }: ChatBadgesProps) {
  const { t } = useTranslation();
  const sorted = sortBadges(badges);
  return (
    <span className="mr-0.5 inline-flex flex-wrap items-center gap-0.5 align-middle">
      {sorted.map((b) => {
        const n = b.name.toLowerCase();
        const key = `badges.${n}`;
        const label = t(key, { defaultValue: twitchBadgeAbbrev(b.name) });
        return (
          <ChatBadgeItem
            key={`${b.name}-${b.version}`}
            b={b}
            imageUrl={twitchGlobalBadgeImageUrl(b.name, b.version)}
            label={label}
          />
        );
      })}
    </span>
  );
});
