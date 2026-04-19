import { safeHref } from '../../utils/sanitize';
import type { Winner } from '../../api/winners.api';
import LottieScrollingIcon from '../LottieScrollingIcon';

interface WinnerModalResponseProps {
  winner: Winner;
}

export default function WinnerModalResponse({ winner }: WinnerModalResponseProps) {
  const hasResponse = !!winner.responseMessage || !!winner.respondedAt;

  if (!hasResponse) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-4">
        <div
          className="shrink-0 opacity-90 [filter:invert(0.75)_sepia(0.45)_saturate(5)_hue-rotate(25deg)]"
          aria-hidden
        >
          <LottieScrollingIcon size={56} />
        </div>
      </div>
    );
  }

  const lines = (winner.responseMessage || '')
    .split(/\n/)
    .filter((line) => line.trim());

  return (
    <div className="space-y-2">
      {lines.map((line, lineIndex) => {
        const chatMatch = line.match(/^(\d{2}:\d{2}:\d{2})\s+(\S+):\s*(.*)$/);
        if (chatMatch) {
          const [, time, username, rest] = chatMatch;
          return (
            <div
              key={lineIndex}
              className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-lg bg-white/5 border border-emerald-900/40 px-3 py-2 text-sm"
            >
              <span className="shrink-0 font-mono text-[11px] text-amber-400/80 tabular-nums">{time}</span>
              <span className="shrink-0 font-semibold text-amber-300/95">{username}:</span>
              <span className="min-w-0 flex-1 text-zinc-300 break-words">
                {rest.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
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
                  )
                )}
              </span>
            </div>
          );
        }
        return (
          <div key={lineIndex} className="rounded-lg bg-white/5 border border-emerald-900/40 px-3 py-2 text-sm text-zinc-300">
            {line.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
              /^https?:\/\//.test(part) ? (
                <a
                  key={i}
                  href={safeHref(part)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline break-all"
                >
                  {part}
                </a>
              ) : (
                part
              )
            )}
          </div>
        );
      })}
    </div>
  );
}
