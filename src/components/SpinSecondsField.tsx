import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const MIN = 1;
const MAX = 60;

function readSec(key: string, fallback: number): number {
  try {
    const v = Number(localStorage.getItem(key));
    return v >= MIN && v <= MAX ? Math.round(v) : fallback;
  } catch {
    return fallback;
  }
}

/** Своё время прокрутки в секундах. Без готовых кнопок. */
export function SpinSecondsField({
  storageKey,
  fallback,
  label,
  disabled,
  onChange,
}: {
  storageKey: string;
  fallback: number;
  label: string;
  disabled?: boolean;
  onChange: (sec: number) => void;
}) {
  const { t } = useTranslation();
  const [sec, setSec] = useState(() => readSec(storageKey, fallback));
  const [text, setText] = useState(() => String(readSec(storageKey, fallback)));

  useEffect(() => {
    onChange(sec);
    // Сообщаем родителю сохранённое значение один раз, без готовых пресетов.
  }, []);

  const commit = (raw: string) => {
    const v = Math.round(Number(raw.replace(',', '.')));
    if (!Number.isFinite(v) || v < MIN || v > MAX) {
      setText(String(sec));
      return;
    }
    setSec(v);
    setText(String(v));
    onChange(v);
    try {
      localStorage.setItem(storageKey, String(v));
    } catch {
      /* ignore */
    }
  };

  return (
    <label className="flex items-center gap-2">
      <span className="hud-label hidden sm:inline">{label}</span>
      <input
        type="text"
        inputMode="numeric"
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
        }}
        className="hud-input hud-num h-9 w-16 text-center text-[15px] disabled:opacity-50"
        aria-label={label}
      />
      <span className="font-mono text-[11px] uppercase text-shade">{t('hud.secShort')}</span>
    </label>
  );
}
