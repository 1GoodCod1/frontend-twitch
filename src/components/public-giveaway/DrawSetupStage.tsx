import type { RefObject, SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { EntryMode } from '../../types/public-giveaway';
import { clampPublicWinnersCount } from '../../utils/publicGiveawayForm';
import { DrumWheel } from './DrumWheel';
import { BoltIcon } from './PublicGiveawayIcons';
import { btnPrimary } from './publicGiveawayUi';

interface DrawSetupStageProps {
  channel: string;
  onChannelChange: (value: string) => void;
  entryMode: EntryMode;
  onEntryModeChange: (mode: EntryMode) => void;
  keyword: string;
  onKeywordChange: (value: string) => void;
  keyword2: string;
  onKeyword2Change: (value: string) => void;
  doubleMode: boolean;
  onDoubleModeChange: (value: boolean) => void;
  durationMin: string;
  onDurationMinChange: (value: string) => void;
  winnersCount: number;
  onWinnersCountChange: (value: number) => void;
  isStarting: boolean;
  onSubmit: (e: SubmitEvent<HTMLFormElement>) => void;
  honeypotRef?: RefObject<HTMLInputElement | null>;
}

const TIMER_PRESETS = ['', '1', '3', '5', '10'] as const;

const inputBox =
  'stv-field flex h-11 items-center gap-2 rounded-lg border border-line/80 bg-veil/70 px-4 transition-colors focus-within:border-kick';
const inputEl = 'min-w-0 flex-1 bg-transparent font-ui text-base font-semibold text-mist outline-none placeholder:text-shade';
const segWrap = 'grid gap-1 rounded-lg border border-line bg-veil p-1';
const segBtn = (on: boolean) =>
  `rounded-md px-3 py-2 text-[13px] font-semibold transition-colors ${
    on ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
  }`;

function Step({ n, label, htmlFor, children }: { n: string; label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-3.5 border-t border-line/70 px-5 py-3.5 sm:px-6">
      <span className="grid h-7 w-7 place-items-center rounded-full border border-line bg-veil font-num text-[11px] font-bold text-peach">
        {n}
      </span>
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="mb-2 block font-num text-[10px] font-semibold uppercase tracking-[0.18em] text-shade">
          {label}
        </label>
        {children}
      </div>
    </div>
  );
}

export function DrawSetupStage({
  channel,
  onChannelChange,
  entryMode,
  onEntryModeChange,
  keyword,
  onKeywordChange,
  keyword2,
  onKeyword2Change,
  doubleMode,
  onDoubleModeChange,
  durationMin,
  onDurationMinChange,
  winnersCount,
  onWinnersCountChange,
  isStarting,
  onSubmit,
  honeypotRef,
}: DrawSetupStageProps) {
  const { t } = useTranslation();

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-14">
      {/* Вступление + барабан-превью */}
      <div className="flex flex-col gap-6">
        <h1 className="vl-display m-0 text-[clamp(2rem,3.8vw,3.25rem)] font-bold leading-[1.02] text-mist">
          {t('publicGiveaway.setupTitle')} <span className="text-peach">{t('publicGiveaway.setupTitleAccent')}</span>
        </h1>
        <div className="hidden w-full max-w-[min(20rem,calc(100vh-22rem))] lg:block">
          <DrumWheel count={0} rotation={0} spinning={false} timerFraction={null} preview>
            <BoltIcon className="h-10 w-10 text-peach" />
          </DrumWheel>
        </div>
      </div>

      {/* Форма */}
      <form onSubmit={onSubmit} className="stv-card relative overflow-hidden rounded-lg border border-line/80 bg-plum/90">
        <input
          ref={honeypotRef}
          type="text"
          name="_hp"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          defaultValue=""
          className="pointer-events-none absolute -left-[9999px] top-0 h-0 w-0 opacity-0"
        />

        <h2 className="vl-display m-0 px-5 py-3.5 text-base font-semibold text-mist sm:px-6">{t('publicGiveaway.title')}</h2>

        <Step n="1" label={t('publicGiveaway.channelLabel')} htmlFor="pg-channel">
          <div className={inputBox}>
            <span className="font-mono text-base font-bold text-peach">@</span>
            <input
              id="pg-channel"
              type="text"
              value={channel}
              onChange={(e) => onChannelChange(e.target.value)}
              className={inputEl}
              placeholder="strogo"
              autoComplete="off"
            />
          </div>
        </Step>

        <Step n="2" label={t('publicGiveaway.entryModeLabel')}>
          <div className={`${segWrap} grid-cols-2`}>
            {(['keyword', 'any'] as const).map((m) => (
              <button key={m} type="button" onClick={() => onEntryModeChange(m)} className={segBtn(entryMode === m)}>
                {t(m === 'keyword' ? 'publicGiveaway.entryModeKeyword' : 'publicGiveaway.entryModeAny')}
              </button>
            ))}
          </div>

          {entryMode === 'keyword' ? (
            <div className="mt-2.5 flex flex-col gap-2.5">
              <div className={inputBox}>
                <span className="font-mono text-sm font-bold text-peach">#</span>
                <input
                  type="text"
                  aria-label={doubleMode ? t('publicGiveaway.keyword1Label') : t('publicGiveaway.keywordLabel')}
                  value={keyword}
                  onChange={(e) => onKeywordChange(e.target.value)}
                  className={`${inputEl} font-mono`}
                  placeholder={t('publicGiveaway.keywordPlaceholder')}
                />
              </div>
              {doubleMode && (
                <div className={`${inputBox} vl-rise`}>
                  <span className="font-mono text-sm font-bold text-peach">#</span>
                  <input
                    type="text"
                    aria-label={t('publicGiveaway.keyword2Label')}
                    value={keyword2}
                    onChange={(e) => onKeyword2Change(e.target.value)}
                    className={`${inputEl} font-mono`}
                    placeholder={t('publicGiveaway.keyword2Placeholder')}
                  />
                </div>
              )}
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-haze">
                <input
                  type="checkbox"
                  checked={doubleMode}
                  onChange={(e) => onDoubleModeChange(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-kick)]"
                />
                {t('publicGiveaway.doubleToggle')}
              </label>
            </div>
          ) : null}
        </Step>

        <Step n="3" label={t('publicGiveaway.timerLabel')}>
          <div className="flex flex-wrap items-center gap-2">
            {TIMER_PRESETS.map((v) => (
              <button
                key={v || 'none'}
                type="button"
                onClick={() => onDurationMinChange(v)}
                className={`h-10 min-w-[2.75rem] rounded-lg border px-3 font-num text-sm font-bold tabular-nums transition-colors ${
                  durationMin === v
                    ? 'border-kick bg-kick text-[var(--stv-on-accent)]'
                    : 'border-line/80 bg-veil/70 text-haze hover:text-mist'
                }`}
              >
                {v || '∞'}
              </button>
            ))}
            <input
              type="number"
              min={0}
              inputMode="numeric"
              aria-label={t('publicGiveaway.timerLabel')}
              placeholder="—"
              value={TIMER_PRESETS.includes(durationMin as (typeof TIMER_PRESETS)[number]) ? '' : durationMin}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '') return onDurationMinChange('');
                const n = parseInt(v, 10);
                onDurationMinChange(Number.isFinite(n) && n >= 0 ? String(n) : '');
              }}
              className="stv-field h-10 w-20 rounded-lg border border-line/80 bg-veil/70 px-3 text-center font-num text-sm font-bold text-mist outline-none focus:border-kick"
            />
          </div>
        </Step>

        <Step n="4" label={t('publicGiveaway.winnersLabel')}>
          <div className={`${segWrap} max-w-[12rem] grid-cols-2`} role="radiogroup" aria-label={t('publicGiveaway.winnersLabel')}>
            {[1, 2].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={winnersCount === n}
                onClick={() => onWinnersCountChange(clampPublicWinnersCount(n))}
                className={`${segBtn(winnersCount === n)} font-num tabular-nums`}
              >
                {n}
              </button>
            ))}
          </div>
        </Step>

        <div className="border-t border-line/70 px-5 py-4 sm:px-6">
          <button type="submit" disabled={isStarting} className={`${btnPrimary} h-12 w-full px-6 text-base`}>
            {isStarting ? (
              '…'
            ) : (
              <>
                <BoltIcon className="h-5 w-5" />
                {t('publicGiveaway.startButton')}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
