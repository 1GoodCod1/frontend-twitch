import { useState, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useAuctionStore } from '../../store/auctionStore';
import { lotsWord } from './lotsWord';
import { IconCheck, IconPause, IconPlay, IconReset, IconShield, IconVolumeOff, IconVolumeOn } from './auctionIcons';

const STATUS_DOT: Record<string, string> = {
  running: 'bg-mint animate-pulse',
  paused: 'bg-amber-400',
  finished: 'bg-rose',
  idle: 'bg-shade/50',
};

/**
 * Верхняя полоса аукциона на всю ширину:
 * название и статус · таймер с управлением · банк · действия (интеграции).
 */
export function AuctionHeader({ title, actions }: { title: ReactNode; actions?: ReactNode }) {
  const { t, i18n } = useTranslation();
  const timerSeconds = useAuctionStore((s) => s.timerSeconds);
  const status = useAuctionStore((s) => s.status);
  const antiSnipe = useAuctionStore((s) => s.antiSnipe);
  const lots = useAuctionStore((s) => s.lots);
  const soundEnabled = useAuctionStore((s) => s.soundEnabled);
  const currency = useAuctionStore((s) => s.currency);

  const startTimer = useAuctionStore((s) => s.startTimer);
  const pauseTimer = useAuctionStore((s) => s.pauseTimer);
  const resetTimer = useAuctionStore((s) => s.resetTimer);
  const adjustTimer = useAuctionStore((s) => s.adjustTimer);
  const setTimerSeconds = useAuctionStore((s) => s.setTimerSeconds);
  const toggleAntiSnipe = useAuctionStore((s) => s.toggleAntiSnipe);
  const setSoundEnabled = useAuctionStore((s) => s.setSoundEnabled);
  const tickTimer = useAuctionStore((s) => s.tickTimer);

  const [isEditingTime, setIsEditingTime] = useState(false);
  const [inputTime, setInputTime] = useState('');

  useEffect(() => {
    if (status !== 'running') return;
    const interval = setInterval(() => {
      tickTimer();
    }, 1000);
    return () => clearInterval(interval);
  }, [status, tickTimer]);

  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const totalBank = lots.reduce((sum, l) => sum + l.amount, 0);
  const isUrgent = status === 'running' && timerSeconds <= 15;

  const handleStartEditTime = () => {
    setInputTime(formattedTime);
    setIsEditingTime(true);
  };

  const handleSaveTime = () => {
    setIsEditingTime(false);
    const trimmed = inputTime.trim();
    if (!trimmed) return;

    let totalSeconds: number;
    if (trimmed.includes(':')) {
      const parts = trimmed.split(':');
      const min = parseInt(parts[0], 10) || 0;
      const sec = parseInt(parts[1], 10) || 0;
      totalSeconds = Math.max(1, min * 60 + sec);
    } else {
      const num = parseInt(trimmed, 10);
      if (isNaN(num) || num <= 0) return;
      totalSeconds = num <= 60 ? num * 60 : num;
    }

    setTimerSeconds(totalSeconds);
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    toast.success(`Время установлено: ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
  };

  const statusText =
    status === 'running'
      ? t('auction.statusRunning')
      : status === 'paused'
        ? t('auction.statusPaused')
        : status === 'finished'
          ? t('auction.statusFinished')
          : t('auction.statusIdle');

  const trayBtn = 'grid h-9 place-items-center rounded-lg transition-colors active:scale-95';

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-[var(--hud-bg-solid)] px-4 py-3 sm:px-5 lg:flex-row lg:items-center lg:gap-5">
      <div className="min-w-0 lg:w-56 xl:w-64">
        {title}
        <span className="mt-0.5 flex items-center gap-2 text-[12px] font-medium text-haze">
          <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status] ?? STATUS_DOT.idle}`} aria-hidden />
          {statusText}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        {isEditingTime ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={inputTime}
              onChange={(e) => setInputTime(e.target.value)}
              onBlur={handleSaveTime}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveTime();
                if (e.key === 'Escape') setIsEditingTime(false);
              }}
              placeholder="05:00"
              autoFocus
              className="h-11 w-32 rounded-xl bg-[var(--hud-bg-3)] px-3 text-center font-num text-2xl font-black leading-none text-mist outline-none ring-1 ring-[var(--color-kick)]"
            />
            <button
              type="button"
              onClick={handleSaveTime}
              className="grid h-11 w-11 place-items-center rounded-xl bg-kick text-[var(--stv-on-accent)]"
            >
              <IconCheck className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleStartEditTime}
            className={`rounded-xl px-1 font-num text-[2.6rem] font-black leading-none tracking-tight tabular-nums transition-colors hover:text-peach sm:text-[2.85rem] ${
              isUrgent ? 'text-rose' : 'text-mist'
            }`}
            title="Нажмите, чтобы ввести время (например 10:00 или 15)"
          >
            {formattedTime}
          </button>
        )}

        <div className="flex h-11 items-center gap-0.5 rounded-xl bg-[var(--hud-bg-3)] p-1">
          {status === 'running' ? (
            <button
              type="button"
              onClick={pauseTimer}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-white/[0.08] px-3 text-[13px] font-bold text-mist transition-colors hover:bg-white/[0.12] active:scale-95"
            >
              <IconPause className="h-3.5 w-3.5" />
              {t('auction.pause')}
            </button>
          ) : (
            <button
              type="button"
              onClick={startTimer}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-kick px-3 text-[13px] font-bold text-[var(--stv-on-accent)] transition-colors active:scale-95"
            >
              <IconPlay className="h-3.5 w-3.5" />
              {status === 'paused' ? t('auction.resume') : t('auction.start')}
            </button>
          )}
          <button
            type="button"
            onClick={resetTimer}
            className={`${trayBtn} w-9 text-haze hover:bg-white/[0.06] hover:text-mist`}
            title={t('auction.resetTimer')}
          >
            <IconReset />
          </button>
          <span className="mx-1 h-5 w-px bg-white/10" aria-hidden />
          {[
            [30, '+30s'],
            [60, '+1m'],
            [300, '+5m'],
          ].map(([sec, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => adjustTimer(sec as number)}
              className="h-9 rounded-lg px-2.5 font-num text-[13px] font-bold text-haze transition-colors hover:bg-white/[0.06] hover:text-mist active:scale-95"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex h-11 items-center gap-0.5 rounded-xl bg-[var(--hud-bg-3)] p-1">
          <button
            type="button"
            onClick={toggleAntiSnipe}
            className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-bold transition-colors active:scale-95 ${
              antiSnipe ? 'bg-mint/15 text-mint' : 'text-shade hover:bg-white/[0.06] hover:text-mist'
            }`}
            title={t('auction.antiSnipeTooltip')}
          >
            <IconShield />
            {t('auction.antiSnipe')}
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`${trayBtn} w-9 ${soundEnabled ? 'text-peach' : 'text-shade hover:bg-white/[0.06] hover:text-mist'}`}
            title={soundEnabled ? t('auction.soundOn') : t('auction.soundOff')}
          >
            {soundEnabled ? <IconVolumeOn /> : <IconVolumeOff />}
          </button>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-shade">{t('auction.totalBank')}</span>
        <div className="flex items-baseline gap-3">
          <span className="font-num text-[1.85rem] font-black leading-none tracking-tight text-mist">
            {totalBank.toLocaleString()}
            <span className="ml-1.5 text-base font-bold text-peach">{currency}</span>
          </span>
          <span className="h-3.5 w-px translate-y-px bg-white/15" aria-hidden />
          <span className="font-num text-sm font-semibold text-haze">
            {lots.length} {lotsWord(lots.length, i18n.language)}
          </span>
        </div>
        {actions}
      </div>
    </section>
  );
}
