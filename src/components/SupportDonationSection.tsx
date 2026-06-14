import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { SUPPORT_WALLETS, truncateWalletAddress } from './supportWallets';

const glassCard =
  'rounded-3xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.5)] backdrop-blur-2xl';

export function SupportDonationSection() {
  const { t } = useTranslation();

  const copy = (full: string, label: string) => {
    void navigator.clipboard.writeText(full).then(
      () => toast.success(t('support.copied', { label })),
      () => toast.error(t('support.copyFailed')),
    );
  };

  return (
    <section className={`${glassCard} mx-auto max-w-3xl p-6 sm:p-10`}>
      <div className="mb-8 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/20 bg-amber-500/5 px-3 py-1">
          <svg className="h-4 w-4 fill-amber-500" viewBox="0 0 24 24" aria-hidden>
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400/90">
            {t('welcome.donationBadge')}
          </span>
        </div>
        <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">{t('support.title')}</h2>
        <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-zinc-500">{t('support.intro')}</p>
      </div>

      <ul className="space-y-3">
        {SUPPORT_WALLETS.map((w) => (
          <li
            key={w.id}
            className={`flex flex-col gap-3 rounded-2xl border border-white/[0.06] border-l-4 p-4 transition-all hover:border-white/10 sm:flex-row sm:items-center ${w.accent}`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-zinc-100">{w.label}</span>
                <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">{t(w.hintKey)}</span>
              </div>
              <p className="mt-2 font-mono text-xs leading-relaxed text-zinc-400 break-all">
                <span className="sm:hidden">{truncateWalletAddress(w.address, 12, 10)}</span>
                <span className="hidden sm:inline">{w.address}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => copy(w.address, w.label)}
              className="shrink-0 rounded-xl border border-white/10 bg-white/[0.06] px-5 py-2.5 text-xs font-semibold text-white transition-all hover:border-white/20 hover:bg-white/[0.1] active:scale-95 sm:w-auto w-full"
            >
              {t('support.copyAddress')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
