import { memo } from 'react';
import { twitchBadgeLabel, twitchGlobalBadgeImageUrl } from '../../utils/twitchChatRich';
import { sortBadges } from './sortBadges';
import { ChatBadgeItem } from './ChatBadgeItem';
import type { TwitchBadge } from './types';

interface ChatBadgesProps {
  badges: TwitchBadge[];
}

export const ChatBadges = memo(function ChatBadges({ badges }: ChatBadgesProps) {
  const sorted = sortBadges(badges);
  return (
    <span className="mr-0.5 inline-flex flex-wrap items-center gap-0.5 align-middle">
      {sorted.map((b) => (
        <ChatBadgeItem
          key={`${b.name}-${b.version}`}
          b={b}
          imageUrl={twitchGlobalBadgeImageUrl(b.name, b.version)}
          label={twitchBadgeLabel(b.name)}
        />
      ))}
    </span>
  );
});
