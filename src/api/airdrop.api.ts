import { api } from './axios';

export type SkinCategory = 'knives' | 'gloves' | 'rifles' | 'pistols' | 'smgs' | 'heavy';
export type SkinRarity = 'consumer' | 'industrial' | 'milspec' | 'restricted' | 'classified' | 'covert' | 'gold';

export interface CatalogSkin {
  id: string;
  name: string;
  weapon: string;
  skinName: string;
  category: SkinCategory;
  rarity: SkinRarity;
  rarityColor: string;
  rarityLabel: string;
  image: string;
  stattrak: boolean;
}

export interface ServerCrateItem {
  uid: string;
  skinId: string;
  name: string;
  weapon: string;
  skinName: string;
  category: string;
  rarity: SkinRarity;
  rarityColor: string;
  rarityLabel: string;
  image: string;
  manualChance: number;
}

export interface ServerCrate {
  slot: 1 | 2 | 3;
  name: string;
  paletteId: string;
  autoChances: boolean;
  items: ServerCrateItem[];
}

export interface ServerDrop {
  id: string;
  crateSlot: number;
  crateName: string;
  crateColor: string;
  item: ServerCrateItem;
  chancePct: number;
  droppedAt: string;
}

export interface SkinFacets {
  total: number;
  categories: Record<string, number>;
  rarities: Record<string, number>;
  weapons: Record<string, string[]>;
  rarityMeta: Record<SkinRarity, { color: string; label: string }>;
}

export const airdropApi = {
  async state(): Promise<{ crates: ServerCrate[]; history: ServerDrop[] }> {
    return (await api.get('/streamer-airdrop')).data;
  },
  async update(
    slot: number,
    body: { name?: string; autoChances?: boolean; items?: { uid: string; skinId: string; manualChance: number }[] },
  ): Promise<ServerCrate> {
    return (await api.patch(`/streamer-airdrop/crates/${slot}`, body)).data;
  },
  async reset(slot: number): Promise<ServerCrate> {
    return (await api.post(`/streamer-airdrop/crates/${slot}/reset`)).data;
  },
  async open(slot: number): Promise<{ item: ServerCrateItem; chancePct: number; drop: ServerDrop }> {
    return (await api.post(`/streamer-airdrop/crates/${slot}/open`)).data;
  },
  async clearHistory(): Promise<void> {
    await api.delete('/streamer-airdrop/history');
  },
  async skins(params: {
    q?: string;
    category?: SkinCategory | null;
    weapon?: string | null;
    rarity?: SkinRarity | null;
    offset?: number;
    limit?: number;
  }): Promise<{ total: number; items: CatalogSkin[]; ready: boolean }> {
    const clean: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== '') clean[k] = v;
    return (await api.get('/streamer-airdrop/skins', { params: clean })).data;
  },
  async facets(): Promise<SkinFacets> {
    return (await api.get('/streamer-airdrop/skins/facets')).data;
  },
};
