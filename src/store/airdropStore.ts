import { create } from 'zustand';
import toast from 'react-hot-toast';
import { AIRDROP_CRATE_PALETTES, type AirdropCratePalette } from '../components/airdrop/AirdropCrateSvg';
import { airdropApi, type CatalogSkin, type ServerCrate, type ServerCrateItem, type ServerDrop, type SkinRarity } from '../api/airdrop.api';
import { getErrorMessage } from '../utils/errors';

/**
 * Аирдроп: кейсы, шансы и история живут на сервере. Здесь — копия для экрана:
 * правки видны сразу и уходят на сервер с небольшой задержкой; открытие кейса
 * (бросок) делает сервер — сначала досохраняем правки, чтобы бросок шёл по ним.
 */

export type AirdropSlot = 1 | 2 | 3;
export type AirdropCrateItem = ServerCrateItem;

export interface AirdropCrateConfig {
  id: string;
  slot: AirdropSlot;
  name: string;
  paletteId: AirdropCratePalette['id'];
  autoChances: boolean;
  items: AirdropCrateItem[];
}

export interface AirdropHistoryEntry {
  id: string;
  crateId: string;
  crateName: string;
  crateColor: string;
  item: AirdropCrateItem;
  chancePct: number;
  droppedAt: string;
}

/** Вес редкости для авто-шансов (как на сервере) */
const RARITY_WEIGHT: Record<SkinRarity, number> = {
  consumer: 120,
  industrial: 95,
  milspec: 70,
  restricted: 32,
  classified: 14,
  covert: 5,
  gold: 1.5,
};

const SAVE_DELAY = 450;
/** Старое хранилище кейсов в браузере (до переезда на сервер) */
const LEGACY_KEY = 'strogo-airdrop-crates-v1';

type LegacyCrate = { id?: string; name?: string; autoChances?: boolean; items?: { uid?: string; skinId?: string; manualChance?: number }[] };

/** Разовый перенос кейсов из браузера на сервер; скины из старого встроенного каталога пропускаем */
async function importLegacy(): Promise<boolean> {
  let raw: string | null;
  try {
    raw = localStorage.getItem(LEGACY_KEY);
  } catch {
    return false;
  }
  if (!raw) return false;
  let moved = false;
  try {
    const list = JSON.parse(raw) as LegacyCrate[];
    if (Array.isArray(list)) {
      for (const c of list) {
        const slot = Number(String(c.id ?? '').replace('crate-', ''));
        if (![1, 2, 3].includes(slot)) continue;
        const items = (c.items ?? [])
          .filter((it) => typeof it.skinId === 'string' && it.skinId.startsWith('skin-'))
          .map((it) => ({ uid: String(it.uid ?? newUid()), skinId: it.skinId as string, manualChance: Number(it.manualChance) || 0 }));
        if (!items.length) continue;
        await airdropApi
          .update(slot, { name: (c.name ?? '').trim() || undefined, autoChances: c.autoChances !== false, items })
          .then(() => {
            moved = true;
          })
          .catch(() => {});
      }
    }
  } catch {
    /* битая запись — просто убираем */
  }
  try {
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore */
  }
  return moved;
}

function fromServer(c: ServerCrate): AirdropCrateConfig {
  return { id: `crate-${c.slot}`, slot: c.slot, name: c.name, paletteId: c.paletteId, autoChances: c.autoChances, items: c.items };
}

function fromDrop(d: ServerDrop): AirdropHistoryEntry {
  return {
    id: d.id,
    crateId: `crate-${d.crateSlot}`,
    crateName: d.crateName,
    crateColor: d.crateColor,
    item: d.item,
    chancePct: d.chancePct,
    droppedAt: d.droppedAt,
  };
}

/** Итоговые шансы в % (авто по редкости или ручные, нормализованные до 100) — как считает сервер */
export function computeEffectiveChances(crate: Pick<AirdropCrateConfig, 'autoChances' | 'items'>): Map<string, number> {
  const map = new Map<string, number>();
  const items = crate.items;
  if (items.length === 0) return map;
  const weights = crate.autoChances
    ? items.map((it) => RARITY_WEIGHT[it.rarity] ?? 20)
    : items.map((it) => Math.max(0, Number(it.manualChance) || 0));
  const total = weights.reduce((a, b) => a + b, 0);
  items.forEach((it, i) =>
    map.set(it.uid, total > 0 ? Number(((weights[i] / total) * 100).toFixed(2)) : Number((100 / items.length).toFixed(2))),
  );
  return map;
}

export function getCratePalette(paletteId: string): AirdropCratePalette {
  return AIRDROP_CRATE_PALETTES.find((p) => p.id === paletteId) ?? AIRDROP_CRATE_PALETTES[0];
}

function newUid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

interface AirdropState {
  crates: AirdropCrateConfig[];
  selectedSlot: AirdropSlot;
  history: AirdropHistoryEntry[];
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  select: (slot: AirdropSlot) => void;
  rename: (slot: AirdropSlot, name: string) => void;
  setAutoChances: (slot: AirdropSlot, auto: boolean) => void;
  addSkin: (slot: AirdropSlot, skin: CatalogSkin) => void;
  removeItem: (slot: AirdropSlot, uid: string) => void;
  setChance: (slot: AirdropSlot, uid: string, chance: number) => void;
  equalize: (slot: AirdropSlot) => void;
  byRarity: (slot: AirdropSlot) => void;
  reset: (slot: AirdropSlot) => Promise<void>;
  /** Бросок на сервере; null — не получилось (тост уже показан) */
  open: (slot: AirdropSlot) => Promise<{ item: AirdropCrateItem; chancePct: number; drop: AirdropHistoryEntry } | null>;
  pushHistory: (entry: AirdropHistoryEntry) => void;
  clearHistory: () => Promise<void>;
  /** Дописать несохранённые правки кейса */
  flush: (slot: AirdropSlot) => Promise<void>;
}

const timers = new Map<AirdropSlot, number>();
const pending = new Map<AirdropSlot, Promise<void>>();
/** Номер последней локальной правки — ответ сервера не перетирает более свежие правки */
const versions = new Map<AirdropSlot, number>();

export const useAirdropStore = create<AirdropState>((set, get) => {
  const crate = (slot: AirdropSlot) => get().crates.find((c) => c.slot === slot);

  const save = (slot: AirdropSlot): Promise<void> => {
    const c = crate(slot);
    if (!c) return Promise.resolve();
    const version = versions.get(slot) ?? 0;
    const p = airdropApi
      .update(slot, {
        name: c.name.trim() || 'Кейс',
        autoChances: c.autoChances,
        items: c.items.map((it) => ({ uid: it.uid, skinId: it.skinId, manualChance: it.manualChance })),
      })
      .then((saved) => {
        if ((versions.get(slot) ?? 0) !== version) return;
        set((s) => ({ crates: s.crates.map((x) => (x.slot === slot ? fromServer(saved) : x)) }));
      })
      .catch((e: unknown) => {
        toast.error(getErrorMessage(e, 'Не удалось сохранить кейс'));
      })
      .finally(() => {
        if (pending.get(slot) === p) pending.delete(slot);
      });
    pending.set(slot, p);
    return p;
  };

  /** Правка на экране + отложенное сохранение */
  const change = (slot: AirdropSlot, fn: (c: AirdropCrateConfig) => AirdropCrateConfig) => {
    versions.set(slot, (versions.get(slot) ?? 0) + 1);
    set((s) => ({ crates: s.crates.map((c) => (c.slot === slot ? fn(c) : c)) }));
    const old = timers.get(slot);
    if (old) window.clearTimeout(old);
    timers.set(
      slot,
      window.setTimeout(() => {
        timers.delete(slot);
        void save(slot);
      }, SAVE_DELAY),
    );
  };

  return {
    crates: [],
    selectedSlot: 1,
    history: [],
    loading: true,
    error: null,

    load: async () => {
      set({ loading: true, error: null });
      try {
        await airdropApi.state();
        if (await importLegacy()) toast.success('Кейсы перенесены на сервер');
        const res = await airdropApi.state();
        set({ crates: res.crates.map(fromServer), history: res.history.map(fromDrop), loading: false });
      } catch (e: unknown) {
        set({ loading: false, error: getErrorMessage(e, 'Не удалось загрузить аирдроп') });
      }
    },

    select: (selectedSlot) => set({ selectedSlot }),

    rename: (slot, name) => change(slot, (c) => ({ ...c, name: name.slice(0, 28) })),

    setAutoChances: (slot, auto) =>
      change(slot, (c) => {
        if (auto) return { ...c, autoChances: true };
        // В ручной режим — с текущими итоговыми шансами, чтобы сумма сразу была 100%
        const eff = computeEffectiveChances(c);
        return { ...c, autoChances: false, items: c.items.map((it) => ({ ...it, manualChance: eff.get(it.uid) ?? it.manualChance })) };
      }),

    addSkin: (slot, skin) =>
      change(slot, (c) => ({
        ...c,
        items: [
          {
            uid: newUid(),
            skinId: skin.id,
            name: skin.name,
            weapon: skin.weapon,
            skinName: skin.skinName,
            category: skin.category,
            rarity: skin.rarity,
            rarityColor: skin.rarityColor,
            rarityLabel: skin.rarityLabel,
            image: skin.image,
            manualChance: c.items.length === 0 ? 100 : 10,
          },
          ...c.items,
        ],
      })),

    removeItem: (slot, uid) => change(slot, (c) => ({ ...c, items: c.items.filter((it) => it.uid !== uid) })),

    setChance: (slot, uid, chance) => {
      const v = Math.max(0, Math.min(100, Number(chance) || 0));
      change(slot, (c) => ({ ...c, autoChances: false, items: c.items.map((it) => (it.uid === uid ? { ...it, manualChance: v } : it)) }));
    },

    equalize: (slot) =>
      change(slot, (c) => {
        if (!c.items.length) return c;
        const eq = Number((100 / c.items.length).toFixed(2));
        return { ...c, autoChances: false, items: c.items.map((it) => ({ ...it, manualChance: eq })) };
      }),

    byRarity: (slot) =>
      change(slot, (c) => {
        const eff = computeEffectiveChances({ ...c, autoChances: true });
        return { ...c, autoChances: false, items: c.items.map((it) => ({ ...it, manualChance: eff.get(it.uid) ?? 0 })) };
      }),

    reset: async (slot) => {
      const old = timers.get(slot);
      if (old) window.clearTimeout(old);
      timers.delete(slot);
      versions.set(slot, (versions.get(slot) ?? 0) + 1);
      try {
        const saved = await airdropApi.reset(slot);
        set((s) => ({ crates: s.crates.map((x) => (x.slot === slot ? fromServer(saved) : x)) }));
        toast.success('Кейс сброшен к базовому набору');
      } catch (e: unknown) {
        toast.error(getErrorMessage(e, 'Не удалось сбросить кейс'));
      }
    },

    flush: async (slot) => {
      const t = timers.get(slot);
      if (t) {
        window.clearTimeout(t);
        timers.delete(slot);
        await save(slot);
      } else {
        await pending.get(slot);
      }
    },

    open: async (slot) => {
      try {
        await get().flush(slot);
        const res = await airdropApi.open(slot);
        return { item: res.item, chancePct: res.chancePct, drop: fromDrop(res.drop) };
      } catch (e: unknown) {
        toast.error(getErrorMessage(e, 'Не удалось открыть кейс'));
        return null;
      }
    },

    pushHistory: (entry) => set((s) => ({ history: [entry, ...s.history.filter((h) => h.id !== entry.id)].slice(0, 30) })),

    clearHistory: async () => {
      try {
        await airdropApi.clearHistory();
        set({ history: [] });
      } catch (e: unknown) {
        toast.error(getErrorMessage(e, 'Не удалось очистить историю'));
      }
    },
  };
});
