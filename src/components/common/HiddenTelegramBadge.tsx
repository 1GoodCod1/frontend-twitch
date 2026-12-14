import { useState } from 'react';
import toast from 'react-hot-toast';
import type { ParsedTelegramCommand } from '../../utils/telegramMask';
import { hudSound } from '../../utils/hudSound';

interface HiddenTelegramBadgeProps {
  parsed: ParsedTelegramCommand;
  /** Разрешить модератору/стримеру раскрыть скрытый Telegram (false для обычных зрителей). */
  canReveal?: boolean;
  /** Компактный режим для строк живого чата. */
  compact?: boolean;
  /** Без своей плашки: встраивается в блок сообщения, кнопки прижаты вправо. */
  bare?: boolean;
}

/**
 * Скрывает Telegram-аккаунт из команд `!тг` / `!tg` по умолчанию (безопасно для OBS/стрима).
 * Стример/ассистент может скопировать контакт в 1 клик, даже не раскрывая его на экране,
 * либо временно нажать «Показать».
 */
export function HiddenTelegramBadge({
  parsed,
  canReveal = true,
  compact = false,
  bare = false,
}: HiddenTelegramBadgeProps) {
  const [revealed, setRevealed] = useState(false);

  const valueToCopy = parsed.handle || parsed.full;

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!valueToCopy) return;
    void navigator.clipboard
      .writeText(valueToCopy)
      .then(() => {
        hudSound.click();
        toast.success('Telegram скопирован');
      })
      .catch(() => {
        toast.error('Не удалось скопировать');
      });
  };

  return (
    <span
      className={
        bare
          ? 'flex w-full min-w-0 items-center gap-2 align-middle'
          : `inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-peach/10 align-middle ${
              compact ? 'px-2 py-0.5 text-[12px]' : 'px-2.5 py-1 text-xs'
            }`
      }
    >
      <svg
        className="h-3.5 w-3.5 shrink-0 text-peach"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2}
        aria-hidden
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
        />
      </svg>

      {revealed && canReveal ? (
        <span className={`font-semibold text-mist ${bare ? "min-w-0 truncate" : "break-all"}`}>
          {parsed.handle || parsed.command}
        </span>
      ) : (
        <span className={bare ? 'min-w-0 truncate font-semibold text-peach' : 'font-medium text-peach/95'}>
          {parsed.handle ? 'Telegram скрыт' : `${parsed.command} (пусто)`}
          {!bare && <span className="ml-1 text-[11px] font-normal text-shade">· для модераторов</span>}
        </span>
      )}

      {canReveal && parsed.handle && (
        <span className={`inline-flex items-center gap-1.5 ${bare ? 'ml-auto shrink-0' : ''}`}>
          <button
            type="button"
            onClick={handleCopy}
            className={`rounded-md font-semibold transition-colors ${bare ? 'bg-peach px-2.5 py-1 text-[12px] text-[var(--stv-on-accent)] hover:brightness-110' : 'bg-black/30 px-1.5 py-0.5 text-[11px] text-mist hover:bg-peach/20'}`}
            title="Скопировать Telegram без показа на экране"
          >
            Копировать
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              hudSound.click();
              setRevealed((v) => !v);
            }}
            className={`rounded-md font-semibold transition-colors ${bare ? 'bg-white/[0.08] px-2.5 py-1 text-[12px] text-haze hover:bg-white/[0.14] hover:text-mist' : 'bg-white/[0.06] px-1.5 py-0.5 text-[11px] text-haze hover:text-mist'}`}
          >
            {revealed ? 'Скрыть' : 'Показать'}
          </button>
        </span>
      )}
    </span>
  );
}
