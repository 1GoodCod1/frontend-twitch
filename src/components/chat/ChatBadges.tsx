import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { twitchGlobalBadgeImageUrl } from '../../utils/twitchChatRich';
import { twitchBadgeAbbrev } from '../../utils/twitchBadgeAbbrev';
import { sortBadges } from './sortBadges';
import { ChatBadgeItem } from './ChatBadgeItem';
import type { TwitchBadge } from './types';

interface ChatBadgesProps {
  badges: TwitchBadge[];
  /** «set/version» → url — настоящие значки Twitch (глобальные + канала) */
  badgeMap?: Record<string, string>;
}

export const ChatBadges = memo(function ChatBadges({ badges, badgeMap }: ChatBadgesProps) {
  const { t } = useTranslation();
  const sorted = sortBadges(badges);
  return (
    <span className="mr-1 inline-flex items-center gap-[3px] align-[-3px]">
      {sorted.map((b) => {
        const n = b.name.toLowerCase();
        const label = t(`badges.${n}`, { defaultValue: twitchBadgeAbbrev(b.name) });
        const url = badgeMap?.[`${n}/${b.version}`] ?? twitchGlobalBadgeImageUrl(b.name, b.version);
        return <ChatBadgeItem key={`${b.name}-${b.version}`} b={b} imageUrl={url} label={label} />;
      })}
    </span>
  );
});
