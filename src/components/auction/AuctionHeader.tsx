import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { useAuctionStore } from '../../store/auctionStore';
import {
  IconCheck,
  IconPause,
  IconPencil,
  IconPlay,
  IconReset,
  IconShield,
  IconVolumeOff,
  IconVolumeOn,
} from './auctionIcons';

export function AuctionHeader() {
  const { t } = useTranslation();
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

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-mist/[0.08] bg-plum/65 p-5">
      {/* Верхняя строка: Таймер слева + Банк справа */}
      <div className="flex items-center justify-between gap-4">
        {/* Таймер + Статус */}
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            {isEditingTime ? (
              <div className="flex items-center gap-2">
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
                  className="w-36 rounded-2xl border border-peach/50 bg-dusk/90 px-3 py-1 font-num text-4xl font-black text-peach outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveTime}
                  className="rounded-xl bg-peach px-3 py-2 text-xs font-bold text-dusk hover:bg-peach/90 shadow-md shadow-peach/20"
                >
                  <IconCheck className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div
                onClick={handleStartEditTime}
                className="group flex items-baseline gap-2.5 cursor-pointer select-none rounded-xl py-0.5 transition-opacity hover:opacity-90"
                title="Нажмите, чтобы ввести время вручную (например 10:00 или 15)"
              >
                <span
                  className={`font-num text-[3.2rem] sm:text-[3.8rem] font-black leading-none tracking-tight ${
                    isUrgent
                      ? 'animate-pulse text-rose drop-shadow-[0_0_12px_rgba(251,113,133,0.5)]'
                      : status === 'running'
                      ? 'text-mist'
                      : 'text-mist/90'
                  }`}
                >
                  {formattedTime}
                </span>
                <span className="text-shade opacity-0 transition-opacity group-hover:opacity-100">
                  <IconPencil />
                </span>
              </div>
            )}
          </div>

          {/* Индикатор статуса */}
          <div className="mt-1 flex items-center gap-1.5 font-num text-[11px] font-bold uppercase tracking-wider">
            <span
              className={`h-2 w-2 rounded-full ${
                status === 'running'
                  ? 'bg-mint animate-pulse'
                  : status === 'paused'
                  ? 'bg-amber-400'
                  : status === 'finished'
                  ? 'bg-rose'
                  : 'bg-shade/40'
              }`}
            />
            <span className="text-shade">
              {status === 'running'
                ? 'Идёт аукцион'
                : status === 'paused'
                ? 'На паузе'
                : status === 'finished'
                ? 'Завершён'
                : 'Готов к старту'}
            </span>
          </div>
        </div>

        {/* Общий банк */}
        <div className="flex flex-col items-end text-right">
          <span className="font-num text-[10px] font-bold uppercase tracking-wider text-shade">
            {t('auction.totalBank')}
          </span>
          <div className="mt-0.5 font-num text-2xl sm:text-3xl font-black text-peach tracking-tight drop-shadow-sm">
            {totalBank.toLocaleString()}{' '}
            <span className="text-sm font-bold text-peach/70">{currency}</span>
          </div>
          <span className="mt-0.5 rounded-md bg-dusk/60 px-2 py-0.5 font-num text-[10px] font-semibold text-shade">
            {lots.length} лотов в игре
          </span>
        </div>
      </div>

      {/* Нижняя панель: Кнопки управления временем + быстрые прибавки + звук */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-mist/[0.06] pt-3.5">
        {/* Кнопка Старт/Пауза + Сброс */}
        <div className="flex items-center gap-1.5">
          {status === 'running' ? (
            <button
              type="button"
              onClick={pauseTimer}
              className="flex items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-400/15 px-5 py-2.5 text-xs sm:text-sm font-bold text-amber-300 hover:bg-amber-400/25 active:scale-95 transition-all shadow-sm"
            >
              <IconPause className="h-3.5 w-3.5" />
              <span>{t('auction.pause')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={startTimer}
              className="vl-hover flex items-center gap-2 rounded-2xl bg-gradient-to-b from-[#22c55e] to-[#16a34a] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-mint/25 hover:from-[#2ade74] hover:to-[#1ea750] hover:shadow-mint/40 active:scale-95 transition-all"
            >
              <IconPlay className="h-3.5 w-3.5" />
              <span>{status === 'paused' ? t('auction.resume') : t('auction.start')}</span>
            </button>
          )}

          <button
            type="button"
            onClick={resetTimer}
            className="grid h-10 w-10 place-items-center rounded-2xl border border-mist/[0.08] bg-dusk/70 text-shade hover:border-mist/20 hover:text-mist active:scale-95 transition-all"
            title={t('auction.resetTimer')}
          >
            <IconReset />
          </button>
        </div>

        {/* Быстрые прибавки времени: группа кнопок */}
        <div className="flex items-center rounded-2xl border border-mist/[0.08] bg-dusk/70 p-1">
          <button
            type="button"
            onClick={() => adjustTimer(30)}
            className="rounded-xl px-2.5 py-1.5 font-num text-xs font-bold text-haze hover:bg-plum hover:text-mist active:scale-95 transition-all"
          >
            +30s
          </button>
          <button
            type="button"
            onClick={() => adjustTimer(60)}
            className="rounded-xl px-2.5 py-1.5 font-num text-xs font-bold text-haze hover:bg-plum hover:text-mist active:scale-95 transition-all"
          >
            +1m
          </button>
          <button
            type="button"
            onClick={() => adjustTimer(300)}
            className="rounded-xl px-2.5 py-1.5 font-num text-xs font-bold text-haze hover:bg-plum hover:text-mist active:scale-95 transition-all"
          >
            +5m
          </button>
        </div>

        {/* Правая часть: Антиснайп и Звук */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleAntiSnipe}
            className={`flex items-center gap-1.5 rounded-2xl border px-3 py-2 font-num text-xs font-bold transition-all active:scale-95 ${
              antiSnipe
                ? 'border-mint/40 bg-mint/10 text-mint shadow-sm shadow-mint/10'
                : 'border-mist/[0.08] bg-dusk/70 text-shade hover:text-mist'
            }`}
            title={t('auction.antiSnipeTooltip')}
          >
            <IconShield className={antiSnipe ? 'text-mint' : 'text-shade'} />
            <span>+30s</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`grid h-10 w-10 place-items-center rounded-2xl border transition-all active:scale-95 ${
              soundEnabled
                ? 'border-peach/30 bg-peach/10 text-peach'
                : 'border-mist/[0.08] bg-dusk/70 text-shade hover:text-mist'
            }`}
            title={soundEnabled ? t('auction.soundOn') : t('auction.soundOff')}
          >
            {soundEnabled ? <IconVolumeOn /> : <IconVolumeOff />}
          </button>
        </div>
      </div>
    </div>
  );
}
