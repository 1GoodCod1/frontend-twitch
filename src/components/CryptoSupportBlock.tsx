import toast from 'react-hot-toast';

const SUPPORT_COPY = {
  title: 'Поддержка сайта ✨',
  intro:
    'Средства идут на работу StrogoLive: хостинг и инфраструктура, доработки, исправления ошибок, ускорение и оптимизацию под нагрузкой. Ниже — адреса для USDT и Bitcoin, если захотите помочь проекту. Буду благодарен за поддержку 🙏',
} as const;

const WALLETS: ReadonlyArray<{
  id: string;
  label: string;
  hint: string;
  address: string;
  accent: string;
}> = [
  {
    id: 'usdt-trc20',
    label: 'USDT (TRC‑20)',
    hint: 'Tron · низкая комиссия',
    address: 'TNxZyZ1UgDWxHp1gxYbhkvcoTZYTc6hvXz',
    accent: 'border-l-[#eb0029]/80 bg-[#eb0029]/[0.06]',
  },
  {
    id: 'usdt-ton',
    label: 'USDT (TON)',
    hint: 'The Open Network',
    address: 'UQBWZyqgrG0JayYGyW8SM5wKbWSxY_T4PbWbfe2lBO2tHsPH',
    accent: 'border-l-sky-400/70 bg-sky-500/[0.06]',
  },
  {
    id: 'btc',
    label: 'Bitcoin',
    hint: 'BTC · mainnet',
    address: '1HyeKYnH2hrvJGHBePcDXWyEohjQv3GyYj',
    accent: 'border-l-amber-400/80 bg-amber-500/[0.05]',
  },
];

function truncateMiddle(s: string, left = 8, right = 6) {
  if (s.length <= left + right + 3) return s;
  return `${s.slice(0, left)}…${s.slice(-right)}`;
}

const glassCard =
  'rounded-2xl border border-white/[0.08] bg-zinc-900/40 shadow-[0_20px_40px_-14px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.04] backdrop-blur-xl';

export function CryptoSupportBlock() {
  const copy = (full: string, label: string) => {
    void navigator.clipboard.writeText(full).then(
      () => toast.success(`${label}: скопировано`),
      () => toast.error('Не удалось скопировать'),
    );
  };

  return (
    <section
      className={`${glassCard} animate-page-in overflow-hidden p-0 sm:p-0`}
      aria-labelledby="crypto-support-heading"
    >
      <div className="h-1 w-full bg-gradient-to-r from-amber-500/40 via-cyan-400/50 to-violet-500/45 opacity-90" aria-hidden />
      <div className="p-5 sm:p-6">
        <div>
          <h2 id="crypto-support-heading" className="text-base font-semibold tracking-tight text-zinc-100">
            {SUPPORT_COPY.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-500">{SUPPORT_COPY.intro}</p>
        </div>

      <ul className="mt-5 space-y-3">
        {WALLETS.map((w) => (
          <li
            key={w.id}
            className={`flex flex-col gap-2 rounded-xl border border-white/[0.06] border-l-4 py-3 pl-3 pr-2 sm:flex-row sm:items-center sm:gap-3 sm:py-2.5 ${w.accent}`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
                <span className="text-sm font-medium text-zinc-200">{w.label}</span>
                <span className="text-[11px] text-zinc-500">{w.hint}</span>
              </div>
              <p
                className="mt-1.5 break-all font-mono text-[11px] leading-relaxed text-zinc-400 sm:text-xs"
                title={w.address}
              >
                <span className="sm:hidden">{truncateMiddle(w.address)}</span>
                <span className="hidden sm:inline">{w.address}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => copy(w.address, w.label)}
              className="shrink-0 self-end rounded-lg border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-cyan-500/35 hover:bg-cyan-500/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/40 sm:self-center"
            >
              Копировать
            </button>
          </li>
        ))}
      </ul>
      </div>
    </section>
  );
}
