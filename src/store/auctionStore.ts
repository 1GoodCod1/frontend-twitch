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
  '#FF9E80', // Peach
  '#C084FC', // Lilac
  '#6EE7B7', // Mint
  '#38BDF8', // Sky
  '#F472B6', // Rose
  '#FBBF24', // Amber
  '#34D399', // Emerald
  '#818CF8', // Indigo
  '#FB7185', // Coral
  '#A78BFA', // Violet
  '#2DD4BF', // Teal
  '#FDE047', // Yellow
];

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

      return {
        title: parsed.title || 'Аукцион',
        currency: parsed.currency || '₽',
        lots: Array.isArray(parsed.lots) ? parsed.lots : [],
        timerSeconds,
        initialTimerSeconds: initialTimer,
        timerEndTime,
        status,
        winner: parsed.winner || null,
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
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

const initial = loadInitialState();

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

  // 2. Поиск по существующим названиям лотов (нечувствительно к регистру)
  if (lots.length > 0) {
    const matched = lots.find((l) => {
      const lotTitle = l.title.toLowerCase().trim();
      if (!lotTitle) return false;
      return lower.includes(lotTitle) || (lotTitle.length >= 3 && lotTitle.includes(lower));
    });
    if (matched) {
      return { matchedLot: matched, newLotTitle: '' };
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
    set({ title });
    saveState({ ...get(), title });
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
    const colorIndex = lots.length % LOT_COLORS.length;
    const newLot: AuctionLot = {
      id: Math.random().toString(36).substring(2, 9),
      title: title.trim(),
      amount: Math.max(0, Math.round(amount)),
      color: LOT_COLORS[colorIndex],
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
      const match = line.match(/^(.*?)(?:[\s,;:-]+(\d+(?:[.,]\d+)?))?$/);
      if (!match) return;
      const title = match[1]?.trim();
      if (!title) return;
      const amtStr = match[2]?.replace(',', '.');
      const amount = amtStr ? Math.max(0, Math.round(parseFloat(amtStr))) : 0;
      const colorIndex = (lots.length + count) % LOT_COLORS.length;

      newLots.push({
        id: Math.random().toString(36).substring(2, 9),
        title,
        amount,
        color: LOT_COLORS[colorIndex],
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
    set({ status: 'running', timerSeconds: currentTimer, timerEndTime });
    saveState({ ...get(), status: 'running', timerSeconds: currentTimer, timerEndTime });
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
