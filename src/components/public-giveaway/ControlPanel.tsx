import type { SubmitEvent, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { ActivePublicGiveaway, EntryMode } from '../../types/public-giveaway';
import { useGiveawayCountdown } from '../../hooks/useGiveawayCountdown';
import {
  clampPublicWinnersCount,
  PUBLIC_GIVEAWAY_MAX_WINNERS,
} from '../../utils/publicGiveawayForm';
import { BoltIcon } from './PublicGiveawayIcons';
import { btnPrimary, btnPrimaryShine, field, labelCls, panel, sectionHeadingIcon, sectionHeadingText } from './publicGiveawayUi';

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
  onStopAll: () => void;
  activeGiveaways?: ActivePublicGiveaway[];
  entryClosed?: boolean;
  honeypotRef?: RefObject<HTMLInputElement | null>;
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
  onStopAll,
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

  return (
    <section className={`${panel} relative flex flex-col overflow-hidden p-6`}>
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-twitch-purple/40 to-transparent" />
      <h2 className="mb-6 flex items-center gap-2.5 text-sm font-black uppercase tracking-[0.14em]">
        <span className={sectionHeadingIcon}>
          <BoltIcon className="h-4 w-4" />
        </span>
        <span className={sectionHeadingText}>{t('publicGiveaway.title')}</span>
      </h2>

      <form onSubmit={onSubmit} className="relative space-y-5">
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
        <div>
          <label className={labelCls}>{t('publicGiveaway.channelLabel')}</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-zinc-600">@</span>
            <input
              type="text"
              value={channel}
              onChange={(e) => onChannelChange(e.target.value)}
              disabled={hasActive}
              className={`${field} pl-8 disabled:opacity-60`}
              placeholder="strogo"
            />
          </div>
        </div>

        <div>
          <label className={labelCls}>{t('publicGiveaway.entryModeLabel')}</label>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-black/50 p-1">
            {(['keyword', 'any'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={hasActive}
                onClick={() => onEntryModeChange(m)}
                className={`rounded px-3 py-2 text-xs font-bold transition-all disabled:opacity-60 ${
                  entryMode === m
                    ? 'bg-twitch-purple text-white shadow-[0_4px_16px_-6px_rgba(145,70,255,0.7)]'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {t(m === 'keyword' ? 'publicGiveaway.entryModeKeyword' : 'publicGiveaway.entryModeAny')}
              </button>
            ))}
          </div>
        </div>

        {entryMode === 'keyword' && (
          <>
            {!hasActive && (
              <label className="group flex cursor-pointer items-center gap-3">
                <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    checked={doubleMode}
                    onChange={(e) => onDoubleModeChange(e.target.checked)}
                    className="peer h-5 w-5 appearance-none rounded border border-white/10 bg-white/[0.06] transition-all checked:border-twitch-purple checked:bg-twitch-purple checked:shadow-[0_0_12px_-2px_rgba(145,70,255,0.8)]"
                  />
                  <svg
                    className="pointer-events-none absolute h-3 w-3 scale-0 text-white transition-transform peer-checked:scale-100"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={4} d="M5 13l4 4L19 7" />
                  </svg>
                </span>
                <span className="text-xs font-bold text-zinc-500 transition-colors group-hover:text-zinc-300">
                  {t('publicGiveaway.doubleToggle')}
                </span>
              </label>
            )}

            <div>
              <label className={labelCls}>
                {showSecondKeyword ? t('publicGiveaway.keyword1Label') : t('publicGiveaway.keywordLabel')}
              </label>
              <input
                type="text"
                value={keywordValue}
                onChange={(e) => onKeywordChange(e.target.value)}
                disabled={hasActive}
                className={`${field} disabled:opacity-60`}
                placeholder={t('publicGiveaway.keywordPlaceholder')}
              />
            </div>

            {showSecondKeyword && (
              <div className="animate-page-in">
                <label className={labelCls}>{t('publicGiveaway.keyword2Label')}</label>
                <input
                  type="text"
                  value={keyword2Value}
                  onChange={(e) => onKeyword2Change(e.target.value)}
                  disabled={hasActive}
                  className={`${field} disabled:opacity-60`}
                  placeholder={t('publicGiveaway.keyword2Placeholder')}
                />
              </div>
            )}
          </>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>{t('publicGiveaway.timerLabel')}</label>
            {showTimer ? (
              <div className={`${field} flex items-center justify-between font-mono tabular-nums disabled:opacity-60`}>
                <span className="text-zinc-500">
                  {entryClosed ? t('publicGiveaway.entryClosedLabel') : t('publicGiveaway.entryTimerLabel')}
                </span>
                <span className={`font-bold ${entryClosed ? 'text-amber-300' : 'text-white'}`}>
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
                className={`${field} disabled:opacity-60`}
              />
            )}
          </div>
          <div>
            <label className={labelCls}>{t('publicGiveaway.winnersLabel')}</label>
            <input
              type="number"
              min={1}
              max={PUBLIC_GIVEAWAY_MAX_WINNERS}
              value={winnersCount}
              onChange={(e) => {
                const raw = parseInt(e.target.value, 10);
                onWinnersCountChange(clampPublicWinnersCount(raw));
              }}
              disabled={hasActive}
              className={`${field} disabled:opacity-60`}
            />
            <p className="mt-1.5 text-[9px] font-bold uppercase tracking-widest text-zinc-600">
              {t('publicGiveaway.winnersLimit')}
            </p>
          </div>
        </div>

        {!hasActive ? (
          <button type="submit" disabled={isStarting} className={`${btnPrimary} w-full px-6 py-3.5`}>
            <span className={btnPrimaryShine} />
            {isStarting ? '…' : (
              <>
                <BoltIcon className="h-4 w-4" />
                {t('publicGiveaway.startButton')}
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={onStopAll}
            className="w-full rounded-md border border-red-500/30 bg-red-500/10 px-6 py-3.5 text-sm font-black uppercase tracking-widest text-red-300 transition-all hover:bg-red-500/20 active:scale-[0.98]"
          >
            {t('publicGiveaway.stopButton')}
          </button>
        )}
      </form>

      <div
        className={`mt-6 flex items-center gap-2.5 rounded-md px-4 py-3 text-sm font-bold ${
          statusIdle || statusReady
            ? 'bg-twitch-purple/[0.08] text-zinc-400'
            : entryClosed
              ? 'bg-amber-500/[0.1] text-amber-200'
              : 'bg-emerald-500/[0.1] text-emerald-300'
        }`}
      >
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          {hasActive && !entryClosed && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          )}
          <span
            className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
              statusIdle || statusReady
                ? 'bg-twitch-purple/60'
                : entryClosed
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
            }`}
          />
        </span>
        {statusIdle
          ? t('publicGiveaway.statusEnterChannel')
          : statusReady
            ? t('publicGiveaway.statusReadyToStart')
            : entryClosed
              ? t('publicGiveaway.statusEntryClosed')
              : t('publicGiveaway.statusConnected')}
      </div>
    </section>
  );
}
