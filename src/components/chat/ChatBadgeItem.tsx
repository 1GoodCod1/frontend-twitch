import { memo, useState } from 'react';
import type { TwitchBadge } from './types';

interface ChatBadgeItemProps {
  b: TwitchBadge;
  imageUrl: string | null;
  label: string;
}

export const ChatBadgeItem = memo(function ChatBadgeItem({ b, imageUrl, label }: ChatBadgeItemProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const title = `${b.name} ${b.version}`;

  if (!imageUrl || imgFailed) {
    return (
      <span
        title={title}
        className="inline-flex h-[18px] min-w-[1.35rem] max-w-[4.5rem] items-center justify-center truncate rounded border border-white/15 bg-zinc-800/90 px-0.5 text-[9px] font-semibold leading-none text-zinc-300"
      >
        {label}
      </span>
    );
  }

  return (
    <img
      src={imageUrl}
      alt=""
      title={title}
      className="h-[18px] w-[18px] shrink-0 object-contain"
      loading="lazy"
      onError={() => setImgFailed(true)}
    />
  );
});
