import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { PublicGiveawayDrawState } from '../../api/public-giveaway.api';
import { safeHref } from '../../utils/sanitize';
import WinnerModalTimer from '../WinnerModalTimer';
import LottieScrollingIcon from '../LottieScrollingIcon';

interface PublicWinnerResponsePanelProps {
  drawState: PublicGiveawayDrawState;
  active: boolean;
}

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
        className="break-all text-amber-400 hover:text-amber-300 hover:underline"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export function PublicWinnerResponsePanel({ drawState, active }: PublicWinnerResponsePanelProps) {
  const { t } = useTranslation();
  const hasResponse = !!drawState.responseMessage || !!drawState.respondedAt;
  const wonAtIso = new Date(drawState.wonAt).toISOString();
  const respondedAtIso = drawState.respondedAt ? new Date(drawState.respondedAt).toISOString() : null;

  return (
    <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[10px] font-black uppercase tracking-[0.18em] text-amber-400/90">
          {t('publicGiveaway.responseHeading')}
        </h3>
        <WinnerModalTimer
          wonAt={wonAtIso}
          responseMessage={drawState.responseMessage}
          respondedAt={respondedAtIso}
          active={active && !hasResponse}
        />
      </div>

      {!hasResponse ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-amber-500/15 bg-amber-500/[0.04] py-6">
          <div
            className="shrink-0 opacity-90 [filter:invert(0.75)_sepia(0.45)_saturate(5)_hue-rotate(25deg)]"
            aria-hidden
          >
            <LottieScrollingIcon size={48} />
          </div>
          <p className="max-w-[14rem] text-center text-xs text-zinc-500">{t('publicGiveaway.responseWaiting')}</p>
        </div>
      ) : (
        <div className="max-h-40 space-y-2 overflow-y-auto custom-scrollbar">
          {(drawState.responseMessage || '')
            .replace(/\r\n/g, '\n')
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line, lineIndex) => {
              const parsed = parseChatLogLine(line);
              if (parsed) {
                return (
                  <div
                    key={lineIndex}
                    className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 rounded-md border border-white/[0.08] bg-black/30 px-3 py-2 text-sm"
                  >
                    <span className="shrink-0 font-mono text-[11px] tabular-nums text-amber-400/80">{parsed.time}</span>
                    <span className="shrink-0 font-semibold text-amber-300/95">{parsed.username}:</span>
                    <span className="min-w-0 flex-1 break-words text-zinc-300">{linkifyText(parsed.message)}</span>
                  </div>
                );
              }
              return (
                <div
                  key={lineIndex}
                  className="rounded-md border border-white/[0.08] bg-black/30 px-3 py-2 text-sm text-zinc-300"
                >
                  {linkifyText(line)}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
