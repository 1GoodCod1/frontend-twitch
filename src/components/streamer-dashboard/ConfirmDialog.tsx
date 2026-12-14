import { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface ConfirmDialogProps {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

/** Своё подтверждение вместо системного окна браузера. */
export function ConfirmDialog({
  message,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const danger = tone === 'danger';

  return createPortal(
    <div className="hud-backdrop z-[120]" role="presentation" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        className="hud-panel hud-modal w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`h-1.5 ${danger ? 'hud-stripes-live' : 'hud-stripes'}`} aria-hidden />
        <p className="whitespace-pre-line px-6 pb-2 pt-6 text-[15px] font-medium leading-relaxed text-mist">{message}</p>
        <div className="flex justify-end gap-2 px-6 pb-6 pt-5">
          <button type="button" onClick={onCancel} className="hud-btn hud-btn-ghost h-11 px-5 text-[15px]">
            {cancelLabel}
          </button>
          <button
            type="button"
            autoFocus
            onClick={onConfirm}
            className={`hud-btn h-11 px-6 text-[15px] ${danger ? 'hud-btn-solid-danger' : ''}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
