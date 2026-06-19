import { useMemo, useState, useCallback, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useCountUp } from '../../hooks/useCountUp';
import { useDebounce } from '../../hooks/useDebounce';
import { useGiveawayDraw } from '../../hooks/useGiveawayDraw';
import { useGiveawayEntryClosed } from '../../hooks/useGiveawayEntryClosed';
import { usePublicGiveawaySocket } from '../../hooks/usePublicGiveawaySocket';
import { useGiveawayLiveStats } from '../../hooks/useGiveawayLiveStats';
import type { ActivePublicGiveaway } from '../../types/public-giveaway';
import { participantsWord } from '../../utils/participantsWord';
import { GiveawayCountdown } from './GiveawayCountdown';
import { GiveawayStatsBar } from './GiveawayStatsBar';
import { ParticipantRow } from './ParticipantRow';
import { SparkIcon, TrophyIcon } from './PublicGiveawayIcons';
import { WinnerRouletteModal } from './WinnerRouletteModal';
import { btnPrimary, btnPrimaryShine } from './publicGiveawayUi';

interface GiveawayColumnProps {
  giveaway: ActivePublicGiveaway;
  onStop: () => void;
  onEntryEnded: (id: string) => void;
  isStopping?: boolean;
}

export function GiveawayColumn({ giveaway, onStop, onEntryEnded, isStopping = false }: GiveawayColumnProps) {
  const { t, i18n } = useTranslation();
  const { participants, count, drawState: socketDrawState, setDrawState, ended: socketEnded } = usePublicGiveawaySocket(giveaway.id);
  const entryClosed = useGiveawayEntryClosed(giveaway, socketEnded, onEntryEnded);
  const stats = useGiveawayLiveStats(count, giveaway.createdAt, entryClosed, giveaway.endsAt);
  const onSocketDrawState = useCallback(
    (state: Parameters<typeof setDrawState>[0]) => setDrawState(state),
    [setDrawState],
  );
  const { countNodeRef, initialValue } = useCountUp(count);
  const { modalOpen, drawNonce, drawWinners, drawState, runDraw, reopenLastWinners, closeModal } = useGiveawayDraw(
    giveaway,
    socketDrawState,
    onSocketDrawState,
  );

  const [query, setQuery] = useState('');
  const search = useDebounce(query.trim().toLowerCase(), 180);
  const visible = useMemo(() => {
    const base = search ? participants.filter((p) => p.username.toLowerCase().includes(search)) : participants;
    return base.slice().reverse();
  }, [participants, search]);

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-md bg-[#16171f] shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)]">
      <GiveawayColumnHeader
        giveaway={giveaway}
        countNodeRef={countNodeRef}
        initialValue={initialValue}
        count={count}
        language={i18n.language}
        query={query}
        onQueryChange={setQuery}
        entryClosed={entryClosed}
      />

      <div className="shrink-0 space-y-2 px-5 pb-3">
        <GiveawayStatsBar
          elapsed={stats.elapsed}
          perSec={stats.perSec}
          perMin={stats.perMin}
          dimmed={entryClosed}
        />
        <GiveawayCountdown endsAt={giveaway.endsAt} entryClosed={entryClosed} />
      </div>

      {!modalOpen && drawState && drawState.winners.length > 0 && (
        <button
          type="button"
          onClick={reopenLastWinners}
          className="flex shrink-0 items-center gap-2 border-b border-amber-400/15 bg-amber-400/[0.07] px-5 py-2.5 text-left text-xs transition-colors hover:bg-amber-400/[0.12]"
        >
          <TrophyIcon className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="truncate font-bold text-amber-200">{drawState.winners.map((w) => w.username).join(', ')}</span>
        </button>
      )}

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3 custom-scrollbar">
        {participants.length === 0 ? (
          <p className="pt-10 text-center text-sm text-zinc-400">{t('publicGiveaway.waiting')}</p>
        ) : visible.length === 0 ? (
          <p className="pt-10 text-center text-sm text-zinc-500">{t('publicGiveaway.searchEmpty')}</p>
        ) : (
          visible.map((p) => <ParticipantRow key={p.twitchUserId || p.username} participant={p} />)
        )}
      </div>

      <div className="flex shrink-0 gap-2 border-t border-black/40 p-3">
        <button
          onClick={runDraw}
          disabled={count === 0}
          className={`${btnPrimary} flex-1 px-4 py-3 shadow-[0_10px_28px_-10px_rgba(145,70,255,0.7)] hover:shadow-[0_14px_34px_-10px_rgba(217,38,255,0.7)] disabled:opacity-40`}
        >
          <span className={btnPrimaryShine} />
          <SparkIcon className="h-4 w-4" />
          {t('publicGiveaway.drawButton')}
        </button>
        <button
          type="button"
          onClick={onStop}
          disabled={isStopping}
          className="shrink-0 rounded-md border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-black uppercase tracking-widest text-red-300 transition-all hover:bg-red-500/20 active:scale-[0.98] disabled:opacity-40"
        >
          {isStopping ? '…' : t('publicGiveaway.stopButton')}
        </button>
      </div>

      {modalOpen && (
        <WinnerRouletteModal
          key={drawNonce}
          winners={drawWinners?.winners ?? drawState?.winners ?? null}
          drawState={drawState ?? drawWinners}
          onReroll={runDraw}
          onClose={closeModal}
        />
      )}
    </div>
  );
}

function GiveawayColumnHeader({
  giveaway,
  countNodeRef,
  initialValue,
  count,
  language,
  query,
  onQueryChange,
  entryClosed,
}: {
  giveaway: ActivePublicGiveaway;
  countNodeRef: RefObject<HTMLSpanElement | null>;
  initialValue: number;
  count: number;
  language: string;
  query: string;
  onQueryChange: (value: string) => void;
  entryClosed: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="relative shrink-0 overflow-hidden border-b border-black/40 bg-gradient-to-b from-twitch-purple/[0.1] to-transparent px-5 pb-5 pt-4">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-twitch-purple/50 to-transparent" />
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="truncate rounded-md bg-twitch-purple/20 px-2.5 py-1 font-mono text-sm font-bold text-twitch-purple">
          {giveaway.anyMessage ? t('publicGiveaway.anyMessageLabel') : giveaway.keyword}
        </span>
        {entryClosed ? (
          <span className="flex shrink-0 items-center gap-1.5 rounded-md bg-amber-500/15 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-amber-300">
            {t('publicGiveaway.entryClosedLabel')}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 rounded-md bg-red-500/15 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-red-400">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-red-500" />
            </span>
            {t('publicGiveaway.liveLabel')}
          </span>
        )}
      </div>
      <div className="flex items-end gap-4">
        <div className="relative">
          <span className="pubg-glow pointer-events-none absolute -inset-3 -z-10 rounded-full bg-twitch-purple/40 blur-2xl" />
          <span ref={countNodeRef} className="block bg-gradient-to-b from-white to-twitch-purple/70 bg-clip-text font-black leading-none tracking-tighter text-transparent tabular-nums [font-size:clamp(3rem,7vw,4.5rem)]">
            {initialValue}
          </span>
        </div>
        <div className="mb-2 flex h-7 items-end gap-1" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="pubg-eq-bar h-full w-1 rounded-sm bg-gradient-to-t from-twitch-purple to-fuchsia-400"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
        <span className="mb-2.5 text-xs font-bold uppercase tracking-widest text-zinc-500">
          {participantsWord(count, t, language)}
        </span>

        <div className="relative mb-1 ml-auto w-32 sm:w-44">
          <svg
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.5-4.5M17 10a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t('publicGiveaway.searchPlaceholder')}
            className="w-full rounded-md bg-black/40 py-1.5 pl-8 pr-2 text-xs text-zinc-100 placeholder:text-zinc-500 outline-none transition-all focus:bg-black/60 focus:shadow-[0_0_0_2px_rgba(145,70,255,0.4)]"
          />
        </div>
      </div>
    </div>
  );
}
