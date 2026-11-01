import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import type { PublicGiveawayDrawState } from '../../api/public-giveaway.api';
import { safeHref } from '../../utils/sanitize';
import WinnerModalTimer from '../WinnerModalTimer';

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
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-mist/[0.08] px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="grid h-7 w-7 place-items-center rounded-lg bg-peach/15 text-peach">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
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

      <div className="vl-scroll min-h-0 flex-1 overflow-y-auto p-4">
        {!hasResponse ? (
          <div className="flex h-full min-h-[16rem] flex-col items-center justify-center gap-3.5 px-4 text-center">
            <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-peach/30 bg-peach/10 text-peach shadow-[0_0_24px_-6px_rgba(59,130,246,0.35)]">
              <span className="absolute inset-0 rounded-2xl bg-peach/20 animate-ping opacity-30" />
              <svg className="h-8 w-8 text-peach" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <p className="text-sm font-medium text-mist">Ожидание сообщения в чате...</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {lines.map((line, lineIndex) => {
              const parsed = parseChatLogLine(line);
              if (parsed) {
                return (
                  <div
                    key={lineIndex}
                    className="flex items-start gap-2.5 rounded-xl border border-mist/[0.06] bg-veil/50 px-3.5 py-2.5 text-sm leading-snug transition-colors hover:bg-mist/[0.07]"
                  >
                    <span className="shrink-0 pt-0.5 font-num text-[11px] tabular-nums text-shade">{parsed.time}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-semibold text-peach">{parsed.username}</span>
                      <span className="text-shade">: </span>
                      <span className="break-words text-mist">{linkifyText(parsed.message)}</span>
                    </span>
                  </div>
                );
              }
              return (
                <div
                  key={lineIndex}
                  className="rounded-xl border border-mist/[0.06] bg-veil/50 px-3.5 py-2.5 text-sm leading-snug text-mist"
                >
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
