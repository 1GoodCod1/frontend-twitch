import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCountUp } from '../../hooks/useCountUp';
import { useGiveawayDraw } from '../../hooks/useGiveawayDraw';
import { useGiveawayEntryClosed } from '../../hooks/useGiveawayEntryClosed';
import { useGiveawayLiveStats } from '../../hooks/useGiveawayLiveStats';
import { usePublicGiveawaySocket } from '../../hooks/usePublicGiveawaySocket';
import type { ActivePublicGiveaway } from '../../types/public-giveaway';
import { participantsWord } from '../../utils/participantsWord';
import { loadDrawStyle, persistDrawStyle, type PublicDrawStyle } from '../../utils/publicGiveawayStorage';
import { DRUM_SPIN_MS, DrumWheel, prefersReducedMotion } from './DrumWheel';
import { GiveawayCountdown } from './GiveawayCountdown';
import { PixelGridDrawModal } from './PixelGridDrawModal';
import { SparkIcon, TrophyIcon } from './PublicGiveawayIcons';
import { WinnerRouletteModal } from './WinnerRouletteModal';
import { btnDanger, btnPrimary } from './publicGiveawayUi';

interface DrumColumnProps {
  giveaway: ActivePublicGiveaway;
  onStop: () => void;
  onEntryEnded: (id: string) => void;
  isStopping?: boolean;
  /** Два барабана рядом — компактная раскладка. */
  compact?: boolean;
}

export function DrumColumn({ giveaway, onStop, onEntryEnded, isStopping = false, compact = false }: DrumColumnProps) {
  const { t, i18n } = useTranslation();
  const { count, drawState: socketDrawState, setDrawState, ended: socketEnded } = usePublicGiveawaySocket(giveaway.id);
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
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  useEffect(() => () => {
    if (spinTimer.current) clearTimeout(spinTimer.current);
  }, []);

  const spinAndDraw = () => {
    if (spinning) return;
    if (drawStyle === 'grid') {
      beginGrid();
      return;
    }
    if (!prefersReducedMotion()) {
      setRotation((r) => r + 360 * 6 + Math.floor(Math.random() * 360));
      setSpinning(true);
      if (spinTimer.current) clearTimeout(spinTimer.current);
      spinTimer.current = setTimeout(() => setSpinning(false), DRUM_SPIN_MS);
    }
    void runDraw();
  };

  const gridDrawState = livePick
    ? awaitingWinner || !drawWinners
      ? null
      : drawState && drawState.wonAt >= drawWinners.wonAt
        ? drawState
        : drawWinners
    : awaitingWinner
      ? null
      : (drawState ?? drawWinners);

  const now = Date.now();
  const timerFraction =
    giveaway.endsAt && giveaway.createdAt && giveaway.endsAt > giveaway.createdAt
      ? entryClosed
        ? 0
        : Math.max(0, (giveaway.endsAt - now) / (giveaway.endsAt - giveaway.createdAt))
      : null;

  const winners = !spinning && drawState?.winners?.length ? drawState.winners : null;
  const condition = giveaway.anyMessage ? t('publicGiveaway.anyMessageLabel') : `#${giveaway.keyword}`;

  const statCards = [
    { label: t('publicGiveaway.statTime'), value: stats.elapsed, cls: 'text-mist' },
    { label: t('publicGiveaway.statPerSec'), value: stats.perSec, cls: 'text-peach' },
    { label: t('publicGiveaway.statPerMin'), value: String(stats.perMin), cls: 'text-mint' },
  ];

  return (
    <section
      className={`grid min-w-0 items-center gap-6 ${
        compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,17rem)] xl:gap-10'
      }`}
    >
      {/* Живые показатели */}
      <div
        className={`grid gap-3 ${compact ? 'order-2 grid-cols-3' : 'order-2 grid-cols-3 lg:order-1 lg:grid-cols-1'} ${
          entryClosed ? 'opacity-60' : ''
        }`}
      >
        {statCards.map((s) => (
          <div key={s.label} className="rounded-lg border border-line/80 bg-plum/80 px-4 py-3">
            <div className="font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-shade">{s.label}</div>
            <div className={`vl-display mt-0.5 font-num text-xl font-bold tabular-nums ${s.cls}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Барабан */}
      <div className={`order-1 mx-auto w-full ${compact ? 'max-w-[min(24rem,calc(100vh-21rem))]' : 'max-w-[min(34rem,calc(100vh-17rem))] lg:order-2'}`}>
        <DrumWheel
          count={count}
          rotation={rotation}
          spinning={spinning}
          timerFraction={timerFraction}
          perSec={entryClosed ? 0 : Number(stats.perSec)}
        >
          <div className="flex flex-col items-center gap-2 px-4">
              {spinning ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-kick-soft px-3 py-1 font-num text-[10px] font-semibold uppercase tracking-[0.16em] text-peach">
                  <SparkIcon className="h-3 w-3" />
                  {t('publicGiveaway.drumSpinning')}
                </span>
              ) : entryClosed ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-peach/15 px-3 py-1 font-num text-[10px] font-semibold uppercase tracking-[0.16em] text-peach">
                  <span className="h-1.5 w-1.5 rounded-full bg-peach" aria-hidden />
                  {t('publicGiveaway.entryClosedLabel')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mint/15 px-3 py-1 font-num text-[10px] font-semibold uppercase tracking-[0.16em] text-mint">
                  <span className="vl-pulse h-1.5 w-1.5 rounded-full bg-mint" aria-hidden />
                  {t('publicGiveaway.liveLabel')}
                </span>
              )}
              <span
                ref={countNodeRef}
                className={`vl-display font-num font-bold leading-none tabular-nums text-mist ${
                  compact ? 'text-[clamp(2.75rem,6vw,4.25rem)]' : 'text-[clamp(3.25rem,7vw,6rem)]'
                }`}
              >
                {initialValue}
              </span>
              <span className="font-num text-[11px] font-semibold uppercase tracking-[0.2em] text-shade">
                {participantsWord(count, t, i18n.language)}
              </span>
              <span className="mt-1 max-w-full truncate rounded-md border border-line/80 bg-veil/70 px-2.5 py-1 font-mono text-xs text-mist">
                {condition}
              </span>
          </div>
        </DrumWheel>

        {/* Победитель — плашкой под барабаном, счётчик в центре остаётся виден */}
        {winners && (
          <button
            type="button"
            onClick={reopenLastWinners}
            className="pubg-pop group mx-auto mt-3 flex w-full max-w-md items-center gap-3 rounded-lg bg-kick px-4 py-2.5 text-left text-[var(--stv-on-accent)] transition-transform hover:-translate-y-0.5"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--stv-on-accent)]/15">
              <TrophyIcon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-num text-[10px] font-bold uppercase tracking-[0.22em] opacity-80">
                {winners.length > 1 ? t('publicGiveaway.winnersTitle') : t('publicGiveaway.winnerTitle')}
              </span>
              <span className="vl-display block truncate text-lg font-bold leading-tight sm:text-xl">
                {winners.map((w) => w.username).join(', ')}
              </span>
            </span>
            <span className="shrink-0 font-num text-xs font-semibold underline underline-offset-4">
              {t('publicGiveaway.drumWinnerOpen')} ↗
            </span>
          </button>
        )}
      </div>

      {/* Управление */}
      <div className={`order-3 flex flex-col gap-3 ${compact ? '' : 'lg:order-3'}`}>
        {(giveaway.endsAt || entryClosed) && <GiveawayCountdown endsAt={giveaway.endsAt} entryClosed={entryClosed} />}

        <div
          className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-veil p-1"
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
              className={`rounded-md px-3 py-2.5 text-[13px] font-semibold transition-colors ${
                drawStyle === id ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
              }`}
            >
              {id === 'grid' ? t('publicGiveaway.drawStyleGrid') : t('publicGiveaway.drawStyleCountdown')}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={spinAndDraw}
          disabled={count === 0 || spinning || awaitingWinner}
          className={`${btnPrimary} h-12 w-full px-5 text-base`}
        >
          <SparkIcon className="h-5 w-5 shrink-0" />
          {spinning ? t('publicGiveaway.drumSpinning') : t('publicGiveaway.drawButton')}
        </button>

        <button
          type="button"
          onClick={onStop}
          disabled={isStopping || spinning}
          className={`${btnDanger} h-10 w-full px-5`}
        >
          {isStopping ? '…' : t('publicGiveaway.stopButton')}
        </button>
      </div>

      {modalOpen &&
        !spinning &&
        (drawStyle === 'grid' ? (
          <PixelGridDrawModal
            key={drawNonce}
            giveawayId={giveaway.id}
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
            giveawayId={giveaway.id}
            winners={awaitingWinner ? null : (drawWinners?.winners ?? drawState?.winners ?? null)}
            drawState={awaitingWinner ? null : (drawState ?? drawWinners)}
            onReroll={() => void runDraw()}
            onClose={closeModal}
          />
        ))}
    </section>
  );
}
