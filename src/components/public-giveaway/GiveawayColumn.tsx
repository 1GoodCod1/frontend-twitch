import { useMemo, useState, useCallback, useEffect, useRef, type RefObject } from 'react';
import { Link } from 'react-router-dom';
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
import { TicketDrawModal, ticketRollsFromDraw } from '../ticket/TicketDrawModal';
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
  const [ticketOpen, setTicketOpen] = useState(false);
  const poolAtDraw = useRef(count);
  if (!modalOpen) poolAtDraw.current = Math.max(1, count);

  useEffect(() => {
    const onStyle = (event: Event) => {
      const next = (event as CustomEvent<PublicDrawStyle>).detail;
      if (next === 'grid' || next === 'countdown' || next === 'ticket') setDrawStyle(next);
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

  const [showCapInfo, setShowCapInfo] = useState(false);

  /** Реролл тем же способом; окно способа открывается, запускает стример сам */
  const rerollSameWay = () => {
    closeModal();
    if (drawStyle === 'grid') {
      poolAtDraw.current = Math.max(1, count);
      beginGrid();
    } else if (drawStyle === 'ticket') setTicketOpen(true);
  };
  const [query, setQuery] = useState('');
  const search = useDebounce(query.trim().toLowerCase(), 180);
  const visible = useMemo(() => {
    const base = search ? participants.filter((p) => p.username.toLowerCase().includes(search)) : participants;
    return base.slice().reverse();
  }, [participants, search]);

  return (
    <div className={`${panel} vl-topline relative @container flex min-h-0 flex-col overflow-hidden`}>
      <GiveawayColumnHeader
        giveaway={giveaway}
        countNodeRef={countNodeRef}
        initialValue={initialValue}
        count={count}
        language={i18n.language}
        entryClosed={entryClosed}
        elapsed={stats.elapsed}
        perSec={stats.perSec}
        perMin={stats.perMin}
      />

      {/* Баннер победителя */}
      {!modalOpen && drawState && drawState.winners.length > 0 && (
        <div className="px-4 pt-3 sm:px-5">
          <button
            type="button"
            onClick={reopenLastWinners}
            className="group flex w-full items-center justify-between gap-3 rounded-xl border border-peach/35 bg-kick-soft px-4 py-3 text-left transition-colors hover:border-kick hover:bg-peach/20"
          >
            <div className="flex min-w-0 items-center gap-3">
              <TrophyIcon className="h-5 w-5 shrink-0 text-peach" />
              <div className="min-w-0">
                <span className="block font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-peach">
                  {drawState.winners.length > 1 ? t('publicGiveaway.winnersTitle') : t('publicGiveaway.winnerTitle')}
                </span>
                <span className="block truncate text-base font-bold text-mist transition-colors group-hover:text-white">
                  {drawState.winners.map((w) => w.username).join(', ')}
                </span>
              </div>
            </div>

            <span className="shrink-0 rounded-md bg-peach px-3 py-1 font-num text-xs font-semibold text-dusk transition-colors group-hover:bg-kick-hover">
              Карточка победителя ↗
            </span>
          </button>
          <Link
            to={`/fairness/${encodeURIComponent(giveaway.id)}`}
            className="mt-2 inline-block font-num text-xs font-semibold text-peach underline underline-offset-4"
          >
            {t('publicGiveaway.fairness')}
          </Link>
        </div>
      )}

      {/* Потоковая панель поиска и счётчик фильтрации */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line/60 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-shade">
            Список участников
          </span>
          <span className="rounded-full border border-line/70 px-2 py-0.5 font-num text-[10px] font-semibold tabular-nums text-haze">
            {visible.length}
          </span>
          <div
            className="relative inline-flex items-center"
            onMouseEnter={() => setShowCapInfo(true)}
            onMouseLeave={() => setShowCapInfo(false)}
          >
            <button
              type="button"
              onClick={() => setShowCapInfo((v) => !v)}
              className="flex h-4 w-4 items-center justify-center rounded-full border border-line/90 bg-veil/90 font-num text-[10px] font-bold text-haze transition-all hover:border-peach/60 hover:bg-peach/10 hover:text-peach focus:outline-none focus:ring-1 focus:ring-peach/50"
              aria-label={t('publicGiveaway.displayCapTooltipTitle')}
              title={t('publicGiveaway.displayCapTooltipTitle')}
            >
              !
            </button>
            {showCapInfo && (
              <div
                role="tooltip"
                className="absolute left-0 top-full z-30 mt-1.5 w-64 rounded-xl border border-line/90 bg-plum/95 p-3 text-left shadow-2xl backdrop-blur-md sm:w-72"
              >
                <div className="flex items-center gap-1.5 font-num text-xs font-bold text-mist">
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-peach/20 text-[9px] font-bold text-peach">
                    !
                  </span>
                  <span>{t('publicGiveaway.displayCapTooltipTitle')}</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-shade">
                  {t('publicGiveaway.displayCapTooltipDesc')}
                </p>
                <p className="mt-1.5 border-t border-line/40 pt-1.5 text-[11px] leading-relaxed text-mint">
                  ✓ {t('publicGiveaway.displayCapTooltipAllIn')}
                </p>
              </div>
            )}
          </div>
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[11px] text-peach hover:underline"
            >
              Сбросить поиск
            </button>
          )}
        </div>

        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs sm:flex-initial">
          <svg
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-shade"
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
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('publicGiveaway.searchPlaceholder')}
            aria-label={t('publicGiveaway.searchPlaceholder')}
            className="h-8 w-full rounded-lg border border-line/80 bg-veil/60 pl-8 pr-3 text-xs text-mist outline-none transition-colors placeholder:text-shade focus:border-kick/60"
          />
        </div>
      </div>

      {/* Сетка участников без кругляшей */}
      <div className="vl-scroll @container min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
        {participants.length === 0 ? (
          <p className="pt-10 text-center text-sm text-shade">{t('publicGiveaway.waiting')}</p>
        ) : visible.length === 0 ? (
          <p className="pt-10 text-center text-sm text-shade">{t('publicGiveaway.searchEmpty')}</p>
        ) : (
          <div className="grid gap-2 @sm:grid-cols-2 @lg:grid-cols-3 @2xl:grid-cols-4 @4xl:grid-cols-5">
            {visible.map((p) => (
              <ParticipantRow key={p.twitchUserId || p.username} participant={p} />
            ))}
          </div>
        )}
      </div>

      {/* Панель управления розыгрышем внизу */}
      <div className="sticky bottom-0 z-20 shrink-0 border-t border-mist/[0.08] bg-plum/95 p-3.5 backdrop-blur-md sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div
            className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-veil p-1 sm:w-auto sm:min-w-[14rem] sm:shrink-0"
            role="radiogroup"
            aria-label={t('publicGiveaway.drawStyleLabel')}
          >
            {(['countdown', 'grid', 'ticket'] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={drawStyle === id}
                onClick={() => {
                  setDrawStyle(id);
                  persistDrawStyle(id);
                }}
                className={`min-w-0 rounded-md px-3 py-2 text-[13px] font-semibold transition-colors ${
                  id === 'ticket' ? 'col-span-2' : ''
                } ${drawStyle === id ? 'bg-peach text-dusk shadow-sm' : 'text-haze hover:text-mist'}`}
              >
                {id === 'grid'
                  ? t('publicGiveaway.drawStyleGrid')
                  : id === 'ticket'
                    ? t('hud.pickTicket')
                    : t('publicGiveaway.drawStyleCountdown')}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (drawStyle === 'grid') beginGrid();
              else if (drawStyle === 'ticket') setTicketOpen(true);
              else void runDraw();
            }}
            disabled={count === 0}
            className={`${btnPrimary} h-11 w-full px-5 sm:flex-1`}
          >
            <SparkIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('publicGiveaway.drawButton')}</span>
          </button>
          <button
            type="button"
            onClick={onStop}
            disabled={isStopping}
            className={`${btnDanger} h-11 w-full px-5 sm:w-auto sm:shrink-0`}
          >
            {isStopping ? '…' : t('publicGiveaway.stopButton')}
          </button>
        </div>
      </div>

      {ticketOpen && (
        <TicketDrawModal
          title={giveaway.anyMessage ? undefined : `#${giveaway.keyword}`}
          rolls={!awaitingWinner ? ticketRollsFromDraw(drawWinners, count) : null}
          totalHint={count}
          doneLabel={t('publicGiveaway.plinkoResults')}
          onDrop={() => runDraw()}
          onDone={() => {
            setTicketOpen(false);
            closeModal();
          }}
          onClose={() => {
            setTicketOpen(false);
            closeModal();
          }}
        />
      )}

      {modalOpen &&
        !ticketOpen &&
        (drawStyle === 'grid' ? (
          <PixelGridDrawModal
            key={drawNonce}
            giveawayId={giveaway.id}
            winners={gridDrawState?.winners ?? null}
            drawState={gridDrawState}
            participantCount={poolAtDraw.current}
            busy={awaitingWinner}
            onPick={() => void runDraw({ remount: false, keepOpen: true })}
            onReroll={rerollSameWay}
            onClose={closeModal}
          />
        ) : (
          <WinnerRouletteModal
            key={drawNonce}
            giveawayId={giveaway.id}
            winners={awaitingWinner ? null : (drawWinners?.winners ?? drawState?.winners ?? null)}
            drawState={awaitingWinner ? null : (drawState ?? drawWinners)}
            onReroll={rerollSameWay}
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
  entryClosed: boolean;
  elapsed: string;
  perSec: string;
  perMin: number;
}) {
  const { t } = useTranslation();

  return (
    <div className="vl-stage shrink-0 border-b border-line/70 px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Счётчик участников + бейджи условия */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-baseline gap-3">
            <span
              ref={countNodeRef}
              className="vl-display font-num text-4xl font-semibold leading-none tabular-nums text-mist drop-shadow-[0_8px_24px_rgba(59,130,246,0.3)] sm:text-5xl"
            >
              {initialValue}
            </span>
            <div className="flex items-center gap-2">
              {!entryClosed && (
                <div className="flex h-3.5 items-end gap-[2.5px]" aria-hidden>
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className="pubg-eq-bar h-full w-[3px] rounded-full bg-mint"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    />
                  ))}
                </div>
              )}
              <span className="font-num text-xs font-semibold uppercase tracking-[0.16em] text-shade">
                {participantsWord(count, t, language)}
              </span>
            </div>
          </div>

          <span className="hidden h-6 w-px bg-line/70 sm:block" aria-hidden />

          <div className="flex flex-wrap items-center gap-2">
            {entryClosed ? (
              <span className="flex items-center gap-1.5 rounded-full border border-peach/30 bg-peach/15 px-2.5 py-0.5 font-num text-[10px] font-semibold uppercase tracking-[0.14em] text-peach">
                <span className="h-1.5 w-1.5 rounded-full bg-peach" aria-hidden />
                {t('publicGiveaway.entryClosedLabel')}
              </span>
            ) : (
              <span className="flex items-center gap-1.5 rounded-full border border-mint/30 bg-mint/15 px-2.5 py-0.5 font-num text-[10px] font-semibold uppercase tracking-[0.14em] text-mint">
                <span className="h-1.5 w-1.5 rounded-full bg-mint vl-pulse" aria-hidden />
                {t('publicGiveaway.liveLabel')}
              </span>
            )}

            <span className="rounded-md border border-line/70 bg-plum/80 px-2.5 py-0.5 font-mono text-xs text-mist">
              {giveaway.anyMessage ? t('publicGiveaway.anyMessageLabel') : `#${giveaway.keyword}`}
            </span>
          </div>
        </div>

        {/* Живая телеметрия */}
        <div className="shrink-0">
          <GiveawayStatsBar elapsed={elapsed} perSec={perSec} perMin={perMin} dimmed={entryClosed} />
        </div>
      </div>

      {/* Таймер до окончания набора */}
      {(giveaway.endsAt || entryClosed) && (
        <div className="mt-3">
          <GiveawayCountdown endsAt={giveaway.endsAt} entryClosed={entryClosed} />
        </div>
      )}
    </div>
  );
}
