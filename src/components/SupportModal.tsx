import { useEffect } from 'react';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

const WALLETS: ReadonlyArray<{
  id: string;
  label: string;
  hintKey: 'support.walletHintUsdtTron' | 'support.walletHintUsdtTon' | 'support.walletHintBtc';
  address: string;
  accent: string;
}> = [
  {
    id: 'usdt-trc20',
    label: 'USDT (TRC‑20)',
    hintKey: 'support.walletHintUsdtTron',
    address: 'TNxZyZ1UgDWxHp1gxYbhkvcoTZYTc6hvXz',
    accent: 'border-l-[#eb0029]/80 bg-[#eb0029]/[0.06]',
  },
  {
    id: 'usdt-ton',
    label: 'USDT (TON)',
    hintKey: 'support.walletHintUsdtTon',
    address: 'UQBWZyqgrG0JayYGyW8SM5wKbWSxY_T4PbWbfe2lBO2tHsPH',
    accent: 'border-l-sky-400/70 bg-sky-500/[0.06]',
  },
  {
    id: 'btc',
    label: 'Bitcoin',
    hintKey: 'support.walletHintBtc',
    address: '1HyeKYnH2hrvJGHBePcDXWyEohjQv3GyYj',
    accent: 'border-l-amber-400/80 bg-amber-500/[0.05]',
  },
];

function truncateMiddle(s: string, left = 8, right = 6) {
  if (s.length <= left + right + 3) return s;
  return `${s.slice(0, left)}…${s.slice(-right)}`;
}

interface SupportModalProps {
  onClose: () => void;
}

export default function SupportModal({ onClose }: SupportModalProps) {
  const { t } = useTranslation();

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  const copy = (full: string, label: string) => {
    void navigator.clipboard.writeText(full).then(
      () => toast.success(t('support.copied', { label })),
      () => toast.error(t('support.copyFailed')),
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-in fade-in duration-300"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-white/[0.08] bg-zinc-950 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.05] animate-in zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500/50 via-cyan-400/60 to-violet-500/50" aria-hidden />

        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-400 transition-all hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="p-6 sm:p-8">
          <div className="mb-6">
            <h2 className="text-xl font-bold tracking-tight text-white">{t('support.title')}</h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">{t('support.intro')}</p>
          </div>

          <ul className="space-y-3">
            {WALLETS.map((w) => (
              <li
                key={w.id}
                className={`flex flex-col gap-3 rounded-2xl border border-white/[0.06] border-l-4 p-4 transition-all hover:border-white/10 ${w.accent}`}
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100">{w.label}</span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">{t(w.hintKey)}</span>
                  </div>
                  <p className="mt-2 font-mono text-xs text-zinc-400 break-all leading-relaxed">
                    <span className="sm:hidden">{truncateMiddle(w.address, 12, 10)}</span>
                    <span className="hidden sm:inline">{w.address}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copy(w.address, w.label)}
                  className="w-full rounded-xl border border-white/10 bg-white/[0.06] py-2.5 text-xs font-semibold text-white transition-all hover:border-white/20 hover:bg-white/[0.1] active:scale-95"
                >
                  {t('support.copyAddress')}
                </button>
              </li>
            ))}
          </ul>

          <div className="mt-8 text-center">
            <button
              onClick={onClose}
              className="text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-300"
            >
              {t('support.closeWindow')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
