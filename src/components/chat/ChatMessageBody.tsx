import { memo, type ReactNode } from 'react';
import { ChatEmote } from './ChatEmote';
import type { ChatMessagePart } from './types';
import { parseTelegramCommand } from '../../utils/telegramMask';
import { HiddenTelegramBadge } from '../common/HiddenTelegramBadge';
import { useAuthStore } from '../../store/authStore';

interface ChatMessageBodyProps {
  message: string;
  parts?: ChatMessagePart[];
  /** Сторонние эмоуты 7TV / BTTV / FFZ: код → url */
  emotes?: Map<string, string>;
}

/** Текст со сторонними эмоутами: слово целиком совпало с кодом — рисуем картинку. */
function renderText(text: string, emotes: Map<string, string> | undefined, keyBase: string): ReactNode {
  if (!emotes || emotes.size === 0) return text;
  const tokens = text.split(/(\s+)/);
  const out: ReactNode[] = [];
  let buf = '';
  tokens.forEach((tok, i) => {
    const url = tok && !/^\s+$/.test(tok) ? emotes.get(tok) : undefined;
    if (url) {
      if (buf) out.push(buf);
      buf = '';
      out.push(
        <img
          key={`${keyBase}-${i}`}
          src={url}
          alt={tok}
          title={tok}
          loading="lazy"
          className="mx-px inline-block h-7 max-h-7 w-auto max-w-[140px] align-middle object-contain"
        />,
      );
    } else {
      buf += tok;
    }
  });
  if (buf) out.push(buf);
  return out;
}

export const ChatMessageBody = memo(function ChatMessageBody({ message, parts, emotes }: ChatMessageBodyProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const tgCommand = parseTelegramCommand(message);
  if (tgCommand) {
    return <HiddenTelegramBadge parsed={tgCommand} canReveal={isAuthenticated} compact />;
  }

  if (!parts?.length) {
    return <span className="break-words whitespace-pre-wrap text-[#efeff1]">{renderText(message, emotes, 'm')}</span>;
  }
  return (
    <span className="break-words whitespace-pre-wrap text-[#efeff1]">
      {parts.map((p, i) => {
        if (p.type === 'text') return <span key={i}>{renderText(p.text, emotes, String(i))}</span>;
        if (p.type === 'emote') return <ChatEmote key={i} emoteId={p.id} name={p.name} />;
        return (
          <span key={i} className="inline font-bold text-[#c79dff]" title={`${p.amount} bits`}>
            <span className="capitalize">{p.name}</span>
            {p.amount}
          </span>
        );
      })}
    </span>
  );
});
