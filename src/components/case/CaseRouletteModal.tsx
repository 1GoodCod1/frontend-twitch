import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { fairnessApi } from '../../api/fairness.api';
import {
  EMPTY_BOARD,
  boardForRoll,
  boardFromRows,
  fetchPool,
  randomInt,
  type Board,
  type PoolRow,
} from '../draw/ticketPool';
import { hudSound } from '../../utils/hudSound';
import { SpinSecondsField } from '../SpinSecondsField';
import { getAvatar, requestAvatars, useAvatarsVersion, waitForAvatars } from '../../utils/twitchAvatars';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { loadLatestTicketRoll, type TicketRoll } from '../ticket/TicketDrawModal';
import { WinnerReveal } from '../WinnerReveal';
import { DrawCount, DrawHead, DrawIcon, DrawResult } from '../draw/DrawResult';
import { useResultDelay } from '../draw/useResultDelay';

const CARD_W = 148;
const GAP = 6;
const STEP = CARD_W + GAP;
const SLOTS = 17;
const HALF = 8;
const FEED = 10;
const FEED_X = 24;
const MIN_TRAVEL = 36;

const WINDUP_MS = 260;
const SETTLE_MS = 520;
const SKIP_MS = 300;
const SPIN_KEY = 'strogo-case-spin-sec';

type Phase = 'ready' | 'waiting' | 'spinning' | 'revealed' | 'done';
type View = { pos: number; board: Board; cyclic: boolean; win: number | null };
type Result = { name: string; ticket: number; total: number; numbered: boolean };

function previewBoard(rows: PoolRow[] | null, names: string[], liveTotal: number, gone: Set<string>): Board {
  const list = rows
    ? [...rows].sort((a, b) => a.ticketFrom - b.ticketFrom).filter((r) => !gone.has(r.username.toLowerCase()))
    : [];
  const known = new Set(gone);
  const out: PoolRow[] = [];
  let next = 1;
  for (const r of list) {
    const k = r.username.toLowerCase();
    if (known.has(k)) continue;
    known.add(k);
    const span = Math.max(0, r.ticketTo - r.ticketFrom);
    out.push({ username: r.username, ticketFrom: next, ticketTo: next + span });
    next += span + 1;
  }
  const extra = names.filter((n) => {
    const k = n.toLowerCase();
    if (known.has(k)) return false;
    known.add(k);
    return true;
  });
  if (!rows) next = Math.max(next, liveTotal - extra.length + 1);
  for (const n of extra) {
    out.push({ username: n, ticketFrom: next, ticketTo: next });
    next += 1;
  }
  return boardFromRows(out, Math.max(next - 1, rows ? 0 : liveTotal));
}

function digitsFor(total: number) {
  return Math.max(3, String(Math.max(1, total)).length);
}

function ticketLabel(n: number, total: number) {
  return `#${String(n).padStart(digitsFor(total), '0')}`;
}

function shownTicket(v: number, board: Board, cyclic: boolean): number | null {
  if (v < 1 || board.total < 1) return null;
  if (v <= board.total) return v;
  return cyclic ? ((v - 1) % board.total) + 1 : null;
}

const easeSpin = (t: number) => 1 - Math.pow(1 - t, 4.4);
const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function avatarOf(name: string) {
  const url = getAvatar(name);
  return url ? getTwitchAvatarUrl(url, 150) || url : undefined;
}

export function CaseRouletteModal({
  title,
  giveawayId,
  winnerNicks,
  rolls,
  names,
  loadNames,
  total: liveTotalProp,
  timerRunning = false,
  doneLabel,
  onDrop,
  onDone,
  onClose,
}: {
  title?: string;
  /** Для точного пула билетов и номера броска */
  giveawayId?: string;
  winnerNicks: string[] | null;
  /** Броски сервера (если уже известны) — иначе кейс сам возьмёт их из сертификата */
  rolls?: TicketRoll[] | null;
  names?: string[] | null;
  loadNames?: () => Promise<string[]>;
  total?: number;
  timerRunning?: boolean;
  doneLabel: string;
  onDrop: () => Promise<boolean>;
  onDone: () => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  useAvatarsVersion();
  const [phase, setPhase] = useState<Phase>('ready');
  const [loaded, setLoaded] = useState<string[]>([]);
  const [poolRows, setPoolRows] = useState<PoolRow[] | null>(null);
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const [results, setResults] = useState<Result[]>([]);
  const [current, setCurrent] = useState<Board | null>(null);
  const [frozen, setFrozen] = useState(0);
  const [confirmEarly, setConfirmEarly] = useState(false);
  const [spinSec, setSpinSec] = useState(7);

  const boxRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const markerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<View>({ pos: 1, board: EMPTY_BOARD, cyclic: false, win: null });
  const rafRef = useRef(0);
  const skipRef = useRef<(() => void) | null>(null);
  const aliveRef = useRef(true);
  const launchedRef = useRef(false);
  const startedAtRef = useRef(0);
  const rollsRef = useRef(rolls);
  const winnersRef = useRef(winnerNicks);
  rollsRef.current = rolls;
  winnersRef.current = winnerNicks;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    let cancel = false;
    if (loadNames) {
      void loadNames()
        .then((list) => !cancel && setLoaded(list.filter(Boolean)))
        .catch(() => {});
    }
    return () => {
      cancel = true;
    };
  }, [loadNames]);

  // Пул билетов на момент открытия окна: с ним номера в ленте настоящие с самого начала
  useEffect(() => {
    if (!giveawayId) return;
    let cancel = false;
    void fetchPool(giveawayId).then((res) => {
      if (!cancel && res) setPoolRows(res.entries);
    });
    // Прошлые победители уже выбыли из пула — их нет ни в ленте, ни в номерах
    void fairnessApi
      .getPublicCertificate(giveawayId, { limit: 1 })
      .then((cert) => {
        if (cancel) return;
        const won = cert.fairness?.rolls?.filter((r) => r.outcome === 'WON').map((r) => r.winnerUsername.toLowerCase()) ?? [];
        if (won.length) setGone(new Set(won));
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [giveawayId]);

  const nameList = useMemo(
    () => [...new Set([...loaded, ...(names ?? [])].filter(Boolean))],
    [names, loaded],
  );
  const liveTotal = Math.max(liveTotalProp ?? 0, 0);
  const preview = useMemo(
    () => previewBoard(poolRows, nameList, liveTotal, gone),
    [poolRows, nameList, liveTotal, gone],
  );

  /* ── Отрисовка ленты (напрямую в DOM, без перерисовки React на каждом кадре) ── */

  const paint = () => {
    const box = boxRef.current;
    if (!box) return;
    const { pos, board, cyclic, win } = viewRef.current;
    const cx = box.clientWidth / 2;
    const base = Math.round(pos);
    slotRefs.current.forEach((el, s) => {
      if (!el) return;
      const v = base - HALF + s;
      const n = shownTicket(v, board, cyclic);
      if (n == null) {
        el.style.visibility = 'hidden';
        return;
      }
      el.style.visibility = 'visible';
      // Билеты растут вправо: при прокрутке карточки летят влево, как в CS2
      const x = cx + (v - pos) * STEP - CARD_W / 2;
      el.style.translate = `${x.toFixed(2)}px 0`;
      const name = board.at(n);
      const av = name ? avatarOf(name) : undefined;
      const key = `${n}|${name ?? ''}|${av ?? ''}|${board.numbered ? board.total : 0}`;
      if (el.dataset.k !== key) {
        el.dataset.k = key;
        const num = el.querySelector<HTMLElement>('.cs-num');
        const img = el.querySelector<HTMLImageElement>('.cs-img');
        const letter = el.querySelector<HTMLElement>('.cs-letter');
        const nick = el.querySelector<HTMLElement>('.cs-name');
        if (num) num.textContent = board.numbered ? ticketLabel(n, board.total) : '';
        if (img) {
          if (av) {
            if (img.getAttribute('src') !== av) img.src = av;
            img.style.display = 'block';
          } else {
            img.removeAttribute('src');
            img.style.display = 'none';
          }
        }
        if (letter) letter.textContent = name ? name.trim().charAt(0).toUpperCase() : '?';
        if (nick) nick.textContent = name ?? '—';
        el.classList.toggle('is-unknown', !name);
      }
      el.classList.toggle('is-win', win != null && v === win);
      el.classList.toggle('is-dim', win != null && v !== win);
    });
  };

  // После нажатия набор для ленты замирает
  const frozenPreview = useRef(preview);
  if (phase === 'ready') frozenPreview.current = preview;
  const shown = frozenPreview.current;
  const showFeed = !current;

  // До прокрутки: под линией всегда #1, правее #2, #3… по времени входа
  useLayoutEffect(() => {
    if (!current) viewRef.current = { pos: 1, board: shown, cyclic: false, win: null };
    if (phase !== 'spinning') paint();
  });

  const [boxW, setBoxW] = useState(0);
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    setBoxW(box.clientWidth);
    const ro = new ResizeObserver(() => setBoxW(box.clientWidth));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  /** Мест в левой половине (до линии) */
  const leftSlots = Math.max(0, Math.floor((boxW / 2 - CARD_W / 2 - GAP - FEED_X) / STEP) + 1);
  /** Последний билет, который уже виден справа от линии — его в конвейер не берём */
  const rightLast = Math.ceil((boxW / 2 + CARD_W / 2) / STEP) + 1;

  /**
   * Конвейер слева: новые участники появляются у левого края, едут к линии
   * и пропадают в ней, когда приходят следующие.
   */
  const feed = useMemo(() => {
    const out: { name: string; ticket: number }[] = [];
    for (let t = shown.total; t > rightLast && out.length < Math.min(FEED, leftSlots + 1); t--) {
      const n = shown.at(t);
      if (n) out.push({ name: n, ticket: t });
    }
    return out;
  }, [shown, rightLast, leftSlots]);

  useEffect(() => {
    if (!showFeed) return;
    const list = feed.map((f) => f.name);
    for (let t = 1; t <= rightLast; t++) {
      const n = shown.at(t);
      if (n) list.push(n);
    }
    requestAvatars(list);
  }, [showFeed, feed, shown, rightLast]);

  // У стримера сокета с никами нет — подтягиваем пул заново, пока набор открыт
  useEffect(() => {
    if (!giveawayId || names || phase !== 'ready') return;
    const id = window.setInterval(() => {
      void fetchPool(giveawayId).then((res) => {
        if (res && aliveRef.current) setPoolRows(res.entries);
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [giveawayId, names, phase]);

  useEffect(() => {
    const onResize = () => phase !== 'spinning' && paint();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  });

  /* ── Прокрутка ── */

  const prepare = async (i: number): Promise<{ board: Board; target: number }> => {
    const nick = winnersRef.current?.[i] ?? '';
    let roll: TicketRoll | null = rollsRef.current?.[i] ?? null;
    if ((!roll || roll.winningTicket < 1) && giveawayId && nick) {
      roll = await loadLatestTicketRoll(giveawayId, nick, startedAtRef.current);
    }
    if (roll && roll.winningTicket >= 1) {
      return { board: await boardForRoll(giveawayId, roll), target: roll.winningTicket };
    }
    // Номера билета нет: крутим без номеров, соседи — случайные ники из пула
    const pool = nameList.length ? nameList : [nick || '?'];
    const total = Math.max(MIN_TRAVEL + 12, frozen, pool.length);
    const target = MIN_TRAVEL + 1 + randomInt(total - MIN_TRAVEL);
    const seed = randomInt(1_000_000);
    return {
      board: {
        total,
        numbered: false,
        at: (n) => (n === target ? nick : pool[(n * 7919 + seed) % pool.length]),
      },
      target,
    };
  };

  const spin = (board: Board, target: number, index: number) => {
    const total = board.total;
    let end = target;
    let cyclic = false;
    if (target - 1 < MIN_TRAVEL && total > 0) {
      end = target + Math.ceil((MIN_TRAVEL - (target - 1)) / total) * total;
      cyclic = true;
    }

    const startPos = 1;
    const finalPos = end + (randomInt(1000) / 1000 - 0.5) * 0.62;
    const spinEnd = finalPos + 0.08 + randomInt(100) / 900;
    const windTo = startPos - 0.22;
    const SPIN_MS = Math.max(1200, spinSec * 1000 - WINDUP_MS - SETTLE_MS);

    viewRef.current = { pos: startPos, board, cyclic, win: null };
    setCurrent(board);
    // Сервер посчитал пул на момент нажатия — это и есть зафиксированное число
    if (index === 0 && board.numbered) setFrozen(total);
    setPhase('spinning');
    paint();
    hudSound.launch();

    const t0 = performance.now();
    let prevPos = startPos;
    let prevT = t0;
    let lastCard = Math.round(startPos);
    let lastTick = 0;
    let skipped: { from: number; at: number } | null = null;
    skipRef.current = () => {
      if (!skipped) skipped = { from: prevPos, at: performance.now() };
    };

    const frame = (now: number) => {
      if (!aliveRef.current) return;
      let pos: number;
      let finished = false;
      if (skipped) {
        const u = Math.min(1, (now - skipped.at) / SKIP_MS);
        pos = skipped.from + (finalPos - skipped.from) * easeInOutCubic(u);
        finished = u >= 1;
      } else {
        const e = now - t0;
        if (e < WINDUP_MS) {
          pos = startPos + (windTo - startPos) * easeOutBack(e / WINDUP_MS);
        } else if (e < WINDUP_MS + SPIN_MS) {
          pos = windTo + (spinEnd - windTo) * easeSpin((e - WINDUP_MS) / SPIN_MS);
        } else {
          const u = Math.min(1, (e - WINDUP_MS - SPIN_MS) / SETTLE_MS);
          pos = spinEnd + (finalPos - spinEnd) * easeInOutCubic(u);
          finished = u >= 1;
        }
      }
      const dt = Math.max(1, now - prevT);
      const pxPerMs = (Math.abs(pos - prevPos) * STEP) / dt;
      const strip = boxRef.current?.querySelector<HTMLElement>('.cs-strip');
      if (strip) strip.style.filter = pxPerMs > 0.4 ? `blur(${Math.min(3.4, pxPerMs * 0.5).toFixed(2)}px)` : 'none';
      viewRef.current = { pos, board, cyclic, win: null };
      paint();
      prevPos = pos;
      prevT = now;

      const card = Math.round(pos);
      if (card !== lastCard) {
        if (now - lastTick > 28) {
          hudSound.tick(false);
          lastTick = now;
        }
        lastCard = card;
      }

      if (!finished) {
        rafRef.current = requestAnimationFrame(frame);
        return;
      }
      skipRef.current = null;
      if (strip) strip.style.filter = 'none';
      viewRef.current = { pos: finalPos, board, cyclic, win: end };
      paint();
      const m = markerRef.current;
      if (m) {
        m.classList.remove('is-flash');
        void m.offsetWidth;
        m.classList.add('is-flash');
      }
      hudSound.win();
      const winner = board.at(target) ?? winnersRef.current?.[index] ?? '';
      setResults((prev) => [...prev, { name: winner, ticket: target, total, numbered: board.numbered }]);
      setPhase(index + 1 >= (winnersRef.current?.length ?? 1) ? 'done' : 'revealed');
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  const launch = (index: number) => {
    setPhase('waiting');
    void prepare(index).then(async ({ board, target }) => {
      if (!aliveRef.current) return;
      // Аватарки старта и финиша — заранее, чтобы не всплывали у линии
      const near: string[] = [];
      for (let v = 1; v <= HALF + 2; v++) {
        const n = board.at(v);
        if (n) near.push(n);
      }
      for (let v = target - HALF - 2; v <= target + HALF + 2; v++) {
        const n = v >= 1 && v <= board.total ? board.at(v) : null;
        if (n) near.push(n);
      }
      await waitForAvatars(near, 1500);
      if (aliveRef.current) spin(board, target, index);
    });
  };

  const start = () => {
    setConfirmEarly(false);
    // Сколько участников было в момент нажатия
    setFrozen(liveTotal || preview.total);
    startedAtRef.current = Date.now();
    launchedRef.current = false;
    setResults([]);
    setPhase('waiting');
    void onDrop().then((ok) => {
      if (!ok && aliveRef.current) setPhase('ready');
    });
  };

  // Сервер выбрал — первый кейс крутим сразу
  const winnersKey = winnerNicks?.join('|') ?? '';
  useEffect(() => {
    if (phase !== 'waiting' || !winnerNicks?.length || launchedRef.current) return;
    launchedRef.current = true;
    launch(0);
  }, [phase, winnersKey]);

  const busy = phase === 'waiting' || phase === 'spinning';
  const totalWinners = winnerNicks?.length ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const fmt = new Intl.NumberFormat(i18n.language);
  const isLive = phase === 'ready';
  const shownCount = isLive ? liveTotal || preview.total : frozen;
  const last = results[results.length - 1];
  const showReveal = !!last && (phase === 'revealed' || phase === 'done');
  const empty = isLive && liveTotal === 0 && preview.total === 0;
  const [resultOpen, setResultOpen] = useResultDelay(phase === 'done', 900);
  const metaOf = (r: Result) =>
    r.numbered ? t('hud.caseTicketOf', { n: fmt.format(r.ticket), total: fmt.format(r.total) }) : undefined;
  const placeOf = (i: number) => (totalWinners > 1 ? t('hud.resultPlace', { n: i + 1, total: totalWinners }) : undefined);

  return createPortal(
    <div className="hud-backdrop z-[90] !p-0 sm:!p-6" onClick={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || t('hud.caseTitle')}
        className="cs-screen hud-modal relative flex h-full w-full max-w-[1240px] flex-col overflow-hidden sm:h-auto sm:max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <DrawHead
          mode={t('hud.caseTitle')}
          icon={<DrawIcon kind="case" />}
          title={title}
          busy={busy}
          onClose={onClose}
          right={
            <DrawCount live={isLive} value={fmt.format(shownCount)} label={isLive ? t('hud.caseLive') : t('hud.caseLocked')} />
          }
        />

        <div className="cs-stage">
          <div ref={boxRef} className={`cs-track ${showFeed ? 'is-feed' : ''}`}>
            {showFeed && (
              <div className="cs-feed">
                {feed.map(({ name, ticket }, i) => {
                  const av = avatarOf(name);
                  const k = leftSlots - i;
                  return (
                    <div
                      key={name.toLowerCase()}
                      className="cs-card cs-feed-card"
                      style={{
                        width: CARD_W,
                        translate: `${boxW / 2 - CARD_W / 2 - k * STEP}px 0`,
                        opacity: k <= 0 ? 0 : 1,
                      }}
                    >
                      <span className="cs-num">{shown.numbered ? ticketLabel(ticket, shown.total) : ''}</span>
                      <span className="cs-pic">
                        {av ? (
                          <img className="cs-img" src={av} alt="" draggable={false} />
                        ) : (
                          <span className="cs-letter">{name.trim().charAt(0).toUpperCase()}</span>
                        )}
                      </span>
                      <span className="cs-name">{name}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="cs-strip">
              {Array.from({ length: SLOTS }, (_, s) => (
                <div
                  key={s}
                  ref={(el) => {
                    slotRefs.current[s] = el;
                  }}
                  className="cs-card"
                  style={{ width: CARD_W, visibility: 'hidden' }}
                >
                  <span className="cs-num" />
                  <span className="cs-pic">
                    <img className="cs-img" alt="" draggable={false} style={{ display: 'none' }} />
                    <span className="cs-letter" />
                  </span>
                  <span className="cs-name" />
                </div>
              ))}
            </div>
            <div className="cs-fade cs-fade-l" />
            <div className="cs-fade cs-fade-r" />
            <div ref={markerRef} className="cs-marker" />
            {empty && <div className="cs-empty hud-label">{t('hud.caseEmpty')}</div>}
          </div>
        </div>

        {showReveal && last && (
          <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-5 sm:px-6">
            <div key={results.length} className="pt-1">
              <WinnerReveal name={last.name} avatar={avatarOf(last.name)} meta={metaOf(last)} place={placeOf(results.length - 1)} />
            </div>
            {results.length > 1 && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {results.slice(0, -1).map((r, i) => (
                  <span key={`${r.name}-${i}`} className="cs-chip">
                    {i + 1}. {r.name}
                    {r.numbered ? ` · ${ticketLabel(r.ticket, r.total)}` : ''}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <footer className="cs-foot">
          {phase === 'ready' || phase === 'revealed' ? (
            <SpinSecondsField storageKey={SPIN_KEY} fallback={7} label={t('hud.caseTime')} disabled={busy} onChange={setSpinSec} />
          ) : (
            <span className="hud-label">
              {phase === 'waiting' ? t('hud.casePicking') : phase === 'spinning' ? t('hud.caseSpinning') : ''}
            </span>
          )}
          <div className="ml-auto flex items-center gap-2">
            {phase === 'done' ? (
              <>
                <button type="button" onClick={() => setResultOpen(true)} className="hud-btn hud-btn-ghost h-14 px-6 text-[16px]">
                  {t('hud.resultShow')}
                </button>
                <button type="button" onClick={onDone} className="hud-btn h-14 px-10 text-[20px]">
                  {doneLabel}
                </button>
              </>
            ) : phase === 'spinning' ? (
              <button type="button" onClick={() => skipRef.current?.()} className="hud-btn hud-btn-ghost h-12 px-6 text-[15px]">
                {t('hud.caseSkip')}
              </button>
            ) : phase === 'revealed' ? (
              <button
                type="button"
                onClick={() => {
                  hudSound.click();
                  launch(results.length);
                }}
                className="hud-btn h-14 px-10 text-[20px]"
              >
                {t('hud.caseNext', { n: results.length + 1, total: totalWinners })}
              </button>
            ) : confirmEarly ? (
              <>
                <p className="max-w-[260px] text-[13px] text-haze">{t('hud.plinkoEarly')}</p>
                <button type="button" onClick={() => setConfirmEarly(false)} className="hud-btn hud-btn-ghost h-12 px-4 text-[15px]">
                  {t('common.cancel')}
                </button>
                <button type="button" onClick={start} className="hud-btn h-12 px-6 text-[16px]">
                  {t('hud.caseOpen')}
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy || empty}
                onClick={() => {
                  hudSound.click();
                  if (timerRunning) setConfirmEarly(true);
                  else start();
                }}
                className="hud-btn h-14 px-12 text-[20px]"
              >
                {phase === 'waiting' ? t('hud.casePicking') : t('hud.caseOpen')}
              </button>
            )}
          </div>
        </footer>

        {resultOpen && (
          <DrawResult
            mode={t('hud.caseTitle')}
            icon={<DrawIcon kind="case" />}
            winners={results.map((r) => ({ name: r.name, avatar: avatarOf(r.name), meta: metaOf(r) }))}
            extra={frozen > 0 ? t('hud.resultAmong', { n: fmt.format(frozen) }) : undefined}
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
