import { useMemo, useState, useCallback, useEffect, useRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useCountUp } from '../../hooks/useCountUp';
import { useDebounce } from '../../hooks/useDebounce';
import { useGiveawayDraw } from '../../hooks/useGiveawayDraw';
import { useGiveawayEntryClosed } from '../../hooks/useGiveawayEntryClosed';
import { usePublicGiveawaySocket } from '../../hooks/usePublicGiveawaySocket';
import { useGiveawayLiveStats } from '../../hooks/useGiveawayLiveStats';
import type { ActivePublicGiveaway } from '../../types/public-giveaway';
import { participantsWord } from '../../utils/participantsWord';
import { loadDrawStyle, persistDrawStyle, type PublicDrawStyle } from '../../utils/publicGiveawayStorage';
import { GiveawayCountdown } from './GiveawayCountdown';
import { GiveawayStatsBar } from './GiveawayStatsBar';
import { ParticipantRow } from './ParticipantRow';
import { SparkIcon, TrophyIcon } from './PublicGiveawayIcons';
import { PixelGridDrawModal } from './PixelGridDrawModal';
import { WinnerRouletteModal } from './WinnerRouletteModal';
import { btnDanger, btnPrimary, panel } from './publicGiveawayUi';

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
  const {
    modalOpen,
    drawNonce,
    drawWinners,
    drawState,
    awaitingWinner,
    livePick,
    beginGrid,
    runDraw,
    reopenLastWinners,
    closeModal,
  } = useGiveawayDraw(giveaway, socketDrawState, onSocketDrawState);
  const [drawStyle, setDrawStyle] = useState<PublicDrawStyle>(loadDrawStyle);
  const poolAtDraw = useRef(count);
  if (!modalOpen) poolAtDraw.current = Math.max(1, count);

  useEffect(() => {
    const onStyle = (event: Event) => {
      const next = (event as CustomEvent<PublicDrawStyle>).detail;
      if (next === 'grid' || next === 'countdown') setDrawStyle(next);
    };
    window.addEventListener('pubg-draw-style', onStyle);
    return () => window.removeEventListener('pubg-draw-style', onStyle);
  }, []);

  const gridDrawState = livePick
    ? awaitingWinner || !drawWinners
      ? null
      : drawState && drawState.wonAt >= drawWinners.wonAt
        ? drawState
        : drawWinners
    : awaitingWinner
      ? null
      : (drawState ?? drawWinners);

  const [query, setQuery] = useState('');
  const search = useDebounce(query.trim().toLowerCase(), 180);
  const visible = useMemo(() => {
    const base = search ? participants.filter((p) => p.username.toLowerCase().includes(search)) : participants;
    return base.slice().reverse();
  }, [participants, search]);

  return (
    <div className={`${panel} @container flex min-h-0 flex-col overflow-hidden`}>
      <GiveawayColumnHeader
        giveaway={giveaway}
        countNodeRef={countNodeRef}
        initialValue={initialValue}
        count={count}
        language={i18n.language}
        query={query}
        onQueryChange={setQuery}
        entryClosed={entryClosed}
        elapsed={stats.elapsed}
        perSec={stats.perSec}
        perMin={stats.perMin}
      />

      {!modalOpen && drawState && drawState.winners.length > 0 && (
        <button
          type="button"
          onClick={reopenLastWinners}
          className="mx-4 mb-3 flex shrink-0 items-center gap-2.5 rounded-xl bg-peach/[0.1] px-3.5 py-2.5 text-left transition-colors hover:bg-peach/[0.18]"
        >
          <TrophyIcon className="h-3.5 w-3.5 shrink-0 text-peach" />
          <span className="truncate text-[13px] font-medium text-peach">
            {drawState.winners.map((w) => w.username).join(', ')}
          </span>
        </button>
      )}

      {/* @container: колонок в списке столько, сколько влезает в саму колонку,
          а не в окно — при двойном розыгрыше сетка не ломается. */}
      <div className="vl-scroll @container min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        {participants.length === 0 ? (
          <p className="pt-10 text-center text-sm text-shade">{t('publicGiveaway.waiting')}</p>
        ) : visible.length === 0 ? (
          <p className="pt-10 text-center text-sm text-shade">{t('publicGiveaway.searchEmpty')}</p>
        ) : (
          <div className="grid gap-x-4 gap-y-1 @xl:grid-cols-2 @4xl:grid-cols-3">
            {visible.map((p) => (
              <ParticipantRow key={p.twitchUserId || p.username} participant={p} />
            ))}
          </div>
        )}
      </div>

      <div className="sticky bottom-0 z-20 shrink-0 border-t border-mist/[0.06] bg-plum/95 p-3 backdrop-blur-md @xl:static @xl:bg-transparent @xl:p-4 @xl:backdrop-blur-none">
        <div className="flex flex-col gap-2 @xl:flex-row @xl:items-center">
          <div
            className="grid grid-cols-2 gap-1 rounded-2xl border border-mist/10 bg-black/35 p-1 @xl:w-auto @xl:min-w-[15.5rem] @xl:shrink-0"
            role="radiogroup"
            aria-label={t('publicGiveaway.drawStyleLabel')}
          >
            {(['countdown', 'grid'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={drawStyle === id}
                onClick={() => {
                  setDrawStyle(id);
                  persistDrawStyle(id);
                }}
                className={`min-w-0 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
                  drawStyle === id ? 'bg-peach text-dusk' : 'text-haze hover:bg-mist/[0.04] hover:text-mist'
                }`}
              >
                {t(id === 'grid' ? 'publicGiveaway.drawStyleGrid' : 'publicGiveaway.drawStyleCountdown')}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (drawStyle === 'grid') beginGrid();
              else void runDraw();
            }}
            disabled={count === 0}
            className={`${btnPrimary} h-12 w-full px-4 @xl:h-11 @xl:min-w-0 @xl:flex-1`}
          >
            <SparkIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('publicGiveaway.drawButton')}</span>
          </button>
          <button
            type="button"
            onClick={onStop}
            disabled={isStopping}
            className={`${btnDanger} h-12 w-full px-5 @xl:h-11 @xl:w-auto @xl:shrink-0`}
          >
            {isStopping ? '…' : t('publicGiveaway.stopButton')}
          </button>
        </div>
      </div>

      {modalOpen &&
        (drawStyle === 'grid' ? (
          <PixelGridDrawModal
            key={drawNonce}
            winners={gridDrawState?.winners ?? null}
            drawState={gridDrawState}
            participantCount={poolAtDraw.current}
            busy={awaitingWinner}
            onPick={() => void runDraw({ remount: false, keepOpen: true })}
            onClose={closeModal}
          />
        ) : (
          <WinnerRouletteModal
            key={drawNonce}
            winners={awaitingWinner ? null : (drawWinners?.winners ?? drawState?.winners ?? null)}
            drawState={awaitingWinner ? null : (drawState ?? drawWinners)}
            onReroll={() => void runDraw()}
            onClose={closeModal}
          />
        ))}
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
  elapsed,
  perSec,
  perMin,
}: {
  giveaway: ActivePublicGiveaway;
  countNodeRef: RefObject<HTMLSpanElement | null>;
  initialValue: number;
  count: number;
  language: string;
  query: string;
  onQueryChange: (value: string) => void;
  entryClosed: boolean;
  elapsed: string;
  perSec: string;
  perMin: number;
}) {
  const { t } = useTranslation();

  return (
    <div className="shrink-0 px-4 pb-3 pt-4">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate rounded-full bg-peach/12 px-3 py-1 font-num text-[12px] text-peach">
          {giveaway.anyMessage ? t('publicGiveaway.anyMessageLabel') : giveaway.keyword}
        </span>
        {entryClosed ? (
          <span className="shrink-0 rounded-full bg-peach/12 px-3 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-peach">
            {t('publicGiveaway.entryClosedLabel')}
          </span>
        ) : (
          <span className="flex shrink-0 items-center gap-2 rounded-full bg-rose/12 px-3 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-rose">
            <span className="vl-pulse h-1.5 w-1.5 rounded-full bg-rose" aria-hidden />
            {t('publicGiveaway.liveLabel')}
          </span>
        )}
      </div>

      <div className="mt-4 flex items-end gap-3">
        <span
          ref={countNodeRef}
          className="vl-display block font-semibold leading-[0.85] text-mist tabular-nums [font-size:clamp(2.6rem,5vw,3.6rem)]"
        >
          {initialValue}
        </span>
        {!entryClosed && (
          <div className="mb-1.5 flex h-5 items-end gap-[3px]" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="pubg-eq-bar h-full w-[3px] rounded-full bg-mint/70"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        )}
        <span className="mb-1.5 text-[13px] text-shade">{participantsWord(count, t, language)}</span>
      </div>

      <div className="mt-4 flex flex-col gap-3 @xl:flex-row @xl:items-center">
        <div className="min-w-0 flex-1">
          <GiveawayStatsBar elapsed={elapsed} perSec={perSec} perMin={perMin} dimmed={entryClosed} />
        </div>
        <div className="relative min-w-0 @xl:w-56 @xl:shrink-0">
          <svg
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-shade"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.5-4.5M17 10a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={t('publicGiveaway.searchPlaceholder')}
            aria-label={t('publicGiveaway.searchPlaceholder')}
            className="h-11 w-full rounded-xl border border-mist/10 bg-black/30 py-2 pl-10 pr-3 text-sm text-mist outline-none transition-colors placeholder:text-shade focus:border-peach/45"
          />
        </div>
      </div>

      {(giveaway.endsAt || entryClosed) && (
        <div className="mt-3">
          <GiveawayCountdown endsAt={giveaway.endsAt} entryClosed={entryClosed} />
        </div>
      )}
    </div>
  );
}
