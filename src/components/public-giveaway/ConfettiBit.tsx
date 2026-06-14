import type { CSSProperties } from 'react';
import { CONFETTI_COLORS } from './publicGiveawayUi';

export function ConfettiBit({ i }: { i: number }) {
  const angle = (i / 16) * Math.PI * 2 + i * 1.13;
  const dist = 90 + ((i * 37) % 80);
  const style: CSSProperties = {
    background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    animationDelay: `${i * 0.012}s`,
  };
  const vars = style as Record<string, string>;
  vars['--cx'] = `${Math.cos(angle) * dist}px`;
  vars['--cy'] = `${Math.sin(angle) * dist}px`;
  return <span className="pubg-confetti pointer-events-none absolute left-1/2 top-1/2 h-2 w-1.5 rounded-[1px]" style={style} />;
}
