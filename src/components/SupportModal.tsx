import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { SUPPORT_WALLETS, truncateWalletAddress } from './supportWallets';
import { btnPrimary } from '../theme/publicUi';

interface SupportModalProps {
  onClose: () => void;
}

/** Пастельная метка для каждого кошелька — по кругу палитры. */
const WALLET_TONES = [
  { active: 'bg-peach text-dusk', dot: 'bg-peach', soft: 'bg-peach/[0.08]' },
  { active: 'bg-mint text-dusk', dot: 'bg-mint', soft: 'bg-mint/[0.08]' },
  { active: 'bg-lilac text-dusk', dot: 'bg-lilac', soft: 'bg-lilac/[0.08]' },
] as const;

/**
 * Поддержка проекта: кошельки переключаются сегментами, а не лежат
 * простынёй в списке — на экране всегда один адрес и одна кнопка.
 */
export default function SupportModal({ onClose }: SupportModalProps) {
  const { t } = useTranslation();
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = (full: string, label: string) => {
    void navigator.clipboard.writeText(full).then(
      () => toast.success(t('support.copied', { label })),
      () => toast.error(t('support.copyFailed')),
    );
  };

  const wallet = SUPPORT_WALLETS[activeIdx] ?? SUPPORT_WALLETS[0];
  const tone = WALLET_TONES[activeIdx % WALLET_TONES.length];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-xl bg-[var(--hud-bg-3)] text-haze transition-colors hover:text-mist"
          aria-label={t('support.closeWindow')}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="relative p-6 font-sans sm:p-8">
          <h2 className="max-w-[82%] text-xl font-bold tracking-tight text-mist sm:text-2xl">
            {t('support.title')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-haze">{t('support.intro')}</p>

          {/* Сегменты вместо списка карточек */}
          <div
            className="mt-6 grid gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1"
            style={{ gridTemplateColumns: `repeat(${SUPPORT_WALLETS.length}, minmax(0, 1fr))` }}
            role="tablist"
            aria-label={t('support.title')}
          >
            {SUPPORT_WALLETS.map((w, i) => (
              <button
                key={w.id}
                type="button"
                role="tab"
                aria-selected={i === activeIdx}
                onClick={() => setActiveIdx(i)}
                className={`truncate rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${
                  i === activeIdx ? WALLET_TONES[i % WALLET_TONES.length].active : 'text-haze hover:text-mist'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          {/* Один активный адрес */}
          <div className="mt-4 rounded-xl bg-[var(--hud-bg-3)] p-4">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${tone.dot}`} aria-hidden />
              <span className="text-xs text-haze">{t(wallet.hintKey)}</span>
            </div>

            <p className="mt-3 break-all font-mono text-[13px] leading-relaxed text-mist">
              <span className="sm:hidden">{truncateWalletAddress(wallet.address, 14, 12)}</span>
              <span className="hidden sm:inline">{wallet.address}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => copy(wallet.address, wallet.label)}
            className={`${btnPrimary} mt-4 w-full rounded-xl px-5 py-3.5`}
          >
            {t('support.copyAddress')}
          </button>

          <div className="mt-4 text-center">
            <button onClick={onClose} className="text-xs font-medium text-shade transition-colors hover:text-mist">
              {t('support.closeWindow')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
