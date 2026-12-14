import { create } from 'zustand';
import { sitesApi, type SiteInput, type StreamerSite } from '../api/sites.api';
import type { DepositCurrency } from '../utils/depositLedger';

const ASSIGN_KEY = 'strogo-giveaway-sites';
const RANGE_KEY = 'strogo-deposit-range';
const DEP_ASSIGN_KEY = 'strogo-giveaway-deposits';

/** Диапазон суммы депа для колеса: от–до с шагом. */
export interface DepositRange {
  enabled: boolean;
  /** range — от/до/шаг, list — свои суммы */
  mode: 'range' | 'list';
  list: number[];
  min: number;
  max: number;
  step: number;
  currency: DepositCurrency;
}

export interface GiveawayDeposit {
  amount: number;
  currency: DepositCurrency;
}

export const DEFAULT_DEPOSIT_RANGE: DepositRange = { enabled: false, mode: 'range', list: [], min: 5000, max: 10000, step: 1000, currency: 'RUB' };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? ({ ...fallback, ...(JSON.parse(raw) as object) } as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

const MAX_WHEEL_AMOUNTS = 16;

/** Суммы для колеса из диапазона. Слишком много шагов — берём ровно разнесённые, кратные шагу. */
export function depositWheelAmounts(range: DepositRange): number[] {
  if (range.mode === 'list') {
    return [...new Set((range.list ?? []).filter((v) => v > 0))].sort((a, b) => a - b).slice(0, MAX_WHEEL_AMOUNTS);
  }
  const { min, max, step } = range;
  if (!(min > 0) || !(max > min) || !(step > 0)) return [];
  const all: number[] = [];
  for (let v = min; v <= max + 1e-9 && all.length < 2000; v += step) all.push(Math.round(v * 100) / 100);
  if (all[all.length - 1] !== max) all.push(max);
  if (all.length <= MAX_WHEEL_AMOUNTS) return all;
  const picked = new Set<number>();
  for (let i = 0; i < MAX_WHEEL_AMOUNTS; i++) {
    picked.add(all[Math.round((i * (all.length - 1)) / (MAX_WHEEL_AMOUNTS - 1))]);
  }
  return [...picked];
}

function readAssignments(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ASSIGN_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeAssignments(map: Record<string, string>) {
  try {
    // Храним только последние 50 розыгрышей — дальше не нужно
    const entries = Object.entries(map).slice(-50);
    localStorage.setItem(ASSIGN_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* ignore */
  }
}

interface SitesState {
  sites: StreamerSite[];
  loaded: boolean;
  loading: boolean;
  /** giveawayId → имя сайта (по имени, чтобы запись депа совпадала со списком) */
  giveawaySites: Record<string, string>;
  managerOpen: boolean;
  depositRange: DepositRange;
  /** giveawayId → выпавшая сумма депа */
  giveawayDeposits: Record<string, GiveawayDeposit>;
  setDepositRange: (next: Partial<DepositRange>) => void;
  assignDeposit: (giveawayId: string, value: GiveawayDeposit | null) => void;
  load: (force?: boolean) => Promise<void>;
  create: (body: SiteInput & { name: string }) => Promise<StreamerSite>;
  update: (id: string, body: SiteInput) => Promise<StreamerSite>;
  remove: (id: string) => Promise<void>;
  assign: (giveawayId: string, siteName: string | null) => void;
  openManager: () => void;
  closeManager: () => void;
}

export const useSitesStore = create<SitesState>((set, get) => ({
  sites: [],
  loaded: false,
  loading: false,
  giveawaySites: readAssignments(),
  managerOpen: false,
  depositRange: readJson<DepositRange>(RANGE_KEY, DEFAULT_DEPOSIT_RANGE),
  giveawayDeposits: readJson<Record<string, GiveawayDeposit>>(DEP_ASSIGN_KEY, {}),

  setDepositRange: (next) => {
    set((s) => {
      const depositRange = { ...s.depositRange, ...next };
      writeJson(RANGE_KEY, depositRange);
      return { depositRange };
    });
  },

  assignDeposit: (giveawayId, value) => {
    set((s) => {
      const next = { ...s.giveawayDeposits };
      if (value) next[giveawayId] = value;
      else delete next[giveawayId];
      writeJson(DEP_ASSIGN_KEY, Object.fromEntries(Object.entries(next).slice(-50)));
      return { giveawayDeposits: next };
    });
  },

  load: async (force = false) => {
    if (get().loading || (get().loaded && !force)) return;
    set({ loading: true });
    try {
      const sites = await sitesApi.list();
      set({ sites: Array.isArray(sites) ? sites : [], loaded: true });
    } catch {
      set({ loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  create: async (body) => {
    const site = await sitesApi.create(body);
    set((s) => ({ sites: [...s.sites, site] }));
    return site;
  },

  update: async (id, body) => {
    const prevName = get().sites.find((x) => x.id === id)?.name;
    const site = await sitesApi.patch(id, body);
    set((s) => {
      // Переименовали — переносим привязки розыгрышей на новое имя
      const giveawaySites =
        prevName && prevName !== site.name
          ? Object.fromEntries(Object.entries(s.giveawaySites).map(([g, n]) => [g, n === prevName ? site.name : n]))
          : s.giveawaySites;
      if (giveawaySites !== s.giveawaySites) writeAssignments(giveawaySites);
      return { sites: s.sites.map((x) => (x.id === id ? site : x)), giveawaySites };
    });
    return site;
  },

  remove: async (id) => {
    await sitesApi.remove(id);
    set((s) => ({ sites: s.sites.filter((x) => x.id !== id) }));
  },

  assign: (giveawayId, siteName) => {
    set((s) => {
      const next = { ...s.giveawaySites };
      if (siteName) next[giveawayId] = siteName;
      else delete next[giveawayId];
      writeAssignments(next);
      return { giveawaySites: next };
    });
  },

  openManager: () => {
    set({ managerOpen: true });
    void get().load();
  },
  closeManager: () => set({ managerOpen: false }),
}));

/** Сайт по имени из записи депа (без учёта регистра). */
export function findSiteByName(sites: StreamerSite[], name: string | null | undefined): StreamerSite | undefined {
  const key = (name ?? '').trim().toLowerCase();
  if (!key) return undefined;
  return sites.find((s) => s.name.trim().toLowerCase() === key);
}

/** Сайт, привязанный к розыгрышу (для автозаполнения записи депа). */
export function siteForGiveaway(giveawayId: string | null | undefined): string {
  if (!giveawayId) return '';
  return useSitesStore.getState().giveawaySites[giveawayId] ?? '';
}

/** Сумма депа, выпавшая на колесе для розыгрыша (для автозаполнения записи). */
export function depositForGiveaway(giveawayId: string | null | undefined): GiveawayDeposit | null {
  if (!giveawayId) return null;
  return useSitesStore.getState().giveawayDeposits[giveawayId] ?? null;
}
