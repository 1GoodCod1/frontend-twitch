import { memo } from 'react';
import { ChatEmote } from './ChatEmote';
import type { ChatMessagePart } from './types';

interface ChatMessageBodyProps {
  message: string;
  parts?: ChatMessagePart[];
}

export const ChatMessageBody = memo(function ChatMessageBody({ message, parts }: ChatMessageBodyProps) {
  if (!parts?.length) {
    return <span className="break-words text-zinc-300 whitespace-pre-wrap">{message}</span>;
  }
  return (
    <span className="inline align-middle">
      {parts.map((p, i) => {
        if (p.type === 'text') {
          return (
            <span key={i} className="break-words text-zinc-300 whitespace-pre-wrap">
              {p.text}
            </span>
          );
        }
        if (p.type === 'emote') {
          return <ChatEmote key={i} emoteId={p.id} name={p.name} />;
        }
        return (
          <span key={i} className="inline font-semibold text-amber-300/95" title={`${p.amount} bits`}>
            <span className="capitalize">{p.name}</span>
            {p.amount}
          </span>
        );
      })}
    </span>
  );
});
