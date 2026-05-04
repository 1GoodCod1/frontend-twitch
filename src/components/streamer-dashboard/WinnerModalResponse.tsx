import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { safeHref } from '../../utils/sanitize';
import type { Winner } from '../../api/winners.api';
import LottieScrollingIcon from '../LottieScrollingIcon';

interface WinnerModalResponseProps {
  winner: Winner;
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
        className="text-amber-400 hover:text-amber-300 hover:underline break-all"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export default function WinnerModalResponse({ winner }: WinnerModalResponseProps) {
  const { t } = useTranslation();
  const hasResponse = !!winner.responseMessage || !!winner.respondedAt;

  if (!hasResponse) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-amber-500/15 bg-amber-500/[0.04] py-8">
        <div
          className="shrink-0 opacity-90 [filter:invert(0.75)_sepia(0.45)_saturate(5)_hue-rotate(25deg)]"
          aria-hidden
        >
          <LottieScrollingIcon size={56} />
        </div>
        <p className="text-xs text-zinc-500">{t('winnerModalResponse.waiting')}</p>
      </div>
    );
  }

  const lines = (winner.responseMessage || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2">
      {lines.map((line, lineIndex) => {
        const parsed = parseChatLogLine(line);
        if (parsed) {
          return (
            <div
              key={lineIndex}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg border border-white/[0.08] bg-black/30 px-3 py-2 text-sm backdrop-blur-sm"
            >
              <span className="shrink-0 font-mono text-[11px] text-amber-400/80 tabular-nums">{parsed.time}</span>
              <span className="shrink-0 font-semibold text-amber-300/95">{parsed.username}:</span>
              <span className="min-w-0 flex-1 break-words text-zinc-300">{linkifyText(parsed.message)}</span>
            </div>
          );
        }
        return (
          <div
            key={lineIndex}
            className="rounded-lg border border-white/[0.08] bg-black/30 px-3 py-2 text-sm text-zinc-300 backdrop-blur-sm"
          >
            {linkifyText(line)}
          </div>
        );
      })}
    </div>
  );
}
