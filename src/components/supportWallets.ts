export const SUPPORT_WALLETS: ReadonlyArray<{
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

export function truncateWalletAddress(s: string, left = 8, right = 6): string {
  if (s.length <= left + right + 3) return s;
  return `${s.slice(0, left)}…${s.slice(-right)}`;
}
