import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { publicApi } from '../../api/public.api';
import type { PublicParticipant } from '../../hooks/usePublicGiveawaySocket';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import { PublicWinnerDialog } from './PublicWinnerDialog';
import { SparkIcon } from './PublicGiveawayIcons';
import { btnGhost, btnPrimary } from './publicGiveawayUi';
import WinnerModalTimer from '../WinnerModalTimer';

interface CaseReelDrawModalProps {
  giveawayId?: string;
  winners: PublicGiveawayWinner[] | null;
  drawState: PublicGiveawayDrawState | null;
  participants: PublicParticipant[];
  participantCount: number;
  busy: boolean;
  onSpin: () => void;
  onClose: () => void;
}

// CS2 редкости
const RARITIES = [
  { name: 'mil-spec', color: '#4b69ff', border: 'border-[#4b69ff]/50', glow: 'rgba(75, 105, 255, 0.35)', bar: 'from-[#4b69ff] to-[#2542e0]', weapon: 'weapon_glock.png' },
  { name: 'restricted', color: '#8847ff', border: 'border-[#8847ff]/50', glow: 'rgba(136, 71, 255, 0.35)', bar: 'from-[#8847ff] to-[#5a1ecf]', weapon: 'weapon_usp_silencer.png' },
  { name: 'classified', color: '#d32ce6', border: 'border-[#d32ce6]/50', glow: 'rgba(211, 44, 230, 0.35)', bar: 'from-[#d32ce6] to-[#9712a8]', weapon: 'weapon_deagle.png' },
  { name: 'covert', color: '#eb4b4b', border: 'border-[#eb4b4b]/60', glow: 'rgba(235, 75, 75, 0.45)', bar: 'from-[#eb4b4b] to-[#b32222]', weapon: 'weapon_ak47.png' },
  { name: 'special', color: '#ffd700', border: 'border-[#ffd700]/70', glow: 'rgba(255, 215, 0, 0.55)', bar: 'from-[#ffd700] to-[#e69500]', weapon: 'weapon_knife.png' },
] as const;

const CARD_WIDTH = 168;
const CARD_GAP = 12;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const TOTAL_CARDS = 75;
const WINNER_INDEX = 52; // индекс победной карточки в ленте

// Синтезатор звуков CS2 через Web Audio API (без внешних файлов)
class CS2SoundFX {
  private ctx: AudioContext | null = null;

  private init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  playTick() {
    try {
      this.init();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1100, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(320, this.ctx.currentTime + 0.025);
      gain.gain.setValueAtTime(0.09, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.025);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.025);
    } catch {
      // ignore
    }
  }

  playWin() {
    try {
      this.init();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.12, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.45);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.45);
      });
    } catch {
      // ignore
    }
  }
}

interface ReelItem {
  id: string;
  username: string;
  twitchUserId: string;
  avatarUrl?: string;
  rarity: (typeof RARITIES)[number];
}

export function CaseReelDrawModal({
  giveawayId,
  winners,
  drawState,
  participants,
  participantCount,
  busy,
  onSpin,
  onClose,
}: CaseReelDrawModalProps) {
  const { t, i18n } = useTranslation();
  const soundFX = useMemo(() => new CS2SoundFX(), []);

  const [isSpinning, setIsSpinning] = useState(false);
  const [hasLanded, setHasLanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [needleKick, setNeedleKick] = useState(false);
  const [winnerAvatar, setWinnerAvatar] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rafId = useRef(0);
  const currentOffsetRef = useRef(0);
  const targetOffsetRef = useRef(0);
  const startTimeRef = useRef(0);
  const lastCardUnderNeedle = useRef(-1);

  const revealed = !!winners?.length;
  const primaryWinner = winners?.[0];

  // Подгрузка аватарки победителя
  useEffect(() => {
    let cancelled = false;
    if (!primaryWinner) {
      setWinnerAvatar(null);
      return;
    }
    const load = async () => {
      if (primaryWinner.twitchUserId) {
        try {
          const stats = await publicApi.getTwitchUserStats(primaryWinner.twitchUserId);
          if (!cancelled && stats?.avatar) {
            setWinnerAvatar(stats.avatar);
            return;
          }
        } catch {
          // ignore
        }
      }
      if (primaryWinner.username) {
        try {
          const user = await publicApi.findTwitchUser(primaryWinner.username);
          if (!cancelled && user?.profile_image_url) {
            setWinnerAvatar(user.profile_image_url);
            return;
          }
        } catch {
          // ignore
        }
      }
      if (!cancelled) setWinnerAvatar(null);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [primaryWinner?.twitchUserId, primaryWinner?.username]);

  // Генерация карточек для ленты на основе живого пула участников
  const reelCards = useMemo<ReelItem[]>(() => {
    const pool = participants.length > 0 ? participants : [{ twitchUserId: '1', username: 'Участник' }];
    const items: ReelItem[] = [];

    for (let i = 0; i < TOTAL_CARDS; i++) {
      if (i === WINNER_INDEX && primaryWinner) {
        items.push({
          id: `winner-${primaryWinner.username}-${i}`,
          username: primaryWinner.username,
          twitchUserId: primaryWinner.twitchUserId,
          avatarUrl: winnerAvatar || undefined,
          rarity: RARITIES[4], // Особый золотой нож / тайное для победителя
        });
      } else {
        const participant = pool[i % pool.length];
        const rarityIdx = (i * 7 + 3) % (RARITIES.length - 1);
        items.push({
          id: `card-${i}-${participant.username}`,
          username: participant.username,
          twitchUserId: participant.twitchUserId,
          rarity: RARITIES[rarityIdx],
        });
      }
    }
    return items;
  }, [participants, primaryWinner, winnerAvatar]);

  // Запуск физической анимации прокрутки при получении победителя или клике
  const startReelAnimation = () => {
    if (!containerRef.current || isSpinning) return;
    setIsSpinning(true);
    setHasLanded(false);
    setIsMinimized(false);

    const containerWidth = containerRef.current.clientWidth || 1000;
    const centerPoint = containerWidth / 2;
    const winningCardCenter = WINNER_INDEX * CARD_STEP + CARD_WIDTH / 2;

    // Реалистичный случайный сдвиг внутри победной карточки (CS2 jitter)
    const jitter = (Math.random() - 0.5) * (CARD_WIDTH * 0.65);
    const targetX = winningCardCenter - centerPoint + jitter;
    targetOffsetRef.current = targetX;

    const startX = currentOffsetRef.current % (CARD_STEP * 15);
    currentOffsetRef.current = startX;
    startTimeRef.current = performance.now();
    const duration = 5400; // 5.4 секунды честного замедления CS2

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const progress = Math.min(1, elapsed / duration);

      // Фирменная кривая замедления кейса CS2 (экспоненциальный спад скорости)
      const ease = 1 - Math.pow(1 - progress, 4.3);
      const currentX = startX + (targetX - startX) * ease;
      currentOffsetRef.current = currentX;

      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-currentX}px, 0, 0)`;
      }

      // Звуковой щелчок при прохождении каждой карточки под центральной иглой
      const currentCardIdx = Math.floor((currentX + centerPoint) / CARD_STEP);
      if (currentCardIdx !== lastCardUnderNeedle.current) {
        lastCardUnderNeedle.current = currentCardIdx;
        soundFX.playTick();
        setNeedleKick(true);
        setTimeout(() => setNeedleKick(false), 45);
      }

      if (progress < 1) {
        rafId.current = requestAnimationFrame(tick);
      } else {
        setIsSpinning(false);
        setHasLanded(true);
        soundFX.playWin();
      }
    };

    if (rafId.current) cancelAnimationFrame(rafId.current);
    rafId.current = requestAnimationFrame(tick);
  };

  // Когда стример жмёт "Крутить"
  const handleStartSpin = () => {
    if (busy || isSpinning) return;
    onSpin();
  };

  // Автоматический старт прокрутки как только сервер вернул победителя
  const prevWinnerUser = useRef<string | null>(null);
  useEffect(() => {
    if (primaryWinner?.username && primaryWinner.username !== prevWinnerUser.current) {
      prevWinnerUser.current = primaryWinner.username;
      startReelAnimation();
    }
  }, [primaryWinner?.username]);

  useEffect(() => {
    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, []);

  const countLabel = new Intl.NumberFormat(i18n.language).format(participantCount);
  const wonAtIso = drawState ? new Date(drawState.wonAt).toISOString() : null;
  const respondedAtIso = drawState?.respondedAt ? new Date(drawState.respondedAt).toISOString() : null;

  return createPortal(
    <div className="vl fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden select-none bg-[#121316]">
      {/* Затемняющий оверлей при раскрытой главной модалке победы */}
      {revealed && hasLanded && !isMinimized && (
        <div
          className="absolute inset-0 z-40 bg-black/65 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsMinimized(true)}
          title="Нажмите, чтобы посмотреть ленту"
        />
      )}

      {/* Верхняя шапка */}
      <div className="relative z-30 flex items-center justify-between gap-4 p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <p className="flex items-center gap-2 rounded-lg border border-line-soft bg-plum/90 px-4 py-2 font-num text-xs font-bold uppercase tracking-wider text-mist shadow-2xl backdrop-blur-md">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isSpinning
                  ? 'bg-amber-400 animate-ping'
                  : hasLanded
                    ? 'bg-emerald-400'
                    : 'bg-peach animate-pulse'
              }`}
            />
            <span>
              {isSpinning
                ? 'Крутим ленту CS2…'
                : hasLanded
                  ? 'Победитель определён!'
                  : busy
                    ? 'Связь с сервером…'
                    : 'Лента готова к запуску'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Счётчик участников, динамически обновляющийся в реальном времени */}
          <p className="flex items-center gap-1.5 rounded-lg border border-line-soft bg-plum/90 px-4 py-2 font-num text-xs font-bold tabular-nums text-mist shadow-2xl backdrop-blur-md">
            <span className="text-shade">Всего участников:</span>
            <span className="text-peach">{countLabel}</span>
          </p>

          <button
            type="button"
            disabled={isSpinning}
            onClick={onClose}
            className={`${btnGhost} rounded-lg border border-line-soft bg-plum/90 px-4 py-2 text-xs font-semibold backdrop-blur-md hover:border-rose/50 hover:bg-rose/10 hover:text-rose disabled:opacity-40`}
          >
            {t('common.close')}
          </button>
        </div>
      </div>

      {/* ================= ЦЕНТРАЛЬНАЯ ЛЕНТА CS2 ================= */}
      <div className="relative my-auto flex w-full flex-col items-center justify-center py-6">
        {/* Индикатор CS2: Верхняя золотая стрелка */}
        <div className="relative z-30 flex flex-col items-center">
          <div
            className={`transition-transform duration-75 ${needleKick ? '-translate-y-1 scale-110' : 'translate-y-0'}`}
          >
            <svg width="28" height="22" viewBox="0 0 28 22" fill="none" className="drop-shadow-[0_0_12px_rgba(255,166,92,0.8)]">
              <path d="M14 22 L2 2 C1 0.5 2 0 3.5 0 L24.5 0 C26 0 27 0.5 26 2 Z" fill="#FFA65C" />
              <path d="M14 18 L6 2 L22 2 Z" fill="#FFF" />
            </svg>
          </div>
        </div>

        {/* Контейнер ленты с направляющими рельсами */}
        <div
          ref={containerRef}
          className="relative h-[250px] w-full max-w-7xl overflow-hidden border-y border-line-soft/80 bg-gradient-to-b from-[#18191f] via-[#14151a] to-[#18191f] shadow-[0_30px_90px_rgba(0,0,0,0.9)]"
        >
          {/* Вертикальная центральная линия лазера */}
          <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-[2px] -translate-x-1/2 bg-gradient-to-b from-[#FFA65C] via-white to-[#FFA65C] opacity-80 shadow-[0_0_14px_rgba(255,166,92,1)]" />

          {/* Затемнение по левому и правому краям для кинематографичного фейда */}
          <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-32 bg-gradient-to-r from-[#121316] via-[#121316]/80 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-32 bg-gradient-to-l from-[#121316] via-[#121316]/80 to-transparent" />

          {/* Бегущий трек с карточками участников */}
          <div
            ref={trackRef}
            className="flex h-full items-center pl-[50%] will-change-transform"
            style={{ transform: `translate3d(${-currentOffsetRef.current}px, 0, 0)` }}
          >
            {reelCards.map((card, idx) => {
              const isWinnerCard = hasLanded && idx === WINNER_INDEX;
              return (
                <div
                  key={card.id}
                  className={`group relative flex h-[210px] w-[168px] shrink-0 flex-col justify-between overflow-hidden rounded-lg border bg-gradient-to-b from-[#22242c] via-[#17181e] to-[#121316] p-3 shadow-lg transition-all duration-300 ${
                    isWinnerCard
                      ? 'scale-105 border-amber-400 shadow-[0_0_35px_rgba(255,166,92,0.8)] ring-2 ring-amber-300'
                      : card.rarity.border
                  }`}
                  style={{ marginRight: `${CARD_GAP}px` }}
                >
                  {/* Верхняя цветная полоса редкости CS2 */}
                  <div
                    className={`h-1.5 w-full rounded-full bg-gradient-to-r ${card.rarity.bar} shadow-sm`}
                  />

                  {/* Фоновый силуэт оружия CS2 для антуража */}
                  <img
                    src={`/cs2/weapons/${card.rarity.weapon}`}
                    alt="weapon"
                    className="pointer-events-none absolute inset-x-0 bottom-6 mx-auto h-20 w-36 object-contain opacity-15 grayscale filter transition-opacity group-hover:opacity-25"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />

                  {/* Аватар участника */}
                  <div className="relative z-10 mx-auto mt-2 flex flex-col items-center">
                    {card.avatarUrl ? (
                      <img
                        src={getTwitchAvatarUrl(card.avatarUrl, 70)}
                        alt={card.username}
                        className="h-16 w-16 rounded-lg object-cover ring-2 ring-line-soft shadow-md bg-elevated"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <span
                        className="grid h-16 w-16 place-items-center rounded-lg font-num text-xl font-bold text-dusk ring-2 ring-line-soft"
                        style={avatarStyle(card.username)}
                      >
                        {initialOf(card.username)}
                      </span>
                    )}

                    {/* Никнейм участника */}
                    <span className="vl-display mt-2.5 max-w-[140px] truncate text-center text-sm font-extrabold text-mist">
                      {card.username}
                    </span>
                  </div>

                  {/* Нижняя полоса редкости с названием тира */}
                  <div className="relative z-10 flex items-center justify-between border-t border-line/40 pt-1.5">
                    <span
                      className="font-num text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: card.rarity.color }}
                    >
                      {card.rarity.name}
                    </span>
                    <span className="font-num text-[10px] text-shade">#{idx + 1}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Индикатор CS2: Нижняя золотая стрелка */}
        <div className="relative z-30 flex flex-col items-center">
          <div
            className={`transition-transform duration-75 ${needleKick ? 'translate-y-1 scale-110' : 'translate-y-0'}`}
          >
            <svg width="28" height="22" viewBox="0 0 28 22" fill="none" className="drop-shadow-[0_0_12px_rgba(255,166,92,0.8)]">
              <path d="M14 0 L2 20 C1 21.5 2 22 3.5 22 L24.5 22 C26 22 27 21.5 26 20 Z" fill="#FFA65C" />
              <path d="M14 4 L6 20 L22 20 Z" fill="#FFF" />
            </svg>
          </div>
        </div>
      </div>

      {/* Нижняя панель действий */}
      <div className="relative z-30 flex items-center justify-center p-6">
        {!revealed || !hasLanded ? (
          <button
            type="button"
            disabled={busy || isSpinning}
            onClick={handleStartSpin}
            className={`${btnPrimary} h-14 min-w-[280px] px-8 text-base font-extrabold tracking-wide uppercase shadow-[0_8px_30px_rgba(255,138,51,0.4)] transition-all hover:scale-105 active:scale-95 disabled:opacity-50`}
          >
            <SparkIcon className={`h-5 w-5 ${isSpinning ? 'animate-spin' : ''}`} />
            <span>{isSpinning ? 'Крутим…' : busy ? 'Ожидание…' : 'Крутить ленту CS2'}</span>
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busy || isSpinning}
              onClick={handleStartSpin}
              className={`${btnPrimary} h-12 px-6 text-sm font-bold shadow-lg`}
            >
              Крутить ещё раз
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              className="h-12 rounded-lg border border-line-soft bg-plum/90 px-6 text-sm font-bold text-mist backdrop-blur-md hover:border-peach/60 hover:text-peach"
            >
              Открыть карточку
            </button>
          </div>
        )}
      </div>

      {/* Полноэкранный диалог победителя (раскрывается после остановки) */}
      {revealed && hasLanded && !isMinimized && (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <PublicWinnerDialog
            giveawayId={giveawayId}
            winners={winners}
            drawState={drawState}
            busy={busy || isSpinning}
            onReroll={handleStartSpin}
            onClose={onClose}
            onToggleGrid={() => setIsMinimized(true)}
          />
        </div>
      )}

      {/* Свёрнутый виджет внизу экрана */}
      {revealed && hasLanded && isMinimized && primaryWinner && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div className="pubg-pop pointer-events-auto flex items-center gap-4 rounded-xl border border-line-soft bg-plum/95 p-3 sm:px-5 sm:py-3.5 shadow-[0_24px_70px_-15px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            {winnerAvatar ? (
              <img
                src={getTwitchAvatarUrl(winnerAvatar, 70) || winnerAvatar}
                alt={primaryWinner.username}
                className="h-12 w-12 shrink-0 rounded-lg object-cover ring-2 ring-peach/60 shadow-md bg-elevated"
              />
            ) : (
              <span
                className="grid h-12 w-12 shrink-0 place-items-center rounded-lg font-num text-base font-bold text-dusk ring-2 ring-peach/50"
                style={avatarStyle(primaryWinner.username)}
              >
                {initialOf(primaryWinner.username)}
              </span>
            )}
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-2.5">
                <span className="font-num text-[11px] font-bold uppercase tracking-[0.16em] text-peach">
                  {t('publicGiveaway.winnerTitle')}
                </span>
                {drawState && (
                  <WinnerModalTimer
                    wonAt={wonAtIso}
                    responseMessage={drawState.responseMessage}
                    respondedAt={respondedAtIso}
                    active={revealed && !drawState.responseMessage && !drawState.respondedAt}
                    tone="soft"
                  />
                )}
              </div>
              <span className="vl-display block truncate text-lg font-extrabold text-mist">
                {primaryWinner.username}
              </span>
            </div>
            <div className="flex items-center gap-2 border-l border-line pl-4">
              <button
                type="button"
                onClick={() => setIsMinimized(false)}
                className={`${btnPrimary} h-10 px-5 text-xs font-bold`}
              >
                Развернуть
              </button>
              <button
                type="button"
                onClick={onClose}
                className="grid h-10 w-10 place-items-center rounded-lg border border-line-soft bg-dusk/70 text-shade transition-colors hover:border-rose/50 hover:bg-rose/10 hover:text-rose"
                title={t('common.close')}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}