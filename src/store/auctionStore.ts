import { create } from 'zustand';
import toast from 'react-hot-toast';
import { auctionSound } from '../utils/auctionSound';
import type { IncomingDonationEvent } from '../services/donationAlertsService';

export interface AuctionLot {
  id: string;
  title: string;
  amount: number;
  color: string;
  addedBy?: string;
  createdAt: number;
}

export type AuctionViewMode = 'grid' | 'wheel';
export type AuctionStatus = 'idle' | 'running' | 'paused' | 'finished';

export const LOT_COLORS = [
  '#E06A45',
  '#2F8F86',
  '#D4923A',
  '#5B6FD6',
  '#D45B86',
  '#3A86C8',
  '#C46A32',
  '#5C9A62',
  '#9A62C0',
  '#2A8FA0',
  '#C47A58',
  '#6E78B8',
];

/** Прошлая палитра — чтобы уже сохранённые лоты получили новые цвета на тех же местах. */
const PREVIOUS_LOT_COLORS = [
  '#FF9E80',
  '#C084FC',
  '#6EE7B7',
  '#38BDF8',
  '#F472B6',
  '#FBBF24',
  '#34D399',
  '#818CF8',
  '#FB7185',
  '#A78BFA',
  '#2DD4BF',
  '#FDE047',
];

function migrateLotColor(color: string, index: number): string {
  const key = color.toLowerCase();
  if (LOT_COLORS.some((c) => c.toLowerCase() === key)) return color;
  const prev = PREVIOUS_LOT_COLORS.findIndex((c) => c.toLowerCase() === key);
  if (prev >= 0) return LOT_COLORS[prev % LOT_COLORS.length];
  return LOT_COLORS[index % LOT_COLORS.length];
}

/** Надёжный id лота (раньше 7 случайных символов) */
function newLotId(): string {
  try {
    return crypto.randomUUID().slice(0, 12);
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
}

function shuffleColors(colors: string[]): string[] {
  const copy = [...colors];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Случайный свободный цвет. Когда палитра кончилась — снова случайный, но не как у предыдущего лота. */
function pickColor(lots: AuctionLot[]): string {
  const used = new Set(lots.map((lot) => lot.color.toLowerCase()));
  let pool = LOT_COLORS.filter((color) => !used.has(color.toLowerCase()));
  if (pool.length === 0) {
    const last = lots[lots.length - 1]?.color.toLowerCase();
    pool = LOT_COLORS.filter((color) => color.toLowerCase() !== last);
  }
  return pool[Math.floor(Math.random() * pool.length)] ?? LOT_COLORS[0];
}

/** Перемешанная колода на все лоты, чтобы одинаковые игры не шли одним цветом. */
function dealRandomColors(count: number): string[] {
  const dealt: string[] = [];
  let bag = shuffleColors(LOT_COLORS);
  while (dealt.length < count) {
    if (bag.length === 0) bag = shuffleColors(LOT_COLORS);
    let color = bag.pop() as string;
    if (dealt.length > 0 && color === dealt[dealt.length - 1]) {
      const other = bag.pop();
      if (other) {
        bag.push(color);
        color = other;
      }
    }
    dealt.push(color);
  }
  return dealt;
}

/**
 * Строка массовой вставки → название и сумма.
 * «Игра - 500», «Игра: 500», «Игра, 500», «Игра 500₽», «Игра 500».
 * Год в конце («Cyberpunk 2077», «FIFA 2024») — часть названия, а не сумма.
 */
export function parseBulkLine(line: string): { title: string; amount: number } | null {
  const raw = line.trim();
  if (!raw) return null;
  // Сумма: «500», «1 200» (пробел между тысячами), «99,5»
  const AMT = String.raw`(\d{1,3}(?:[ \u00a0]\d{3})+|\d+(?:[.,]\d+)?)`;
  const CUR = String.raw`(?:₽|р\.?|руб\.?|rub|\$|€|pts)`;
  const num = (x: string) => Math.round(parseFloat(x.replace(/[ \u00a0]/g, '').replace(',', '.')));
  // Явный разделитель: «Игра - 500», «Игра: 500», «Игра, 500»
  const sep = raw.match(new RegExp(`^(.*?\\S)\\s*[-–—:;,=|\\t]\\s*${AMT}\\s*${CUR}?$`, 'i'));
  if (sep) return { title: sep[1].trim(), amount: num(sep[2]) };
  // С валютой: «Hades 500₽»
  const withCur = raw.match(new RegExp(`^(.*?\\S)\\s+${AMT}\\s*${CUR}$`, 'i'));
  if (withCur) return { title: withCur[1].trim(), amount: num(withCur[2]) };
  // Просто через пробел: «Фильм 3 350». Одна цифра («Dota 2») и год («Cyberpunk 2077») — часть названия
  const space = raw.match(/^(.*?\S)\s+(\d+)$/);
  if (space && Number(space[2]) >= 10 && !/^(19|20)\d{2}$/.test(space[2])) {
    return { title: space[1].trim(), amount: Number(space[2]) };
  }
  return { title: raw, amount: 0 };
}

const STORAGE_KEY = 'strogo-tv-auction-state-v3';
const LEGACY_STORAGE_KEY = 'vibeloot-auction-state-v3';

interface AuctionState {
  title: string;
  currency: string;
  lots: AuctionLot[];
  timerSeconds: number;
  initialTimerSeconds: number;
  timerEndTime: number | null; // timestamp ms для точного отсчета при перезагрузке
  status: AuctionStatus;
  antiSnipe: boolean;
  antiSnipeSeconds: number;
  antiSnipeThreshold: number;
  viewMode: AuctionViewMode;
  winner: AuctionLot | null;
  channel: string;
  soundEnabled: boolean;

  // Настройки крутки колеса
  spinDuration: number; // в секундах (1-60)
  setSpinDuration: (sec: number) => void;
  isEliminationMode: boolean; // Режим на выбывание
  setIsEliminationMode: (val: boolean) => void;

  // Валюта
  setCurrency: (curr: string) => void;

  // Интеграции
  daToken: string;
  daConnected: boolean;
  daEnabled: boolean;
  twitchEnabled: boolean;
  autoCreateLotsFromDonations: boolean;
  twitchPointsRate: number; // 100 баллов = 1 руб/pt
  recentDonations: IncomingDonationEvent[];

  setDaToken: (token: string) => void;
  setDaConnected: (connected: boolean) => void;
  setDaEnabled: (enabled: boolean) => void;
  setTwitchEnabled: (enabled: boolean) => void;
  setAutoCreateLots: (val: boolean) => void;
  setTwitchPointsRate: (rate: number) => void;
  handleIncomingDonation: (event: IncomingDonationEvent) => void;
  dismissDonation: (id: string) => void;

  // Actions
  setTitle: (title: string) => void;
  setChannel: (channel: string) => void;
  setViewMode: (mode: AuctionViewMode) => void;
  setSoundEnabled: (enabled: boolean) => void;
  toggleAntiSnipe: () => void;

  addLot: (title: string, amount?: number, addedBy?: string) => void;
  updateLot: (lotId: string, patch: Partial<Pick<AuctionLot, 'title' | 'amount' | 'color'>>) => void;
  addLotsBulk: (text: string) => number;
  addBid: (lotId: string, amount: number, bidder?: string) => void;
  removeLot: (lotId: string) => void;
  /** Вернуть удалённые лоты (кнопка «Вернуть» в уведомлении) */
  restoreLots: (lots: AuctionLot[]) => void;
  clearLots: () => void;

  // Timer
  setTimerSeconds: (seconds: number) => void;
  adjustTimer: (seconds: number) => void;
  startTimer: () => void;
  pauseTimer: () => void;
  resetTimer: () => void;
  tickTimer: () => void;

  // Winner
  setWinner: (lot: AuctionLot | null) => void;
  spinWheelWinner: () => AuctionLot | null;
  resetWinner: () => void;
}

let pendingColorSave = false;

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const initialTimer = typeof parsed.initialTimerSeconds === 'number' ? parsed.initialTimerSeconds : 300;
      let status: AuctionStatus = parsed.status || 'idle';
      let timerSeconds: number = typeof parsed.timerSeconds === 'number' ? parsed.timerSeconds : initialTimer;
      let timerEndTime: number | null = typeof parsed.timerEndTime === 'number' ? parsed.timerEndTime : null;

      // Если таймер был запущен во время перезагрузки страницы
      if (status === 'running' && timerEndTime) {
        const remaining = Math.max(0, Math.ceil((timerEndTime - Date.now()) / 1000));
        if (remaining > 0) {
          timerSeconds = remaining;
          status = 'running';
        } else {
          timerSeconds = 0;
          status = 'finished';
          timerEndTime = null;
        }
      }

      const storedLots: AuctionLot[] = Array.isArray(parsed.lots)
        ? parsed.lots.map((lot: AuctionLot, index: number) => ({
            ...lot,
            color: typeof lot.color === 'string' ? migrateLotColor(lot.color, index) : LOT_COLORS[index % LOT_COLORS.length],
          }))
        : [];
      if (!parsed.colorsRandomized && storedLots.length > 0) {
        const dealt = dealRandomColors(storedLots.length);
        storedLots.forEach((lot, index) => {
          lot.color = dealt[index];
        });
        pendingColorSave = true;
      }

      return {
        title: parsed.title || 'Аукцион',
        currency: parsed.currency || '₽',
        lots: storedLots,
        timerSeconds,
        initialTimerSeconds: initialTimer,
        timerEndTime,
        status,
        winner: parsed.winner
          ? {
              ...parsed.winner,
              color:
                storedLots.find((lot) => lot.id === parsed.winner.id)?.color ??
                (typeof parsed.winner.color === 'string' ? migrateLotColor(parsed.winner.color, 0) : LOT_COLORS[0]),
            }
          : null,
        antiSnipe: parsed.antiSnipe ?? false,
        channel: parsed.channel || '',
        soundEnabled: parsed.soundEnabled ?? true,
        spinDuration: typeof parsed.spinDuration === 'number' ? parsed.spinDuration : 6,
        isEliminationMode: parsed.isEliminationMode ?? false,
        daToken: parsed.daToken || '',
        daEnabled: parsed.daEnabled ?? true,
        twitchEnabled: parsed.twitchEnabled ?? true,
        autoCreateLotsFromDonations: parsed.autoCreateLotsFromDonations ?? true,
        twitchPointsRate: parsed.twitchPointsRate || 100,
      };
    }
  } catch {
    /* ignore */
  }
  return {
    title: 'Аукцион',
    currency: '₽',
    lots: [],
    timerSeconds: 300,
    initialTimerSeconds: 300,
    timerEndTime: null,
    status: 'idle' as AuctionStatus,
    winner: null,
    antiSnipe: false,
    channel: '',
    soundEnabled: true,
    spinDuration: 6,
    isEliminationMode: false,
    daToken: '',
    daEnabled: true,
    twitchEnabled: true,
    autoCreateLotsFromDonations: true,
    twitchPointsRate: 100,
  };
}

function saveState(state: Partial<AuctionState>) {
  try {
    const data = {
      title: state.title,
      currency: state.currency,
      lots: state.lots,
      timerSeconds: state.timerSeconds,
      initialTimerSeconds: state.initialTimerSeconds,
      timerEndTime: state.timerEndTime,
      status: state.status,
      winner: state.winner,
      antiSnipe: state.antiSnipe,
      channel: state.channel,
      soundEnabled: state.soundEnabled,
      spinDuration: state.spinDuration,
      isEliminationMode: state.isEliminationMode,
      daToken: state.daToken,
      daEnabled: state.daEnabled,
      twitchEnabled: state.twitchEnabled,
      autoCreateLotsFromDonations: state.autoCreateLotsFromDonations,
      twitchPointsRate: state.twitchPointsRate,
      colorsRandomized: true,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

const initial = loadInitialState();
const seenDonationIds = new Set<string>();

function parseDonationMessage(rawMsg: string, lots: AuctionLot[]): {
  matchedLot?: AuctionLot;
  newLotTitle: string;
} {
  const trimmed = rawMsg.trim();
  if (!trimmed) {
    return { newLotTitle: '' };
  }

  const lower = trimmed.toLowerCase();

  // 1. Поиск точного указания номера позиции: "#1", "лот 1", "лот #1", "на 1", "1 лот", "№1"
  const explicitNumMatch =
    lower.match(/^(?:#|№|лот\s*#?|на\s*лот\s*#?|на\s*#?)\s*(\d+)\b/i) ||
    lower.match(/\b(?:#|№|лот\s*#?|на\s*лот\s*#?)\s*(\d+)\b/i);

  if (explicitNumMatch && lots.length > 0) {
    const idx = parseInt(explicitNumMatch[1], 10) - 1;
    const sorted = [...lots].sort((a, b) => b.amount - a.amount);
    if (sorted[idx]) {
      return { matchedLot: sorted[idx], newLotTitle: '' };
    }
  }

  // 2. Поиск по названиям лотов. Точное совпадение важнее; среди «сообщение содержит название» —
  // самое длинное название («Dota 2» важнее «Dota»). Обратное (название содержит сообщение) —
  // только для осмысленных сообщений от 4 символов: иначе «go» попадало в «Gothic».
  if (lots.length > 0) {
    const norm = (x: string) => x.toLowerCase().replace(/\s+/g, ' ').trim();
    const msg = norm(trimmed);
    const exact = lots.find((l) => norm(l.title) === msg);
    if (exact) return { matchedLot: exact, newLotTitle: '' };
    const contained = lots
      .filter((l) => {
        const t = norm(l.title);
        return t.length >= 2 && msg.includes(t);
      })
      .sort((a, b) => b.title.length - a.title.length)[0];
    if (contained) return { matchedLot: contained, newLotTitle: '' };
    if (msg.length >= 4) {
      const partial = lots.filter((l) => norm(l.title).includes(msg));
      if (partial.length === 1) return { matchedLot: partial[0], newLotTitle: '' };
    }
  }

  // 3. Очистка текста для создания нового лота
  let cleaned = trimmed
    .replace(/^([!#№]\s*)/, '')
    .replace(/^(?:\+?\d+(?:[.,]\d+)?\s*(?:руб|р|rub|pts|баллов|\$|€)?\s*(?:на|в|за)?\s*)/i, '')
    .replace(/^(?:на|в|за|лот)\s*#?\s*/i, '')
    .replace(/^([!#]\w+\s*)/, '')
    .trim();

  if (!cleaned) {
    cleaned = trimmed;
  }

  return { newLotTitle: cleaned };
}

export const useAuctionStore = create<AuctionState>((set, get) => ({
  title: initial.title,
  lots: initial.lots,
  timerSeconds: initial.timerSeconds,
  initialTimerSeconds: initial.initialTimerSeconds,
  timerEndTime: initial.timerEndTime,
  status: initial.status,
  antiSnipe: initial.antiSnipe,
  antiSnipeSeconds: 30,
  antiSnipeThreshold: 15,
  viewMode: 'grid',
  winner: initial.winner,
  channel: initial.channel,
  soundEnabled: initial.soundEnabled,

  currency: initial.currency,
  setCurrency: (currency) => {
    const trimmed = currency.trim() || '₽';
    set({ currency: trimmed });
    saveState({ ...get(), currency: trimmed });
  },

  spinDuration: initial.spinDuration,
  setSpinDuration: (spinDuration) => {
    const clamped = Math.max(0.1, Math.min(60, Number(Number(spinDuration).toFixed(1))));
    set({ spinDuration: clamped });
    saveState({ ...get(), spinDuration: clamped });
  },

  isEliminationMode: initial.isEliminationMode,
  setIsEliminationMode: (isEliminationMode) => {
    set({ isEliminationMode });
    saveState({ ...get(), isEliminationMode });
  },

  daToken: initial.daToken,
  daConnected: false,
  daEnabled: initial.daEnabled,
  twitchEnabled: initial.twitchEnabled,
  autoCreateLotsFromDonations: initial.autoCreateLotsFromDonations,
  twitchPointsRate: initial.twitchPointsRate,
  recentDonations: [],

  setDaToken: (daToken) => {
    set({ daToken });
    saveState({ ...get(), daToken });
  },

  setDaConnected: (daConnected) => set({ daConnected }),

  setDaEnabled: (daEnabled) => {
    set({ daEnabled });
    saveState({ ...get(), daEnabled });
  },

  setTwitchEnabled: (twitchEnabled) => {
    set({ twitchEnabled });
    saveState({ ...get(), twitchEnabled });
  },

  setAutoCreateLots: (autoCreateLotsFromDonations) => {
    set({ autoCreateLotsFromDonations });
    saveState({ ...get(), autoCreateLotsFromDonations });
  },

  setTwitchPointsRate: (twitchPointsRate) => {
    set({ twitchPointsRate: Math.max(1, twitchPointsRate) });
    saveState({ ...get(), twitchPointsRate });
  },

  handleIncomingDonation: (event) => {
    const { lots, autoCreateLotsFromDonations, addBid, addLot, daEnabled, twitchEnabled, currency } = get();
    
    // Блокировка при отключенном источнике
    if (event.source === 'donationalerts' && !daEnabled) return;
    if ((event.source === 'twitch_points' || event.source === 'twitch_chat') && !twitchEnabled) return;

    const amount = Number(event.amount) || 0;
    if (amount <= 0 && event.source !== 'test') return;
    // Повторная доставка того же доната (переподключение сокета) не должна задваивать ставку
    if (event.id && seenDonationIds.has(event.id)) return;
    if (event.id) {
      seenDonationIds.add(event.id);
      if (seenDonationIds.size > 500) seenDonationIds.delete(seenDonationIds.values().next().value as string);
    }

    const { matchedLot, newLotTitle } = parseDonationMessage(event.message || '', lots);

    if (matchedLot) {
      addBid(matchedLot.id, amount, event.username);
      toast.success(`⚡ +${amount.toLocaleString()} ${currency} на «${matchedLot.title}» (${event.username})`);
    } else if (autoCreateLotsFromDonations || lots.length === 0) {
      const finalTitle = newLotTitle.trim() || `Лот от ${event.username || 'Зрителя'}`;
      addLot(finalTitle, amount, event.username);
      toast.success(`🎉 Создан новый лот: «${finalTitle}» (+${amount.toLocaleString()} ${currency})`);
    }

    set((state) => ({
      recentDonations: [event, ...state.recentDonations.slice(0, 4)],
    }));
  },

  dismissDonation: (id) => {
    set((state) => ({
      recentDonations: state.recentDonations.filter((d) => d.id !== id),
    }));
  },

  setTitle: (title) => {
    const clean = title.slice(0, 80);
    set({ title: clean });
    saveState({ ...get(), title: clean.trim() || 'Аукцион' });
  },

  setChannel: (channel) => {
    set({ channel });
    saveState({ ...get(), channel });
  },

  setViewMode: (viewMode) => set({ viewMode }),

  setSoundEnabled: (soundEnabled) => {
    set({ soundEnabled });
    saveState({ ...get(), soundEnabled });
  },

  toggleAntiSnipe: () => {
    const next = !get().antiSnipe;
    set({ antiSnipe: next });
    saveState({ ...get(), antiSnipe: next });
  },

  addLot: (title, amount = 0, addedBy) => {
    const { lots, soundEnabled } = get();
    const clean = title.trim().slice(0, 120);
    if (!clean) return;
    const newLot: AuctionLot = {
      id: newLotId(),
      title: clean,
      amount: Math.max(0, Math.round(Number(amount) || 0)),
      color: pickColor(lots),
      addedBy,
      createdAt: Date.now(),
    };
    const nextLots = [...lots, newLot];
    set({ lots: nextLots });
    saveState({ ...get(), lots: nextLots });
    if (soundEnabled) auctionSound.bidAdded();
  },

  updateLot: (lotId, patch) => {
    const { lots, winner } = get();
    const nextLots = lots.map((l) => (l.id === lotId ? { ...l, ...patch } : l));
    const nextWinner = winner?.id === lotId ? { ...winner, ...patch } : winner;
    set({ lots: nextLots, winner: nextWinner });
    saveState({ ...get(), lots: nextLots, winner: nextWinner });
  },

  addLotsBulk: (text) => {
    const lines = text
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return 0;

    const { lots, soundEnabled } = get();
    let count = 0;
    const newLots: AuctionLot[] = [];

    lines.forEach((line) => {
      const parsed = parseBulkLine(line);
      if (!parsed || !parsed.title) return;
      newLots.push({
        id: newLotId(),
        title: parsed.title.slice(0, 120),
        amount: Math.max(0, parsed.amount || 0),
        color: pickColor([...lots, ...newLots]),
        createdAt: Date.now() + count,
      });
      count++;
    });

    if (newLots.length > 0) {
      const nextLots = [...lots, ...newLots];
      set({ lots: nextLots });
      saveState({ ...get(), lots: nextLots });
      if (soundEnabled) auctionSound.bidAdded();
    }
    return count;
  },

  addBid: (lotId, amount, _bidder) => {
    const {
      lots,
      status,
      timerSeconds,
      antiSnipe,
      antiSnipeThreshold,
      antiSnipeSeconds,
      soundEnabled,
    } = get();

    if (amount <= 0) return;

    let antiSnipeTriggered = false;
    let newTimer = timerSeconds;
    let newEndTime = get().timerEndTime;

    // Анти-снайп продление таймера
    if (status === 'running' && antiSnipe && timerSeconds <= antiSnipeThreshold) {
      newTimer = timerSeconds + antiSnipeSeconds;
      newEndTime = Date.now() + newTimer * 1000;
      antiSnipeTriggered = true;
    }

    const nextLots = lots.map((l) => {
      if (l.id === lotId) {
        return { ...l, amount: l.amount + Math.round(amount) };
      }
      return l;
    });

    set({
      lots: nextLots,
      timerSeconds: newTimer,
      timerEndTime: newEndTime,
    });
    saveState({ ...get(), lots: nextLots, timerSeconds: newTimer, timerEndTime: newEndTime });

    if (soundEnabled) {
      if (antiSnipeTriggered) {
        auctionSound.antiSnipe();
      } else {
        auctionSound.bidAdded();
      }
    }
  },

  removeLot: (lotId) => {
    const { lots, winner } = get();
    const nextLots = lots.filter((l) => l.id !== lotId);
    const nextWinner = winner?.id === lotId ? null : winner;
    set({ lots: nextLots, winner: nextWinner });
    saveState({ ...get(), lots: nextLots, winner: nextWinner });
  },

  restoreLots: (restored) => {
    const { lots } = get();
    const ids = new Set(lots.map((l) => l.id));
    const nextLots = [...lots, ...restored.filter((l) => !ids.has(l.id))];
    set({ lots: nextLots });
    saveState({ ...get(), lots: nextLots });
  },

  clearLots: () => {
    set({ lots: [], winner: null });
    saveState({ ...get(), lots: [], winner: null });
  },

  setTimerSeconds: (seconds) => {
    const clamped = Math.max(0, Math.round(seconds));
    const isRunning = get().status === 'running';
    const timerEndTime = isRunning ? Date.now() + clamped * 1000 : null;
    set({ timerSeconds: clamped, initialTimerSeconds: clamped, timerEndTime });
    saveState({ ...get(), timerSeconds: clamped, initialTimerSeconds: clamped, timerEndTime });
  },

  adjustTimer: (seconds) => {
    const { timerSeconds, status } = get();
    const next = Math.max(0, timerSeconds + seconds);
    const timerEndTime = status === 'running' ? Date.now() + next * 1000 : null;
    set({ timerSeconds: next, timerEndTime });
    saveState({ ...get(), timerSeconds: next, timerEndTime });
  },

  startTimer: () => {
    const { status, timerSeconds, initialTimerSeconds, soundEnabled } = get();
    if (status === 'running') return;
    const currentTimer = timerSeconds <= 0 ? initialTimerSeconds : timerSeconds;
    const timerEndTime = Date.now() + currentTimer * 1000;
    // Новый раунд после завершённого — прошлый победитель больше не показывается
    const winner = status === 'finished' ? null : get().winner;
    set({ status: 'running', timerSeconds: currentTimer, timerEndTime, winner });
    saveState({ ...get(), status: 'running', timerSeconds: currentTimer, timerEndTime, winner });
    if (soundEnabled) auctionSound.start();
  },

  pauseTimer: () => {
    const { status, timerEndTime, timerSeconds, soundEnabled } = get();
    if (status !== 'running') return;
    const currentTimer = timerEndTime ? Math.max(0, Math.ceil((timerEndTime - Date.now()) / 1000)) : timerSeconds;
    set({ status: 'paused', timerSeconds: currentTimer, timerEndTime: null });
    saveState({ ...get(), status: 'paused', timerSeconds: currentTimer, timerEndTime: null });
    if (soundEnabled) auctionSound.pause();
  },

  resetTimer: () => {
    const { initialTimerSeconds } = get();
    set({ status: 'idle', timerSeconds: initialTimerSeconds, timerEndTime: null, winner: null });
    saveState({ ...get(), status: 'idle', timerSeconds: initialTimerSeconds, timerEndTime: null, winner: null });
  },

  tickTimer: () => {
    const { status, timerEndTime, timerSeconds, lots, soundEnabled } = get();
    if (status !== 'running') return;

    let remaining: number;
    if (timerEndTime) {
      remaining = Math.max(0, Math.ceil((timerEndTime - Date.now()) / 1000));
    } else {
      remaining = Math.max(0, timerSeconds - 1);
    }

    if (remaining <= 0) {
      // Аукцион завершён
      const sorted = [...lots].sort((a, b) => b.amount - a.amount);
      const topWinner = sorted.length > 0 && sorted[0].amount > 0 ? sorted[0] : null;

      set({
        status: 'finished',
        timerSeconds: 0,
        timerEndTime: null,
        winner: topWinner,
      });
      saveState({ ...get(), status: 'finished', timerSeconds: 0, timerEndTime: null, winner: topWinner });
      if (soundEnabled) auctionSound.winner();
      return;
    }

    set({ timerSeconds: remaining });

    if (soundEnabled && remaining <= 5 && remaining > 0) {
      auctionSound.tick();
    }
  },

  setWinner: (winner) => {
    set({ winner });
    saveState({ ...get(), winner });
  },

  spinWheelWinner: () => {
    const { lots, soundEnabled } = get();
    const activeLots = lots.filter((l) => l.amount > 0);
    if (activeLots.length === 0) return null;

    const totalWeight = activeLots.reduce((acc, l) => acc + l.amount, 0);
    let rand = Math.random() * totalWeight;

    let selected: AuctionLot = activeLots[0];
    for (const lot of activeLots) {
      if (rand < lot.amount) {
        selected = lot;
        break;
      }
      rand -= lot.amount;
    }

    set({ winner: selected, status: 'finished', timerEndTime: null });
    saveState({ ...get(), winner: selected, status: 'finished', timerEndTime: null });
    if (soundEnabled) auctionSound.winner();
    return selected;
  },

  resetWinner: () => {
    set({ winner: null });
    saveState({ ...get(), winner: null });
  },
}));

if (pendingColorSave) {
  saveState(useAuctionStore.getState());
  pendingColorSave = false;
}
