import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { STEAM_TRADE_URL_HELP, isTradeUrl, skinDropsApi } from '../../api/skinDrops.api';
import { getErrorMessage } from '../../utils/errors';

/**
 * Поле для ссылки на обмен Steam. Значение всегда скрыто точками: страницу могут
 * показывать на стриме, а с токеном из ссылки любой сможет слать обмены.
 */
export function TradeUrlInput({
  value,
  onChange,
  autoFocus,
  onEnter,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  onEnter?: () => void;
}) {
  const ok = isTradeUrl(value);
  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) return;
      onChange(text);
      if (!isTradeUrl(text)) toast.error('В буфере не ссылка на обмен Steam');
    } catch {
      toast.error('Браузер не дал доступ к буферу — вставьте Ctrl+V');
    }
  };
  return (
    <div>
      <div
        className={`flex h-11 items-center gap-2 rounded-xl bg-[var(--hud-field)] pl-3.5 pr-1.5 ${
          value && !ok ? 'ring-1 ring-rose/70' : ok ? 'ring-1 ring-mint/50' : ''
        }`}
      >
        <svg className="h-4 w-4 shrink-0 text-shade" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <rect x="4" y="10" width="16" height="10" rx="2.5" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" strokeLinecap="round" />
        </svg>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && ok && onEnter?.()}
          autoFocus={autoFocus}
          placeholder="Ссылка на обмен Steam"
          autoComplete="off"
          spellCheck={false}
          aria-label="Ссылка на обмен Steam"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-mist outline-none placeholder:text-shade"
          style={value ? ({ WebkitTextSecurity: 'disc', letterSpacing: '0.08em' } as React.CSSProperties) : undefined}
        />
        {ok && <span className="shrink-0 text-[11px] font-semibold text-mint">✓</span>}
        <button type="button" onClick={() => void paste()} className="admin-btn h-8 shrink-0 px-3 text-[12px]">
          Вставить
        </button>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px]">
        <span className="text-shade">Ссылка скрыта — на стриме её не увидят</span>
        <a href={STEAM_TRADE_URL_HELP} target="_blank" rel="noreferrer" className="shrink-0 font-semibold text-peach hover:underline">
          Где взять →
        </a>
      </div>
    </div>
  );
}

/** Сохранённая ссылка на экране — только маска */
export function TradeUrlChip({ masked, onChange, compact }: { masked: string; onChange?: () => void; compact?: boolean }) {
  return (
    <div className="flex h-11 items-center gap-2.5 rounded-xl bg-[var(--hud-field)] pl-3.5 pr-1.5 ring-1 ring-white/[0.07]">
      <span className="h-2 w-2 shrink-0 rounded-full bg-mint" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-mist">
        {!compact && 'Трейд-ссылка: '}
        <span className={compact ? 'font-num text-mist' : 'font-num text-haze'}>{masked}</span>
      </span>
      {onChange && (
        <button type="button" onClick={onChange} className="admin-btn h-8 shrink-0 px-3 text-[12px]">
          Заменить
        </button>
      )}
    </div>
  );
}

/** Окно «добавьте ссылку на обмен» — показывается сразу после входа через Twitch */
export function TradeUrlModal({
  title = 'Добавьте ссылку на обмен Steam',
  text = 'На неё стример отправит скин, если вы выиграете. Укажете один раз — она сохранится в профиле.',
  submitLabel = 'Сохранить',
  onSaved,
  onClose,
}: {
  title?: string;
  text?: string;
  submitLabel?: string;
  onSaved: (masked: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const save = async () => {
    if (!isTradeUrl(value)) return;
    setBusy(true);
    try {
      const r = await skinDropsApi.setTradeUrl(value.trim());
      setValue('');
      await onSaved(r.steamTrade ?? '');
    } catch (e) {
      toast.error(getErrorMessage(e, 'Не удалось сохранить'));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 px-4 backdrop-blur-sm" onMouseDown={() => !busy && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-[440px] rounded-[22px] bg-[var(--hud-bg-solid)] p-6 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#1b2838] text-[#66c0f4]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M7 7h11l-3-3M17 17H6l3 3" />
          </svg>
        </div>
        <h2 className="mt-4 text-[19px] font-extrabold text-mist">{title}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-haze">{text}</p>
        <div className="mt-4">
          <TradeUrlInput value={value} onChange={setValue} autoFocus onEnter={() => void save()} />
        </div>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="admin-btn h-11 px-5 text-[13px]">
            Позже
          </button>
          <button
            type="button"
            onClick={() => void save()}
            disabled={busy || !isTradeUrl(value)}
            className="hud-btn !h-11 flex-1 text-[14px] disabled:opacity-40"
          >
            {busy ? '…' : submitLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
