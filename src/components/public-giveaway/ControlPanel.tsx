import type { SubmitEvent, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActivePublicGiveaway, EntryMode } from '../../types/public-giveaway';
import { useGiveawayCountdown } from '../../hooks/useGiveawayCountdown';
import {
  clampPublicWinnersCount,
  PUBLIC_GIVEAWAY_MAX_WINNERS,
} from '../../utils/publicGiveawayForm';
import { BoltIcon } from './PublicGiveawayIcons';
import { btnPrimary, field, labelCls, panel, sectionHeadingIcon, sectionHeadingText } from './publicGiveawayUi';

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

/** Ячейка пульта: подпись сверху, поле снизу, фиксированная минимальная ширина. */
function Cell({
  label,
  children,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className={`${labelCls} mb-2 block`}>{label}</label>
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

  const title = (
    <div className="flex shrink-0 items-center gap-3">
      <span className={sectionHeadingIcon}>
        <BoltIcon className="h-4 w-4" />
      </span>
      <h2 className={sectionHeadingText}>{t('publicGiveaway.title')}</h2>
    </div>
  );

  const status = (
    <div
      className={`flex items-center gap-2.5 rounded-full px-3.5 py-1.5 text-[13px] ${
        statusPending ? 'bg-mist/[0.05] text-haze' : entryClosed ? 'bg-peach/[0.1] text-peach' : 'bg-mint/[0.1] text-mint'
      }`}
    >
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${hasActive && !entryClosed ? 'vl-pulse' : ''} ${
          statusPending ? 'bg-shade' : entryClosed ? 'bg-peach' : 'bg-mint'
        }`}
        aria-hidden
      />
      {statusText}
    </div>
  );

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

  // Отбор идёт: поля всё равно заблокированы, поэтому вместо ряда серых
  // инпутов — одна строка-сводка. Освободившаяся высота уходит списку.
  if (hasActive) {
    return (
      <section className={`${panel} relative shrink-0 overflow-hidden`}>
        {honeypot}
        <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5 sm:py-3.5">
          {title}

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {channel.trim() && (
              <span className="truncate rounded-full bg-veil/70 px-3 py-1 font-num text-[12px] text-mist">
                @{channel.trim()}
              </span>
            )}
            <span className="rounded-full bg-veil/70 px-3 py-1 font-num text-[12px] text-haze">
              {t('publicGiveaway.winnersLabel')}: <span className="text-mist">{winnersCount}</span>
            </span>
          </div>

          <div className="sm:ml-auto">{status}</div>
        </div>
      </section>
    );
  }

  return (
    <section className={`${panel} shrink-0`}>
      {/* Строка-шапка пульта: название слева, живой статус справа */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mist/[0.06] px-5 py-3.5">
        {title}
        {status}
      </div>

      {/* Пульт одной строкой: поля в ряд, кнопка в конце */}
      <form onSubmit={onSubmit} className="relative flex flex-wrap items-start gap-x-5 gap-y-4 px-5 py-5">
        {honeypot}

        <Cell label={t('publicGiveaway.channelLabel')} className="min-w-[13rem] flex-[1_1_13rem]">
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-num text-[15px] text-shade">
              @
            </span>
            <input
              type="text"
              value={channel}
              onChange={(e) => onChannelChange(e.target.value)}
              disabled={hasActive}
              className={`${field} pl-9`}
              placeholder="strogo"
            />
          </div>
        </Cell>

        <Cell label={t('publicGiveaway.entryModeLabel')} className="min-w-[15rem] flex-[1_1_15rem]">
          <div className="grid grid-cols-2 gap-1 rounded-full border border-mist/[0.07] bg-veil/50 p-1">
            {(['keyword', 'any'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={hasActive}
                onClick={() => onEntryModeChange(m)}
                className={`rounded-full px-3 py-2 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-lilac/50 disabled:opacity-50 ${
                  entryMode === m ? 'bg-peach text-dusk' : 'text-haze hover:text-mist'
                }`}
              >
                {t(m === 'keyword' ? 'publicGiveaway.entryModeKeyword' : 'publicGiveaway.entryModeAny')}
              </button>
            ))}
          </div>

          {entryMode === 'keyword' && (
            <label className="group mt-3 flex w-fit cursor-pointer items-center gap-2.5">
              <span className="relative flex h-[18px] w-[18px] shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  checked={doubleMode}
                  onChange={(e) => onDoubleModeChange(e.target.checked)}
                  className="peer h-[18px] w-[18px] appearance-none rounded-md border border-mist/15 bg-veil/60 outline-none transition-colors checked:border-lilac checked:bg-lilac focus-visible:ring-2 focus-visible:ring-lilac/50"
                />
                <svg
                  className="pointer-events-none absolute h-2.5 w-2.5 scale-0 text-dusk transition-transform peer-checked:scale-100"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span className="text-[13px] text-haze transition-colors group-hover:text-mist">
                {t('publicGiveaway.doubleToggle')}
              </span>
            </label>
          )}
        </Cell>

        {entryMode === 'keyword' && (
          <Cell
            label={showSecondKeyword ? t('publicGiveaway.keyword1Label') : t('publicGiveaway.keywordLabel')}
            className="min-w-[11rem] flex-[1_1_11rem]"
          >
            <input
              type="text"
              value={keywordValue}
              onChange={(e) => onKeywordChange(e.target.value)}
              disabled={hasActive}
              className={field}
              placeholder={t('publicGiveaway.keywordPlaceholder')}
            />
          </Cell>
        )}

        {entryMode === 'keyword' && showSecondKeyword && (
          <Cell label={t('publicGiveaway.keyword2Label')} className="vl-rise min-w-[11rem] flex-[1_1_11rem]">
            <input
              type="text"
              value={keyword2Value}
              onChange={(e) => onKeyword2Change(e.target.value)}
              disabled={hasActive}
              className={field}
              placeholder={t('publicGiveaway.keyword2Placeholder')}
            />
          </Cell>
        )}

        <Cell label={t('publicGiveaway.timerLabel')} className="w-[7.5rem] shrink-0">
          {showTimer ? (
            <div
              className={`flex h-[50px] items-center justify-center rounded-xl border px-3 ${
                entryClosed ? 'border-peach/25 bg-peach/[0.08]' : 'border-mist/[0.07] bg-veil/70'
              }`}
            >
              <span className={`font-num text-[15px] tabular-nums ${entryClosed ? 'text-peach' : 'text-mist'}`}>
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
              className={`${field} font-num tabular-nums`}
            />
          )}
        </Cell>

        <Cell label={t('publicGiveaway.winnersLabel')} className="w-[9rem] shrink-0">
          <input
            type="number"
            min={1}
            max={PUBLIC_GIVEAWAY_MAX_WINNERS}
            value={winnersCount}
            onChange={(e) => onWinnersCountChange(clampPublicWinnersCount(parseInt(e.target.value, 10)))}
            disabled={hasActive}
            className={`${field} font-num tabular-nums`}
          />
          <p className="mt-2 font-num text-[9px] uppercase leading-snug tracking-[0.12em] text-shade">
            {t('publicGiveaway.winnersLimit')}
          </p>
        </Cell>

        <Cell label=" " className="min-w-[11rem] flex-[1_1_11rem]">
          <button type="submit" disabled={isStarting} className={`${btnPrimary} h-[50px] w-full px-6`}>
            {isStarting ? '…' : (
              <>
                <BoltIcon className="h-4 w-4" />
                {t('publicGiveaway.startButton')}
              </>
            )}
          </button>
        </Cell>
      </form>
    </section>
  );
}
