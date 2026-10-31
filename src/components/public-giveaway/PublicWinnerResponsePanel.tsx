import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { PublicGiveawayDrawState } from '../../api/public-giveaway.api';
import { safeHref } from '../../utils/sanitize';
import WinnerModalTimer from '../WinnerModalTimer';
import LottieChatIcon from '../LottieChatIcon';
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
        className="break-all text-peach hover:underline"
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

  const lines = (drawState.responseMessage || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col bg-veil/40">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-mist/[0.08] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <LottieChatIcon size={28} className="shrink-0 opacity-90" />
          <h3 className="truncate text-sm font-semibold text-mist">{t('publicGiveaway.responseHeading')}</h3>
        </div>
        <WinnerModalTimer
          wonAt={wonAtIso}
          responseMessage={drawState.responseMessage}
          respondedAt={respondedAtIso}
          active={active && !hasResponse}
          tone="soft"
        />
      </div>

      <div className="vl-scroll min-h-0 flex-1 overflow-y-auto p-3">
        {!hasResponse ? (
          <div className="flex h-full min-h-[16rem] flex-col items-center justify-center gap-4 px-4 text-center">
            <div className="shrink-0 opacity-90 [filter:invert(0.82)_sepia(0.3)_saturate(3)_hue-rotate(320deg)]" aria-hidden>
              <LottieScrollingIcon size={84} />
            </div>
            <p className="max-w-[18rem] text-sm leading-relaxed text-shade">{t('publicGiveaway.responseWaiting')}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {lines.map((line, lineIndex) => {
              const parsed = parseChatLogLine(line);
              if (parsed) {
                return (
                  <div
                    key={lineIndex}
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm leading-snug hover:bg-mist/[0.07]"
                  >
                    <span className="shrink-0 pt-0.5 font-num text-[11px] tabular-nums text-shade">{parsed.time}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold text-lilac">{parsed.username}</span>
                      <span className="text-shade">: </span>
                      <span className="break-words text-haze">{linkifyText(parsed.message)}</span>
                    </span>
                  </div>
                );
              }
              return (
                <div key={lineIndex} className="rounded-lg px-2 py-1.5 text-sm leading-snug text-haze hover:bg-mist/[0.07]">
                  {linkifyText(line)}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
