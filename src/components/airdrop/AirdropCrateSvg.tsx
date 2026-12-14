export interface AirdropCratePalette {
  id: string;
  primary: string;
  light: string;
  dark: string;
  glow: string;
  code: string;
  image: string;
}

export const AIRDROP_CRATE_PALETTES: readonly AirdropCratePalette[] = [
  {
    id: 'emerald',
    primary: '#22C55E',
    light: '#86EFAC',
    dark: '#0A2616',
    glow: 'rgba(34, 197, 94, 0.34)',
    code: 'CASE 01',
    image: '/airdrop/crate-emerald.png?v=3',
  },
  {
    id: 'violet',
    primary: '#A855F7',
    light: '#D8B4FE',
    dark: '#220E38',
    glow: 'rgba(168, 85, 247, 0.36)',
    code: 'CASE 02',
    image: '/airdrop/crate-violet.png?v=3',
  },
  {
    id: 'gold',
    primary: '#F59E0B',
    light: '#FDE68A',
    dark: '#301C06',
    glow: 'rgba(245, 158, 11, 0.38)',
    code: 'CASE 03',
    image: '/airdrop/crate-gold.png?v=3',
  },
] as const;

export function AirdropCrateImage({
  palette,
  className = 'w-56 h-56',
  shadow = true,
}: {
  palette: AirdropCratePalette;
  className?: string;
  shadow?: boolean;
}) {
  return (
    <img
      src={palette.image}
      alt={palette.code}
      draggable={false}
      className={`select-none object-contain ${className}`}
      style={
        shadow
          ? {
              filter: `drop-shadow(0 24px 28px rgba(0, 0, 0, 0.82)) drop-shadow(0 0 22px ${palette.glow})`,
            }
          : {
              filter: 'drop-shadow(0 8px 12px rgba(0, 0, 0, 0.65))',
            }
      }
    />
  );
}
