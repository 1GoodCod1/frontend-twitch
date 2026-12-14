import type { SubmitEvent, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActivePublicGiveaway, EntryMode } from '../../types/public-giveaway';
import { useGiveawayCountdown } from '../../hooks/useGiveawayCountdown';
import { clampPublicWinnersCount } from '../../utils/publicGiveawayForm';
import { BoltIcon } from './PublicGiveawayIcons';
import { btnPrimary, fieldBoxed, labelCls, panel } from './publicGiveawayUi';

interface ControlPanelProps {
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
  hasActive: boolean;
  isStarting: boolean;
  onSubmit: (e: SubmitEvent<HTMLFormElement>) => void;
  activeGiveaways?: ActivePublicGiveaway[];
  entryClosed?: boolean;
  honeypotRef?: RefObject<HTMLInputElement | null>;
}

/** Ячейка горизонтального пульта: метка сверху, контрол фиксированной высоты снизу. */
function Cell({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <label className={`${labelCls} truncate`}>{label}</label>
        {hint}
      </div>
      {children}
    </div>
  );
}

export function ControlPanel({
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
  hasActive,
  isStarting,
  onSubmit,
  activeGiveaways = [],
  entryClosed = false,
  honeypotRef,
}: ControlPanelProps) {
  const { t } = useTranslation();
  const activeEndsAt = activeGiveaways.find((g) => g.endsAt)?.endsAt;
  const timerRemaining = useGiveawayCountdown(activeEndsAt);
  const showTimer = hasActive && (activeEndsAt || entryClosed);
  const showSecondKeyword = hasActive ? activeGiveaways.length >= 2 : doubleMode;
  const keywordValue =
    hasActive && activeGiveaways[0] && !activeGiveaways[0].anyMessage ? activeGiveaways[0].keyword : keyword;
  const keyword2Value = hasActive && activeGiveaways[1] ? activeGiveaways[1].keyword : keyword2;
  const channelFilled = channel.trim().length > 0;
  const statusIdle = !hasActive && !channelFilled;
  const statusReady = !hasActive && channelFilled;
  const statusPending = statusIdle || statusReady;

  const statusText = statusIdle
    ? t('publicGiveaway.statusEnterChannel')
    : statusReady
      ? t('publicGiveaway.statusReadyToStart')
      : entryClosed
        ? t('publicGiveaway.statusEntryClosed')
        : t('publicGiveaway.statusConnected');

  const honeypot = (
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
  );

  return (
    <section className={`${panel} vl-topline relative overflow-hidden`}>
      {/* Узкая сигнальная полоса-шапка */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/60 bg-dusk/30 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <BoltIcon className="h-4 w-4 shrink-0 text-peach" />
          <h2 className="vl-display text-sm font-semibold text-mist sm:text-base">{t('publicGiveaway.title')}</h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {entryMode === 'keyword' && (
            <label
              className={`group flex items-center gap-2 rounded-md border border-line/70 bg-veil/50 px-2.5 py-1 text-xs ${
                hasActive ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-kick/40'
              }`}
            >
              <span className="relative flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  checked={doubleMode}
                  onChange={(e) => onDoubleModeChange(e.target.checked)}
                  disabled={hasActive}
                  className="peer h-3.5 w-3.5 appearance-none rounded-lg border border-line bg-veil outline-none transition-colors checked:border-kick checked:bg-kick disabled:opacity-50"
                />
                <svg
                  className="pointer-events-none absolute h-2.5 w-2.5 scale-0 text-white transition-transform peer-checked:scale-100"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span className="text-haze transition-colors group-hover:text-mist">
                {t('publicGiveaway.doubleToggle')}
              </span>
            </label>
          )}

          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 font-num text-xs ${
              statusPending
                ? 'border-line/70 bg-veil/50 text-haze'
                : entryClosed
                  ? 'border-peach/30 bg-peach/10 text-peach'
                  : 'border-mint/30 bg-mint/10 text-mint'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${hasActive && !entryClosed ? 'vl-pulse' : ''} ${
                statusPending ? 'bg-shade' : entryClosed ? 'bg-peach' : 'bg-mint'
              }`}
              aria-hidden
            />
            {statusText}
          </div>
        </div>
      </div>

      {/* Горизонтальная консоль запуска */}
      <form
        onSubmit={onSubmit}
        className="relative grid grid-cols-1 gap-3 px-4 py-3.5 sm:grid-cols-2 sm:px-5 lg:flex lg:flex-wrap lg:items-end"
      >
        {honeypot}

        <Cell label={t('publicGiveaway.channelLabel')} className="lg:w-48 xl:w-56">
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm text-peach">
              @
            </span>
            <input
              type="text"
              value={channel}
              onChange={(e) => onChannelChange(e.target.value)}
              disabled={hasActive}
              className={`${fieldBoxed} h-10 pl-8`}
              placeholder="1mpresion"
            />
          </div>
        </Cell>

        <Cell label={t('publicGiveaway.entryModeLabel')} className="lg:w-52">
          <div className="grid h-10 grid-cols-2 gap-1 rounded-lg border border-line/80 bg-veil/70 p-1">
            {(['keyword', 'any'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={hasActive}
                onClick={() => onEntryModeChange(m)}
                className={`truncate rounded-md px-2.5 text-xs font-semibold outline-none transition-colors disabled:opacity-50 ${
                  entryMode === m ? 'bg-peach text-dusk' : 'text-haze hover:text-mist'
                }`}
              >
                {t(m === 'keyword' ? 'publicGiveaway.entryModeKeyword' : 'publicGiveaway.entryModeAny')}
              </button>
            ))}
          </div>
        </Cell>

        {entryMode === 'keyword' && (
          <Cell
            label={showSecondKeyword ? t('publicGiveaway.keyword1Label') : t('publicGiveaway.keywordLabel')}
            className="lg:min-w-[9rem] lg:flex-1"
          >
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-peach">
                #
              </span>
              <input
                type="text"
                value={keywordValue}
                onChange={(e) => onKeywordChange(e.target.value)}
                disabled={hasActive}
                className={`${fieldBoxed} h-10 pl-7 font-mono`}
                placeholder={t('publicGiveaway.keywordPlaceholder')}
              />
            </div>
          </Cell>
        )}

        {entryMode === 'keyword' && showSecondKeyword && (
          <Cell label={t('publicGiveaway.keyword2Label')} className="vl-rise lg:min-w-[9rem] lg:flex-1">
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs text-peach">
                #
              </span>
              <input
                type="text"
                value={keyword2Value}
                onChange={(e) => onKeyword2Change(e.target.value)}
                disabled={hasActive}
                className={`${fieldBoxed} h-10 pl-7 font-mono`}
                placeholder={t('publicGiveaway.keyword2Placeholder')}
              />
            </div>
          </Cell>
        )}

        <Cell label={t('publicGiveaway.timerLabel')} className="lg:w-32">
          {showTimer ? (
            <div
              className={`flex h-10 items-center justify-center rounded-lg border px-3 ${
                entryClosed ? 'border-peach/30 bg-peach/10' : 'border-line/80 bg-veil/70'
              }`}
            >
              <span className={`font-num text-sm font-semibold tabular-nums ${entryClosed ? 'text-peach' : 'text-mist'}`}>
                {entryClosed ? t('publicGiveaway.entryClosedShort') : timerRemaining}
              </span>
            </div>
          ) : (
            <input
              type="number"
              min={0}
              placeholder="—"
              value={durationMin}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '') return onDurationMinChange('');
                const n = parseInt(v, 10);
                onDurationMinChange(Number.isFinite(n) && n >= 0 ? String(n) : '');
              }}
              disabled={hasActive}
              className={`${fieldBoxed} h-10 font-num tabular-nums`}
            />
          )}
        </Cell>

        <Cell label={t('publicGiveaway.winnersLabel')} className="lg:w-32">
          <div
            className="grid h-10 grid-cols-2 gap-1 rounded-lg border border-line/80 bg-veil/70 p-1"
            role="radiogroup"
            aria-label={t('publicGiveaway.winnersLabel')}
          >
            {[1, 2].map((n) => {
              const active = winnersCount === n;
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={hasActive}
                  onClick={() => onWinnersCountChange(clampPublicWinnersCount(n))}
                  className={`rounded-md font-num text-xs font-semibold tabular-nums transition-colors disabled:opacity-50 ${
                    active ? 'bg-peach text-dusk' : 'text-haze hover:text-mist'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>
        </Cell>

        <div className="sm:col-span-2 lg:ml-auto lg:w-auto">
          <button type="submit" disabled={isStarting || hasActive} className={`${btnPrimary} h-10 w-full px-6 lg:w-auto`}>
            {isStarting ? (
              '…'
            ) : (
              <>
                <BoltIcon className="h-4 w-4" />
                {t('publicGiveaway.startButton')}
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
