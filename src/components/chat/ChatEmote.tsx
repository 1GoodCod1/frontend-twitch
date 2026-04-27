import { memo, useState } from 'react';
import { twitchEmoteImageUrl } from '../../utils/twitchChatRich';

interface ChatEmoteProps {
  emoteId: string;
  name: string;
}

export const ChatEmote = memo(function ChatEmote({ emoteId, name }: ChatEmoteProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="rounded bg-zinc-700/80 px-0.5 text-zinc-300" title={name}>
        {name}
      </span>
    );
  }
  return (
    <img
      src={twitchEmoteImageUrl(emoteId)}
      alt={name}
      title={name}
      className="mx-px inline-block h-7 max-h-7 w-auto max-w-[120px] align-middle object-contain"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
});
