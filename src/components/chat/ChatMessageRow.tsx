import { memo } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { ChatBadges } from './ChatBadges';
import { ChatMessageBody } from './ChatMessageBody';
import type { ChatMessage, ChatStatus } from './types';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';

const HEX_COLOR_RE = /^#?[0-9A-Fa-f]{6}$/;

function colorStyle(hex?: string): { color: string } | undefined {
  const trimmed = hex?.trim();
  if (!trimmed || !HEX_COLOR_RE.test(trimmed)) return undefined;
  return { color: trimmed.startsWith('#') ? trimmed : `#${trimmed}` };
}

interface ChatMessageRowProps {
  message: ChatMessage;
  status: ChatStatus;
  top: number;
  measureRef: (el: Element | null) => void;
  index: number;
}

export const ChatMessageRow = memo(function ChatMessageRow({
  message,
  status,
  top,
  measureRef,
  index,
}: ChatMessageRowProps) {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const time = new Date(message.timestamp);
  const statusColor = status === 'participating' ? 'text-emerald-400' : 'text-zinc-500';
  const nameStyle = colorStyle(message.userColor);
  const statusLabel =
    status === 'participating' ? t('chat.statusParticipating') : t('chat.statusNotParticipating');

  return (
    <div
      data-index={index}
      ref={measureRef}
      style={{ position: 'absolute', top, left: 0, right: 0 }}
      className="group flex items-start gap-1.5 rounded-lg px-2 py-1 text-xs leading-snug transition-colors hover:bg-white/[0.07]"
    >
      <span className="shrink-0 pt-0.5 text-[10px] tabular-nums text-zinc-500">
        {format(time, 'HH:mm:ss', { locale: dfLocale })}
      </span>
      <span className="min-w-0 flex-1">
        <span className="inline-flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
          {message.badges && message.badges.length > 0 ? <ChatBadges badges={message.badges} /> : null}
          <span className="font-semibold text-white" style={nameStyle}>
            {message.username}
          </span>
          <span className="text-zinc-500">:</span>
          <ChatMessageBody message={message.message} parts={message.messageParts} />
          <span className={`shrink-0 text-[10px] ${statusColor}`}>({statusLabel})</span>
        </span>
      </span>
    </div>
  );
});
