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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-lg border border-mist/[0.08] bg-plum shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-5 top-5 z-10 grid h-9 w-9 place-items-center rounded-full bg-mist/[0.06] text-haze transition-colors hover:bg-mist/[0.12] hover:text-mist"
          aria-label={t('support.closeWindow')}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="relative p-7 sm:p-9">
          <h2 className="vl-display max-w-[80%] text-[1.6rem] font-semibold text-mist">{t('support.title')}</h2>
          <p className="mt-4 text-sm leading-[1.8] text-haze">{t('support.intro')}</p>

          {/* Сегменты вместо списка карточек */}
          <div
            className="mt-7 grid gap-1 rounded-full border border-mist/[0.07] bg-veil/50 p-1"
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
                className={`truncate rounded-full px-3 py-2 text-[13px] font-medium transition-colors ${
                  i === activeIdx ? WALLET_TONES[i % WALLET_TONES.length].active : 'text-haze hover:text-mist'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          {/* Один активный адрес */}
          <div className={`mt-5 rounded-lg p-5 ${tone.soft}`}>
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${tone.dot}`} aria-hidden />
              <span className="font-num text-[10px] uppercase tracking-[0.14em] text-shade">{t(wallet.hintKey)}</span>
            </div>

            <p className="mt-4 break-all font-num text-[13px] leading-relaxed text-mist">
              <span className="sm:hidden">{truncateWalletAddress(wallet.address, 14, 12)}</span>
              <span className="hidden sm:inline">{wallet.address}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => copy(wallet.address, wallet.label)}
            className={`${btnPrimary} mt-4 w-full px-5 py-3.5`}
          >
            {t('support.copyAddress')}
          </button>

          <div className="mt-6 text-center">
            <button onClick={onClose} className="text-sm text-shade transition-colors hover:text-mist">
              {t('support.closeWindow')}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
