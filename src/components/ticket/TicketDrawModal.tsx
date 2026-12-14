import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState } from '../../api/public-giveaway.api';
import { fairnessApi } from '../../api/fairness.api';
import { hudSound } from '../../utils/hudSound';
import { SpinSecondsField } from '../SpinSecondsField';
import { WinnerReveal } from '../WinnerReveal';
import { getAvatar, requestAvatars, useAvatarsVersion } from '../../utils/twitchAvatars';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { DrawHead, DrawIcon, DrawResult } from '../draw/DrawResult';
import { useResultDelay } from '../draw/useResultDelay';

function avatarOf(name: string) {
  const url = getAvatar(name);
  return url ? getTwitchAvatarUrl(url, 150) || url : undefined;
}

/**
 * Бросок билета. Победителя выбирает сервер; здесь только показ его номера
 * в пуле: одометр, лента бумажных билетов и маркер на шкале.
 */

const HALF = 7;
const SPIN_KEY = 'strogo-ticket-spin-sec';

export type TicketRoll = {
  winningTicket: number;
  totalTickets: number;
  winnerUsername: string;
  /** Номер броска в сертификате — по нему берётся точный пул билетов */
  rollIndex?: number;
};

type Phase = 'ready' | 'waiting' | 'spinning' | 'revealed' | 'done';
type Job = { roll: TicketRoll; seq: number };

type PaintOpts = {
  root: HTMLElement;
  pos: number;
  total: number;
  places: number;
  hit: boolean;
  username: string;
  digitH: number;
  step: number;
  winnerTicket: number;
  showNumber: boolean;
  fast: boolean;
};

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function placesFor(total: number): number {
  const digits = String(Math.max(1, Math.floor(total))).length;
  return Math.min(8, Math.max(3, digits));
}

function serialText(n: number, places: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(Math.max(1, places), '0');
}

function mod10(n: number): number {
  const m = n % 10;
  return m < 0 ? m + 10 : m;
}

/** Механический одометр: старший разряд трогается только когда младший переходит через 9. */
function wheelOffset(value: number, placeFromRight: number): number {
  if (placeFromRight <= 0) return mod10(value);
  const below = 10 ** (placeFromRight - 1);
  const lowerDigit = mod10(value / below);
  const current = mod10(value / 10 ** placeFromRight);
  if (lowerDigit >= 9) return Math.floor(current) + (lowerDigit - 9);
  return Math.floor(current);
}

function clampTicket(n: number, total: number): number {
  if (total <= 1) return 1;
  return Math.min(total, Math.max(1, n));
}

/**
 * Сначала длинный перелёт по пулу, потом медленные последние билеты,
 * чтобы номер можно было прочитать до остановки.
 */
function travel(u: number, from: number, to: number, total: number): number {
  if (u <= 0) return from;
  if (u >= 1) return to;
  const dir = Math.sign(to - from) || 1;
  const dist = Math.abs(to - from);
  if (dist === 0) return to;
  const tail = Math.min(36, dist);
  const head = dist - tail;
  const room = dir > 0 ? from - 1 : total - from;
  if (u < 0.07 && head > 20 && room > 2) {
    const k = Math.sin((u / 0.07) * Math.PI);
    return clampTicket(from - dir * Math.min(room, 16) * 0.4 * k, total);
  }
  const uu = u < 0.07 ? 0 : (u - 0.07) / 0.93;
  const split = head === 0 ? 0 : 0.58;
  let along: number;
  if (uu < split) {
    const k = split === 0 ? 1 : uu / split;
    along = head * (k * k);
  } else {
    const span = 1 - split || 1;
    const k = (uu - split) / span;
    const e = 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
    along = head + tail * e;
    if (k > 0.84 && k < 1) {
      const s = (k - 0.84) / 0.16;
      along += Math.sin(s * Math.PI) * 0.35;
    }
  }
  return clampTicket(from + dir * along, total);
}

function readMetrics(root: HTMLElement): { digitH: number; step: number } {
  const cs = getComputedStyle(root);
  return {
    digitH: parseFloat(cs.getPropertyValue('--digit-h')) || 84,
    step: parseFloat(cs.getPropertyValue('--ticket-step')) || 184,
  };
}

function paint(o: PaintOpts) {
  const pos = clampTicket(o.pos, o.total);
  const strips = o.root.querySelectorAll<HTMLElement>('.ticket-digit-strip');
  strips.forEach((el, i) => {
    const placeFromRight = o.places - 1 - i;
    if (placeFromRight < 0) return;
    const offset = wheelOffset(pos, placeFromRight);
    el.style.transform = `translate3d(0, ${(-offset * o.digitH).toFixed(2)}px, 0)`;
  });

  const base = Math.floor(pos);
  o.root.querySelectorAll<HTMLElement>('.ticket-card').forEach((card, s) => {
    const n = base - HALF + s;
    const serial = card.querySelector<HTMLElement>('.ticket-serial');
    const stub = card.querySelector<HTMLElement>('.ticket-stub-num');
    if (n < 1 || n > o.total) {
      card.style.visibility = 'hidden';
      return;
    }
    card.style.visibility = 'visible';
    const x = (n - pos) * o.step;
    const isHit = o.hit && n === o.winnerTicket;
    card.style.transform = `translate3d(${x.toFixed(2)}px, ${isHit ? -8 : 0}px, 0)`;
    card.classList.toggle('is-hit', isHit);
    card.classList.toggle('is-dim', o.hit && !isHit);
    const label = serialText(n, o.places);
    if (serial && serial.dataset.v !== label) {
      serial.dataset.v = label;
      serial.textContent = label;
    }
    const stubLabel = String(n).slice(-4);
    if (stub && stub.dataset.v !== stubLabel) {
      stub.dataset.v = stubLabel;
      stub.textContent = stubLabel;
    }
  });

  const readout = o.root.querySelector<HTMLElement>('.ticket-readout');
  if (readout) {
    readout.textContent = o.showNumber ? `#${serialText(Math.round(pos), o.places)}` : '—';
  }
  const mid = o.root.querySelector<HTMLElement>('.ticket-scale-mid');
  if (mid) {
    mid.textContent = o.showNumber ? `#${serialText(Math.round(pos), o.places)}` : '—';
  }
  const head = o.root.querySelector<HTMLElement>('.ticket-scale-head');
  if (head) {
    const pct = o.total <= 1 ? 50 : ((pos - 0.5) / o.total) * 100;
    head.style.left = `${pct}%`;
  }
  const hero = o.root.querySelector<HTMLElement>('.ticket-hero');
  const heroSerial = o.root.querySelector<HTMLElement>('.ticket-hero-serial');
  const heroWho = o.root.querySelector<HTMLElement>('.ticket-hero-who');
  if (heroSerial) {
    heroSerial.textContent = o.showNumber ? `#${serialText(Math.round(pos), o.places)}` : '—';
  }
  if (heroWho) heroWho.textContent = o.hit ? o.username : '';
  hero?.classList.toggle('is-hit', o.hit);
  o.root.querySelector('.ticket-film')?.classList.toggle('is-fast', o.fast);
  o.root.querySelector('.ticket-well')?.classList.toggle('is-fast', o.fast);
  o.root.querySelector('.ticket-gate')?.classList.toggle('is-locked', o.hit);
}

function DigitWells({ places }: { places: number }) {
  const nodes: ReactNode[] = [];
  for (let i = 0; i < places; i++) {
    if (i > 0 && (places - i) % 3 === 0) {
      nodes.push(<span key={`gap-${i}`} className="ticket-digit-gap" aria-hidden />);
    }
    nodes.push(
      <div key={i} className="ticket-digit">
        <div className="ticket-digit-strip">
          {Array.from({ length: 11 }, (_, d) => (
            <span key={d} className="ticket-digit-cell">
              {d % 10}
            </span>
          ))}
        </div>
      </div>,
    );
  }
  return <>{nodes}</>;
}

export function ticketRollsFromDraw(
  state: PublicGiveawayDrawState | null,
  fallbackTotal: number,
): TicketRoll[] | null {
  if (!state?.winners.length) return null;
  const briefs = state.fairness?.rolls;
  if (briefs && briefs.length > 0) {
    return briefs.map((roll, i) => ({
      winningTicket: roll.winningTicket,
      totalTickets: Math.max(1, roll.totalTickets, roll.winningTicket),
      winnerUsername: roll.winnerUsername || state.winners[i]?.username || '',
      rollIndex: roll.rollIndex,
    }));
  }
  return state.winners.map((winner) => ({
    winningTicket: 0,
    totalTickets: Math.max(1, fallbackTotal),
    winnerUsername: winner.username,
  }));
}

export async function loadLatestTicketRoll(
  giveawayId: string,
  username?: string,
  notBeforeMs?: number,
): Promise<TicketRoll | null> {
  const expect = username?.trim().toLowerCase() ?? '';
  const isFresh = (drawnAt: string) => {
    if (notBeforeMs == null) return true;
    const at = Date.parse(drawnAt);
    return Number.isFinite(at) && at >= notBeforeMs - 2000;
  };
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const cert = await fairnessApi.getPublicCertificate(giveawayId);
      const won = cert.fairness.rolls.filter(
        (roll) => roll.outcome === 'WON' && roll.winningTicket >= 1 && isFresh(roll.drawnAt),
      );
      const match = expect
        ? [...won].reverse().find((roll) => roll.winnerUsername.toLowerCase() === expect)
        : won[won.length - 1];
      if (match) {
        return {
          winningTicket: match.winningTicket,
          totalTickets: Math.max(1, match.totalTickets, match.winningTicket),
          winnerUsername: match.winnerUsername,
          rollIndex: match.rollIndex,
        };
      }
    } catch {
      /* сертификат может появиться на долю секунды позже записи победителя */
    }
    if (attempt < 7) await new Promise((resolve) => setTimeout(resolve, 400));
  }
  return null;
}

export function TicketDrawModal({
  title,
  rolls,
  totalHint,
  timerRunning = false,
  doneLabel,
  onDrop,
  onDone,
  onClose,
}: {
  title?: string;
  rolls: TicketRoll[] | null;
  totalHint?: number;
  timerRunning?: boolean;
  doneLabel: string;
  onDrop: () => Promise<boolean>;
  onDone: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  useAvatarsVersion();
  const previewTotal = Math.max(1, totalHint ?? 1);
  const [phase, setPhase] = useState<Phase>('ready');
  const [places, setPlaces] = useState(() => placesFor(previewTotal));
  const [job, setJob] = useState<Job | null>(null);
  const [opened, setOpened] = useState(0);
  const [spinSec, setSpinSec] = useState(8);
  const [confirmEarly, setConfirmEarly] = useState(false);

  const machineRef = useRef<HTMLDivElement>(null);
  const openedRef = useRef(0);
  const seqRef = useRef(0);
  const finishedSeq = useRef(0);
  const startedFor = useRef('');
  const skipRef = useRef<(() => void) | null>(null);
  const spinSecRef = useRef(spinSec);
  const rollsRef = useRef(rolls);
  spinSecRef.current = spinSec;
  rollsRef.current = rolls;

  const rollKey = rolls?.map((roll) => `${roll.winningTicket}:${roll.totalTickets}:${roll.winnerUsername}`).join('|') ?? '';
  const namesKey = rolls?.map((roll) => roll.winnerUsername).filter(Boolean).join('\n') ?? '';

  const queueRef = useRef<(roll: TicketRoll) => void>(() => {});
  queueRef.current = (roll: TicketRoll) => {
    seqRef.current += 1;
    setPlaces(placesFor(Math.max(1, roll.totalTickets, roll.winningTicket || 1)));
    setJob({ roll, seq: seqRef.current });
    setPhase('spinning');
  };

  useEffect(() => {
    if (!namesKey) return;
    requestAvatars(namesKey.split('\n'));
  }, [namesKey]);

  useEffect(() => {
    if (phase !== 'waiting' || !rolls?.length) return;
    if (startedFor.current === rollKey) return;
    startedFor.current = rollKey;
    openedRef.current = 0;
    setOpened(0);
    queueRef.current(rolls[0]);
  }, [phase, rollKey, rolls]);

  useLayoutEffect(() => {
    if (phase !== 'ready' || !machineRef.current) return;
    const root = machineRef.current;
    const { digitH, step } = readMetrics(root);
    paint({
      root,
      pos: 1,
      total: previewTotal,
      places,
      hit: false,
      username: '',
      digitH,
      step,
      winnerTicket: -1,
      showNumber: false,
      fast: false,
    });
  }, [phase, previewTotal, places]);

  useLayoutEffect(() => {
    if (phase !== 'spinning' || !job || !machineRef.current) return;
    const root = machineRef.current;
    const roll = job.roll;
    const total = Math.max(1, roll.totalTickets, roll.winningTicket || 1);
    const digitPlaces = placesFor(total);
    let metrics = readMetrics(root);
    const onResize = () => {
      metrics = readMetrics(root);
    };
    window.addEventListener('resize', onResize);

    let alive = true;
    const finish = () => {
      if (!alive || finishedSeq.current === job.seq) return;
      finishedSeq.current = job.seq;
      if (roll.winningTicket >= 1) {
        paint({
          root,
          pos: roll.winningTicket,
          total,
          places: digitPlaces,
          hit: true,
          username: roll.winnerUsername,
          digitH: metrics.digitH,
          step: metrics.step,
          winnerTicket: roll.winningTicket,
          showNumber: true,
          fast: false,
        });
      }
      const doneIndex = openedRef.current + 1;
      openedRef.current = doneIndex;
      setOpened(doneIndex);
      setPhase(doneIndex >= (rollsRef.current?.length ?? 1) ? 'done' : 'revealed');
      hudSound.win();
    };

    const from = roll.winningTicket > total / 2 ? 1 : total;
    const to = roll.winningTicket;
    if (roll.winningTicket < 1 || reducedMotion() || from === to) {
      finish();
      return () => {
        alive = false;
        window.removeEventListener('resize', onResize);
      };
    }

    hudSound.launch();
    const dur = Math.max(1, spinSecRef.current) * 1000;
    const t0 = performance.now();
    let raf = 0;
    let prev = from;
    let lastTick = 0;
    let skipped: { from: number; at: number } | null = null;
    skipRef.current = () => {
      if (!skipped) skipped = { from: prev, at: performance.now() };
    };

    const frame = (now: number) => {
      if (!alive) return;
      let pos: number;
      let done: boolean;
      let u: number;
      if (skipped) {
        u = Math.min(1, (now - skipped.at) / 280);
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        pos = skipped.from + (to - skipped.from) * e;
        done = u >= 1;
      } else {
        u = Math.min(1, (now - t0) / dur);
        pos = travel(u, from, to, total);
        done = u >= 1;
        if (u > 0.62 && now - lastTick > 90 && Math.floor(pos) !== Math.floor(prev)) {
          hudSound.tick(false);
          lastTick = now;
        }
      }
      const speed = Math.abs(pos - prev);
      paint({
        root,
        pos,
        total,
        places: digitPlaces,
        hit: false,
        username: '',
        digitH: metrics.digitH,
        step: metrics.step,
        winnerTicket: to,
        showNumber: true,
        fast: !done && speed > 0.85,
      });
      prev = pos;
      if (!done) raf = requestAnimationFrame(frame);
      else {
        skipRef.current = null;
        finish();
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      skipRef.current = null;
      window.removeEventListener('resize', onResize);
    };
  }, [job, phase]);

  useEffect(() => {
    if (phase === 'ready') setPlaces(placesFor(previewTotal));
  }, [previewTotal, phase]);

  const busy = phase === 'waiting' || phase === 'spinning';

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const start = () => {
    setConfirmEarly(false);
    startedFor.current = '';
    setPhase('waiting');
    void onDrop().then((ok) => {
      if (!ok) setPhase('ready');
    });
  };

  const fmt = new Intl.NumberFormat(i18n.language);
  const timeField = (
    <SpinSecondsField
      storageKey={SPIN_KEY}
      fallback={8}
      label={t('hud.ticketTime')}
      disabled={busy}
      onChange={setSpinSec}
    />
  );
  const poolShown = job && phase !== 'ready' && phase !== 'waiting' ? Math.max(1, job.roll.totalTickets) : previewTotal;
  const current = opened > 0 ? rolls?.[opened - 1] : undefined;
  const showPlate = !!current && (phase === 'revealed' || phase === 'done');
  const avatar = current?.winnerUsername ? avatarOf(current.winnerUsername) : undefined;
  const totalWinners = rolls?.length ?? 0;
  const [resultOpen, setResultOpen] = useResultDelay(phase === 'done', 1300);
  const metaOf = (roll: TicketRoll) =>
    roll.winningTicket > 0
      ? t('hud.caseTicketOf', { n: fmt.format(roll.winningTicket), total: fmt.format(Math.max(1, roll.totalTickets)) })
      : t('hud.ticketMissing');

  const live =
    showPlate && current
      ? current.winningTicket > 0
        ? `${current.winnerUsername}, #${current.winningTicket}`
        : `${current.winnerUsername}. ${t('hud.ticketMissing')}`
      : '';

  return createPortal(
    <div className="hud-backdrop z-[90] !p-0 sm:!p-6" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || t('hud.ticketTitle')}
        className="ticket-screen hud-modal relative flex h-full w-full max-w-[1080px] flex-col overflow-hidden sm:h-auto sm:max-h-[92vh]"
        onClick={(event) => event.stopPropagation()}
      >
        <DrawHead mode={t('hud.ticketTitle')} icon={<DrawIcon kind="ticket" />} title={title} busy={busy} onClose={onClose} />

        <div className="vl-scroll min-h-0 flex-1 overflow-y-auto pb-1">
          <div className="ticket-machine tk-stage" ref={machineRef}>
            <div className="tk-left">
              <div className="ticket-housing">
                <div className="ticket-housing-top">
                  <span className="ticket-kicker">{t('hud.ticketCounter')}</span>
                  <span className="ticket-led" data-live={busy ? 'true' : 'false'} />
                </div>
                <div className="ticket-well" aria-hidden>
                  <DigitWells places={places} />
                </div>
                <div className="tk-housing-foot">
                  <div className="ticket-readout" aria-hidden>
                    —
                  </div>
                  <div className="ticket-pool-line">
                    {t('hud.ticketPool')} · {fmt.format(poolShown)}
                  </div>
                </div>
              </div>

              <div className="ticket-scale" aria-hidden>
                <div className="ticket-scale-labels">
                  <span>#1</span>
                  <span className="ticket-scale-mid">—</span>
                  <span>#{fmt.format(poolShown)}</span>
                </div>
                <div className="ticket-scale-track">
                  <div className="ticket-scale-head" />
                </div>
              </div>
            </div>

            <div className="tk-right" aria-hidden>
              <div className="ticket-hero tk-paper">
                <div className="tk-paper-main">
                  <div className="tk-paper-top">
                    <span className="tk-brand">1MP Studio</span>
                    <span className="tk-holo" />
                  </div>
                  <div className="ticket-hero-serial">—</div>
                  <div className="tk-barcode" />
                  <div className="ticket-hero-who" />
                </div>
                <div className="tk-perf" />
                <div className="tk-stub">
                  <span className="ticket-kicker">{t('hud.ticketPool')}</span>
                  <span className="tk-stub-num">{fmt.format(poolShown)}</span>
                </div>
                <div className="tk-stamp">{t('hud.ticketStamp')}</div>
              </div>
            </div>
          </div>

          {showPlate && current && (
            <div className="ticket-plate" key={`${current.winningTicket}-${current.winnerUsername}-${opened}`}>
              <WinnerReveal
                tone="amber"
                name={current.winnerUsername}
                avatar={avatar}
                meta={metaOf(current)}
                place={totalWinners > 1 ? t('hud.resultPlace', { n: opened, total: totalWinners }) : undefined}
              />
            </div>
          )}

          {rolls && opened > 1 && (
            <div className="ticket-prev">
              {rolls.slice(0, opened - 1).map((roll, index) => (
                <span key={`${roll.winnerUsername}-${roll.winningTicket}-${index}`} className="ticket-prev-chip">
                  #{index + 1} {roll.winnerUsername}
                  {roll.winningTicket > 0 ? ` · ${fmt.format(roll.winningTicket)}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="ticket-foot">
          {phase === 'ready' || phase === 'revealed' ? (
            timeField
          ) : (
            <span className="ticket-status">{phase === 'waiting' ? t('hud.ticketPicking') : phase === 'spinning' ? t('hud.ticketFlying') : ''}</span>
          )}
          <div className="ticket-foot-actions">
            {phase === 'done' ? (
              <>
                <button type="button" onClick={() => setResultOpen(true)} className="hud-btn hud-btn-ghost h-14 px-6 text-[16px]">
                  {t('hud.resultShow')}
                </button>
                <button type="button" onClick={onDone} className="hud-btn ticket-throw h-14 px-10 text-[18px]">
                  {doneLabel}
                </button>
              </>
            ) : phase === 'spinning' ? (
              <button type="button" onClick={() => skipRef.current?.()} className="hud-btn hud-btn-ghost h-12 px-6 text-[15px]">
                {t('hud.ticketSkip')}
              </button>
            ) : phase === 'revealed' ? (
              <button
                type="button"
                onClick={() => {
                  const next = rolls?.[opened];
                  if (next) queueRef.current(next);
                }}
                className="hud-btn ticket-throw h-14 px-8 text-[18px]"
              >
                {t('hud.ticketNext', { n: opened + 1, total: totalWinners })}
              </button>
            ) : confirmEarly ? (
              <>
                <p className="ticket-early">{t('hud.plinkoEarly')}</p>
                <button type="button" onClick={() => setConfirmEarly(false)} className="hud-btn hud-btn-ghost h-12 px-4 text-[15px]">
                  {t('common.cancel')}
                </button>
                <button type="button" onClick={start} className="hud-btn ticket-throw h-12 px-6 text-[16px]">
                  {t('hud.ticketThrow')}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  hudSound.click();
                  if (timerRunning) setConfirmEarly(true);
                  else start();
                }}
                className="hud-btn ticket-throw h-14 px-10 text-[18px]"
              >
                {phase === 'waiting' ? t('hud.ticketPicking') : t('hud.ticketThrow')}
              </button>
            )}
          </div>
        </div>
        <div className="sr-only" aria-live="polite">
          {live}
        </div>

        {resultOpen && rolls && (
          <DrawResult
            mode={t('hud.ticketTitle')}
            icon={<DrawIcon kind="ticket" />}
            winners={rolls.slice(0, opened).map((r) => ({ name: r.winnerUsername, avatar: avatarOf(r.winnerUsername), meta: metaOf(r) }))}
            doneLabel={doneLabel}
            onDone={onDone}
            onBack={() => setResultOpen(false)}
            onClose={onClose}
          />
        )}
      </div>
    </div>,
    document.body,
  );
}
