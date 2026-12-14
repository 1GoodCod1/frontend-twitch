import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { safeHref } from '../../utils/sanitize';
import type { Winner } from '../../api/winners.api';
import { parseTelegramCommand } from '../../utils/telegramMask';
import { HiddenTelegramBadge } from '../common/HiddenTelegramBadge';

interface WinnerModalResponseProps {
  winner: Winner;
  size?: 'md' | 'lg';
}

/** Формат бэкенда: `HH:mm:ss displayName: текст` (display name может содержать пробелы). */
function parseChatLogLine(line: string): { time: string; username: string; message: string } | null {
  const m = line.match(/^(\d{2}:\d{2}:\d{2})\s+(.+)$/);
  if (!m) return null;
  const afterTime = m[2];
  const colonIdx = afterTime.indexOf(': ');
  if (colonIdx === -1) return null;
  return {
    time: m[1],
    username: afterTime.slice(0, colonIdx),
    message: afterTime.slice(colonIdx + 2),
  };
}

function linkifyText(text: string): ReactNode {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={i}
        href={safeHref(part)}
        target="_blank"
        rel="noopener noreferrer"
        className="text-peach hover:text-peach hover:underline break-all"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export default function WinnerModalResponse({ winner, size = 'md' }: WinnerModalResponseProps) {
  const { t } = useTranslation();
  const hasResponse = !!winner.responseMessage || !!winner.respondedAt;
  const isLg = size === 'lg';

  if (!hasResponse) {
    return (
      <div className={`flex items-center gap-3 px-1 py-1 text-shade ${isLg ? 'text-base' : 'text-sm'}`}>
        <span
          className={`shrink-0 animate-spin rounded-full border-2 border-white/10 border-t-peach ${isLg ? 'h-5 w-5' : 'h-4 w-4'}`}
          aria-hidden
        />
        <span>{t('winnerModalResponse.waiting')}</span>
      </div>
    );
  }

  const lines = (winner.responseMessage || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const text = isLg ? 'text-base' : 'text-sm';

  return (
    <div className={isLg ? 'space-y-3' : 'space-y-2.5'}>
      {lines.map((line, lineIndex) => {
        const parsed = parseChatLogLine(line);
        if (parsed) {
          const tg = parseTelegramCommand(parsed.message);
          return (
            <div key={lineIndex} className={`flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5 leading-relaxed break-words ${text}`}>
              <span className={`shrink-0 font-num tabular-nums text-shade ${isLg ? 'text-xs' : 'text-[11px]'}`}>{parsed.time}</span>
              <span className="shrink-0 font-bold text-peach">{parsed.username}</span>
              {tg ? (
                <span className="flex min-w-0 flex-1 basis-[21rem]">
                  <HiddenTelegramBadge parsed={tg} canReveal bare />
                </span>
              ) : (
                <span className="min-w-0 flex-1 basis-full text-mist sm:basis-auto">{linkifyText(parsed.message)}</span>
              )}
            </div>
          );
        }
        const tgLine = parseTelegramCommand(line);
        return (
          <div key={lineIndex} className={`leading-relaxed break-words text-mist ${text}`}>
            {tgLine ? <HiddenTelegramBadge parsed={tgLine} canReveal bare /> : linkifyText(line)}
          </div>
        );
      })}
    </div>
  );
}
