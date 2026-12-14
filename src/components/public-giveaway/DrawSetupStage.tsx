import { useState, type ReactNode, type RefObject, type SubmitEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { EntryMode } from '../../types/public-giveaway';
import { clampPublicWinnersCount } from '../../utils/publicGiveawayForm';
import { BoltIcon, TrophyIcon } from './PublicGiveawayIcons';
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

/** Все поля одной высоты и одного вида */
const field =
  'flex h-12 items-center gap-2.5 rounded-xl bg-[var(--hud-bg-3)] px-3.5 ring-1 ring-transparent transition-shadow focus-within:ring-[color-mix(in_srgb,var(--color-kick)_55%,transparent)]';
const fieldInput =
  'min-w-0 flex-1 bg-transparent font-sans text-[15px] font-medium text-mist outline-none placeholder:text-shade';
const squareBtn = 'grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--hud-bg-3)] transition-colors';
const seg = (on: boolean) =>
  `rounded-lg text-[13px] font-semibold transition-colors ${
    on ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
  }`;

function TwitchGlyph({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={`${className} shrink-0 fill-current`} viewBox="0 0 24 24" aria-hidden>
      <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
    </svg>
  );
}

function ClockIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
      <circle cx="12" cy="13" r="8" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4l2.5 2.5M9.5 2.5h5" />
    </svg>
  );
}

/** Строка настройки: значок и подпись слева, управление справа */
function SettingRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[3.5rem] items-center justify-between gap-3 py-2">
      <span className="flex min-w-0 items-center gap-2.5 text-[14px] font-medium text-haze">
        <span className="text-shade">{icon}</span>
        {label}
      </span>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

/**
 * Запуск публичного отбора — одна карточка по центру, без заголовков:
 * канал → режим входа и слово → строки «Победители» и «Таймер» → старт.
 */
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
  // Таймер переключателем: выключен = без лимита, включён = своё число минут
  const [timerOn, setTimerOn] = useState(durationMin !== '');

  const toggleTimer = () => {
    const next = !timerOn;
    setTimerOn(next);
    if (!next) onDurationMinChange('');
  };

  return (
    <div className="grid flex-1 place-items-center py-6 sm:py-10">
      <form
        onSubmit={onSubmit}
        className="relative flex w-full max-w-[28rem] flex-col gap-2.5 rounded-[1.375rem] bg-[var(--hud-bg-solid)] p-4 shadow-[0_40px_90px_-40px_rgba(0,0,0,0.9)] sm:p-5"
      >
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

        {/* Канал */}
        <label className={field}>
          <TwitchGlyph className="h-[18px] w-[18px] text-[#9146FF]" />
          <input
            id="pg-channel"
            type="text"
            value={channel}
            onChange={(e) => onChannelChange(e.target.value)}
            aria-label={t('publicGiveaway.channelLabel')}
            className={fieldInput}
            placeholder={t('publicGiveaway.channelPh')}
            autoComplete="off"
            spellCheck={false}
          />
        </label>

        {/* Режим входа */}
        <div
          className="grid h-12 grid-cols-2 gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1"
          role="radiogroup"
          aria-label={t('publicGiveaway.entryModeLabel')}
        >
          {(['keyword', 'any'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={entryMode === m}
              onClick={() => onEntryModeChange(m)}
              className={seg(entryMode === m)}
            >
              {t(m === 'keyword' ? 'publicGiveaway.entryModeKeyword' : 'publicGiveaway.entryModeAny')}
            </button>
          ))}
        </div>

        {/* Слово (и второе — для двух колонок) */}
        {entryMode === 'keyword' && (
          <>
            <div className="flex gap-2">
              <label className={`${field} flex-1`}>
                <span className="font-mono text-sm font-bold text-peach">#</span>
                <input
                  type="text"
                  aria-label={doubleMode ? t('publicGiveaway.keyword1Label') : t('publicGiveaway.keywordLabel')}
                  value={keyword}
                  onChange={(e) => onKeywordChange(e.target.value)}
                  className={`${fieldInput} font-mono`}
                  placeholder={t('publicGiveaway.keywordPlaceholder')}
                />
              </label>
              {!doubleMode && (
                <button
                  type="button"
                  onClick={() => onDoubleModeChange(true)}
                  title={t('publicGiveaway.doubleToggle')}
                  aria-label={t('publicGiveaway.doubleToggle')}
                  className={`${squareBtn} text-haze hover:text-mist`}
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path strokeLinecap="round" d="M12 5v14M5 12h14" />
                  </svg>
                </button>
              )}
            </div>
            {doubleMode && (
              <div className="vl-rise flex gap-2">
                <label className={`${field} flex-1`}>
                  <span className="font-mono text-sm font-bold text-lilac">#</span>
                  <input
                    type="text"
                    aria-label={t('publicGiveaway.keyword2Label')}
                    value={keyword2}
                    onChange={(e) => onKeyword2Change(e.target.value)}
                    className={`${fieldInput} font-mono`}
                    placeholder={t('publicGiveaway.keyword2Placeholder')}
                    autoFocus
                  />
                </label>
                <button
                  type="button"
                  onClick={() => onDoubleModeChange(false)}
                  title={t('publicGiveaway.removeKeyword2')}
                  aria-label={t('publicGiveaway.removeKeyword2')}
                  className={`${squareBtn} text-shade hover:text-rose`}
                >
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.2}
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
            )}
          </>
        )}

        {/* Настройки строками */}
        <div className="mt-1 divide-y divide-white/[0.05] border-y border-white/[0.05] px-1">
          <SettingRow icon={<TrophyIcon className="h-4 w-4" />} label={t('publicGiveaway.winnersLabel')}>
            <div
              className="grid h-10 grid-cols-2 gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1"
              role="radiogroup"
              aria-label={t('publicGiveaway.winnersLabel')}
            >
              {[1, 2].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={winnersCount === n}
                  onClick={() => onWinnersCountChange(clampPublicWinnersCount(n))}
                  className={`${seg(winnersCount === n)} w-10 font-num tabular-nums`}
                >
                  {n}
                </button>
              ))}
            </div>
          </SettingRow>

          <SettingRow icon={<ClockIcon className="h-4 w-4" />} label={t('publicGiveaway.timerToggle')}>
            {timerOn && (
              <label className="vl-rise flex h-10 w-[5.5rem] items-center gap-1 rounded-xl bg-[var(--hud-bg-3)] px-3 ring-1 ring-transparent focus-within:ring-[color-mix(in_srgb,var(--color-kick)_55%,transparent)]">
                <input
                  type="number"
                  min={1}
                  inputMode="numeric"
                  aria-label={t('publicGiveaway.timerLabel')}
                  placeholder="5"
                  value={durationMin}
                  autoFocus
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === '') return onDurationMinChange('');
                    const n = parseInt(v, 10);
                    onDurationMinChange(Number.isFinite(n) && n > 0 ? String(n) : '');
                  }}
                  className="w-full min-w-0 bg-transparent text-right font-num text-[15px] font-bold text-mist outline-none placeholder:text-shade [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="text-xs text-shade">{t('publicGiveaway.minShort')}</span>
              </label>
            )}
            <button
              type="button"
              role="switch"
              aria-checked={timerOn}
              aria-label={t('publicGiveaway.timerToggle')}
              onClick={toggleTimer}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                timerOn ? 'bg-kick' : 'bg-white/[0.12]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] duration-200 ${
                  timerOn ? 'left-[1.375rem]' : 'left-0.5'
                }`}
                aria-hidden
              />
            </button>
          </SettingRow>
        </div>

        <button
          type="submit"
          disabled={isStarting}
          className={`${btnPrimary} mt-1.5 h-12 w-full rounded-xl px-6 text-base`}
        >
          {isStarting ? (
            '…'
          ) : (
            <>
              <BoltIcon className="h-5 w-5" />
              {t('publicGiveaway.startButton')}
            </>
          )}
        </button>
      </form>
    </div>
  );
}
