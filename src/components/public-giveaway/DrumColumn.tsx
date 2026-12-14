import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
import { PlinkoModal } from '../plinko/PlinkoModal';
import { CaseRouletteModal } from '../case/CaseRouletteModal';
import { LottoModal } from '../lotto/LottoModal';
import { hudSound } from '../../utils/hudSound';
import { TicketDrawModal, ticketRollsFromDraw } from '../ticket/TicketDrawModal';
import { btnPrimary } from './publicGiveawayUi';

/** В публичном отборе — только три способа; сохранённые раньше сетка/Plinko/билет станут «Быстрым» */
const PUBLIC_STYLES = ['countdown', 'case', 'lotto'] as const satisfies readonly PublicDrawStyle[];
const onlyPublicStyle = (s: PublicDrawStyle): PublicDrawStyle =>
  (PUBLIC_STYLES as readonly PublicDrawStyle[]).includes(s) ? s : 'countdown';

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
  const { count, participants, drawState: socketDrawState, setDrawState, ended: socketEnded } = usePublicGiveawaySocket(giveaway.id);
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
  // Ники для ленты кейса и Plinko: участники из сокета + выборка из ответа на розыгрыш
  const reelNames = [...new Set([...participants.map((p) => p.username), ...(drawWinners?.sample ?? [])])];

  const [drawStyle, setDrawStyle] = useState<PublicDrawStyle>(() => onlyPublicStyle(loadDrawStyle()));
  const [rotation, setRotation] = useState(0);
  /** Plinko открыт: результаты (обычное окно) покажем после падения шарика */
  const [plinkoOpen, setPlinkoOpen] = useState(false);
  const [caseOpen, setCaseOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [lottoOpen, setLottoOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const spinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRerollRef = useRef(false);
  const poolAtDraw = useRef(count);
  if (!modalOpen) poolAtDraw.current = Math.max(1, count);

  useEffect(() => {
    const onStyle = (event: Event) => {
      const next = (event as CustomEvent<PublicDrawStyle>).detail;
      if (next) setDrawStyle(onlyPublicStyle(next));
    };
    window.addEventListener('pubg-draw-style', onStyle);
    return () => window.removeEventListener('pubg-draw-style', onStyle);
  }, []);

  useEffect(() => () => {
    if (spinTimer.current) clearTimeout(spinTimer.current);
  }, []);

  const spinAndDraw = (isReroll = false) => {
    if (spinning) return;
    pendingRerollRef.current = isReroll;
    if (drawStyle === 'grid') {
      beginGrid();
      return;
    }
    if (drawStyle === 'plinko') {
      setPlinkoOpen(true);
      return;
    }
    if (drawStyle === 'case') {
      setCaseOpen(true);
      return;
    }
    if (drawStyle === 'ticket') {
      setTicketOpen(true);
      return;
    }
    if (drawStyle === 'lotto') {
      setLottoOpen(true);
      return;
    }
    if (!prefersReducedMotion()) {
      setRotation((r) => r + 360 * 6 + Math.floor(Math.random() * 360));
      setSpinning(true);
      if (spinTimer.current) clearTimeout(spinTimer.current);
      spinTimer.current = setTimeout(() => setSpinning(false), DRUM_SPIN_MS);
    }
    pendingRerollRef.current = false;
    void runDraw({ reroll: isReroll });
  };

  const triggerModalDraw = (opts?: { remount?: boolean; keepOpen?: boolean }) => {
    const isReroll = pendingRerollRef.current;
    pendingRerollRef.current = false;
    return runDraw({ ...opts, reroll: isReroll });
  };

  /**
   * Реролл тем же способом, каким выбирали в последний раз.
   * В режиме барабана сразу запускает реролл, чтобы обычная кнопка «Разыграть»
   * никогда не путалась с рероллом.
   */
  const rerollSameWay = () => {
    closeModal();
    if (drawStyle === 'grid') {
      pendingRerollRef.current = true;
      poolAtDraw.current = Math.max(1, count);
      beginGrid();
    } else if (drawStyle === 'case') {
      pendingRerollRef.current = true;
      setCaseOpen(true);
    } else if (drawStyle === 'plinko') {
      pendingRerollRef.current = true;
      setPlinkoOpen(true);
    } else if (drawStyle === 'ticket') {
      pendingRerollRef.current = true;
      setTicketOpen(true);
    } else if (drawStyle === 'lotto') {
      pendingRerollRef.current = true;
      setLottoOpen(true);
    } else {
      spinAndDraw(true);
    }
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
          <div key={s.label} className="rounded-xl bg-[var(--hud-bg-solid)] px-4 py-3.5">
            <div className="text-xs text-haze">{s.label}</div>
            <div className={`font-num mt-1 text-xl font-bold tabular-nums ${s.cls}`}>{s.value}</div>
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
                <span className="inline-flex items-center gap-1.5 rounded-full bg-kick-soft px-2.5 py-0.5 text-[11px] font-semibold text-peach">
                  <SparkIcon className="h-3 w-3" />
                  {t('publicGiveaway.drumSpinning')}
                </span>
              ) : entryClosed ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-peach/15 px-2.5 py-0.5 text-[11px] font-semibold text-peach">
                  <span className="h-1.5 w-1.5 rounded-full bg-peach" aria-hidden />
                  {t('publicGiveaway.entryClosedLabel')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-mint/15 px-2.5 py-0.5 text-[11px] font-semibold text-mint">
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
              <span className="text-[13px] font-medium text-haze">
                {participantsWord(count, t, i18n.language)}
              </span>
              <span className="mt-1 max-w-full truncate rounded-lg bg-white/[0.06] px-3 py-1 font-sans text-xs font-medium text-mist">
                {condition}
              </span>
          </div>
        </DrumWheel>

        {/* Победитель — плашкой под барабаном, счётчик в центре остаётся виден */}
        {winners && !caseOpen && !plinkoOpen && !ticketOpen && !lottoOpen && (
          <div className="mx-auto mt-3 flex w-full max-w-md flex-col items-center gap-2">
          <button
            type="button"
            onClick={reopenLastWinners}
            className="pubg-pop group flex w-full items-center gap-3 rounded-xl bg-kick px-4 py-2.5 text-left text-[var(--stv-on-accent)] transition-transform hover:-translate-y-0.5"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--stv-on-accent)]/15">
              <TrophyIcon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-medium opacity-80">
                {winners.length > 1 ? t('publicGiveaway.winnersTitle') : t('publicGiveaway.winnerTitle')}
              </span>
              <span className="block truncate font-sans text-lg font-bold leading-tight sm:text-xl">
                {winners.map((w) => w.username).join(', ')}
              </span>
            </span>
            <span className="shrink-0 text-xs font-semibold underline underline-offset-4">
              {t('publicGiveaway.drumWinnerOpen')} ↗
            </span>
          </button>
          <Link
            to={`/fairness/${encodeURIComponent(giveaway.id)}`}
            className="font-num text-xs font-semibold text-peach underline underline-offset-4"
          >
            {t('publicGiveaway.fairness')}
          </Link>
          </div>
        )}
      </div>

      {/* Управление */}
      <div className={`order-3 flex flex-col gap-3 ${compact ? '' : 'lg:order-3'}`}>
        {(giveaway.endsAt || entryClosed) && <GiveawayCountdown endsAt={giveaway.endsAt} entryClosed={entryClosed} />}

        <div
          className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--hud-bg-solid)] p-1.5"
          role="radiogroup"
          aria-label={t('publicGiveaway.drawStyleLabel')}
        >
          {PUBLIC_STYLES.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={drawStyle === id}
              onClick={() => {
                hudSound.click();
                setDrawStyle(id);
                persistDrawStyle(id);
              }}
              className={`rounded-lg px-3 py-2.5 text-[13px] font-semibold transition-colors ${drawStyle === id ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:bg-[var(--hud-bg-3)] hover:text-mist'}`}
            >
              {id === 'case'
                ? t('hud.pickCase')
                : id === 'lotto'
                  ? t('hud.pickLotto')
                  : t('publicGiveaway.drawStyleCountdown')}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            hudSound.click();
            spinAndDraw();
          }}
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
          className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-danger-soft px-5 text-sm font-semibold text-rose transition-opacity hover:opacity-85 disabled:opacity-40"
        >
          {isStopping ? '…' : t('publicGiveaway.stopButton')}
        </button>
      </div>

      {plinkoOpen && (
        <PlinkoModal
          title={giveaway.anyMessage ? undefined : `#${giveaway.keyword}`}
          winnerNicks={awaitingWinner ? null : (drawWinners?.winners.map((w) => w.username) ?? null)}
          names={reelNames}
          total={count}
          doneLabel={t('publicGiveaway.plinkoResults')}
          onDrop={() => triggerModalDraw()}
          onDone={() => setPlinkoOpen(false)}
          onClose={() => {
            pendingRerollRef.current = false;
            setPlinkoOpen(false);
            closeModal();
          }}
        />
      )}

      {caseOpen && (
        <CaseRouletteModal
          title={giveaway.anyMessage ? undefined : `#${giveaway.keyword}`}
          giveawayId={giveaway.id}
          winnerNicks={awaitingWinner ? null : (drawWinners?.winners.map((w) => w.username) ?? null)}
          rolls={awaitingWinner ? null : ticketRollsFromDraw(drawWinners, count)}
          names={reelNames}
          total={count}
          doneLabel={t('publicGiveaway.plinkoResults')}
          onDrop={() => triggerModalDraw()}
          onDone={() => setCaseOpen(false)}
          onClose={() => {
            pendingRerollRef.current = false;
            setCaseOpen(false);
            closeModal();
          }}
        />
      )}

      {lottoOpen && (
        <LottoModal
          title={giveaway.anyMessage ? undefined : `#${giveaway.keyword}`}
          giveawayId={giveaway.id}
          channel={giveaway.channelLogin}
          winnerNicks={awaitingWinner ? null : (drawWinners?.winners.map((w) => w.username) ?? null)}
          rolls={awaitingWinner ? null : ticketRollsFromDraw(drawWinners, count)}
          names={reelNames}
          total={count}
          doneLabel={t('publicGiveaway.plinkoResults')}
          onDrop={() => triggerModalDraw()}
          onDone={() => setLottoOpen(false)}
          onClose={() => {
            pendingRerollRef.current = false;
            setLottoOpen(false);
            closeModal();
          }}
        />
      )}

      {ticketOpen && (
        <TicketDrawModal
          title={giveaway.anyMessage ? undefined : `#${giveaway.keyword}`}
          rolls={!awaitingWinner ? ticketRollsFromDraw(drawWinners, count) : null}
          totalHint={count}
          doneLabel={t('publicGiveaway.plinkoResults')}
          onDrop={() => triggerModalDraw()}
          onDone={() => {
            setTicketOpen(false);
            closeModal();
          }}
          onClose={() => {
            pendingRerollRef.current = false;
            setTicketOpen(false);
            closeModal();
          }}
        />
      )}

      {modalOpen &&
        !spinning &&
        !plinkoOpen &&
        !caseOpen &&
        !ticketOpen &&
        !lottoOpen &&
        (drawStyle === 'grid' ? (
          <PixelGridDrawModal
            key={drawNonce}
            giveawayId={giveaway.id}
            winners={gridDrawState?.winners ?? null}
            drawState={gridDrawState}
            participantCount={poolAtDraw.current}
            busy={awaitingWinner}
            onPick={() => void triggerModalDraw({ remount: false, keepOpen: true })}
            onReroll={rerollSameWay}
            onClose={() => {
              pendingRerollRef.current = false;
              closeModal();
            }}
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
    </section>
  );
}
