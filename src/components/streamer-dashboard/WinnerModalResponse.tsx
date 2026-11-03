import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { safeHref } from '../../utils/sanitize';
import type { Winner } from '../../api/winners.api';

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
      <p className={`px-1 py-1 text-shade ${isLg ? 'text-base' : 'text-sm'}`}>
        {t('winnerModalResponse.waiting')}
      </p>
    );
  }

  const lines = (winner.responseMessage || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className={isLg ? 'space-y-2.5' : 'space-y-2'}>
      {lines.map((line, lineIndex) => {
        const parsed = parseChatLogLine(line);
        if (parsed) {
          return (
            <div
              key={lineIndex}
              className={` leading-relaxed break-words ${isLg ? 'py-1 text-base' : 'py-0.5 text-sm'}`}
            >
              <span className={`mr-2 font-num text-peach/80 tabular-nums ${isLg ? 'text-xs' : 'text-[11px]'}`}>
                {parsed.time}
              </span>
              <span className="mr-1.5 font-semibold text-peach/95">{parsed.username}:</span>
              <span className="text-mist">{linkifyText(parsed.message)}</span>
            </div>
          );
        }
        return (
          <div key={lineIndex} className={`leading-relaxed break-words text-mist ${isLg ? 'py-1 text-base' : 'py-0.5 text-sm'}`}>
            {linkifyText(line)}
          </div>
        );
      })}
    </div>
  );
}
