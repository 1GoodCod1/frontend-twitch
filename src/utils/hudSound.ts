/**
 * Звуки интерфейса панели стримера (Web Audio API).
 *
 * Файлы в public/sounds/ — Kenney Interface Sounds, CC0.
 * Громкость в sounds.json ниже, чтобы клики не били по ушам.
 * Для звука без файла играет синтезированный вариант. Выключатель — в localStorage.
 */
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'strogo-hud-sound';
const MASTER = 0.55;

let ctx: AudioContext | null = null;
let enabled = readEnabled();
const listeners = new Set<() => void>();

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function audio(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

type ToneOpts = {
  type?: OscillatorType;
  from: number;
  to?: number;
  at?: number;
  dur: number;
  vol?: number;
};

function tone(ac: AudioContext, { type = 'sine', from, to, at = 0, dur, vol = 0.2 }: ToneOpts) {
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol * MASTER, t0 + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export type HudSoundName = 'click' | 'select' | 'launch' | 'tick' | 'tickUrgent' | 'win' | 'deny' | 'cash' | 'join';

type Manifest = { volume?: number; files?: Partial<Record<HudSoundName, string | null>> };

const MANIFEST_URL = '/sounds/sounds.json';
let manifest: Manifest | null = null;
let manifestRequested = false;
const buffers = new Map<HudSoundName, AudioBuffer>();

/** Один раз читаем манифест и декодируем перечисленные файлы. Нет манифеста — молча остаёмся на синтезе. */
function loadFiles(ac: AudioContext) {
  if (manifestRequested) return;
  manifestRequested = true;
  void fetch(MANIFEST_URL, { cache: 'no-cache' })
    .then((res) => (res.ok ? (res.json() as Promise<Manifest>) : null))
    .then((data) => {
      if (!data?.files) return;
      manifest = data;
      for (const [name, file] of Object.entries(data.files) as [HudSoundName, string | null][]) {
        if (!file) continue;
        const url = /^(https?:)?\//.test(file) ? file : `/sounds/${file}`;
        void fetch(url)
          .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(url))))
          .then((raw) => ac.decodeAudioData(raw))
          .then((buffer) => buffers.set(name, buffer))
          .catch(() => {
            /* битый или отсутствующий файл — остаётся синтез */
          });
      }
    })
    .catch(() => {});
}

function playBuffer(ac: AudioContext, buffer: AudioBuffer) {
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const gain = ac.createGain();
  gain.gain.value = Math.max(0, Math.min(1.5, manifest?.volume ?? 0.8));
  src.connect(gain).connect(ac.destination);
  src.start();
}

function play(name: HudSoundName, synth: (ac: AudioContext) => void) {
  try {
    const ac = audio();
    if (!ac) return;
    loadFiles(ac);
    const buffer = buffers.get(name);
    if (buffer) playBuffer(ac, buffer);
    else synth(ac);
  } catch {
    /* звук не критичен */
  }
}

export const hudSound = {
  /** Нажатие на кнопку или выбор пункта — звук select из public/sounds. */
  click() {
    play('select', (ac) => {
      tone(ac, { type: 'sine', from: 880, to: 660, dur: 0.045, vol: 0.08 });
    });
  },

  /** Автоматические события (лента остановилась, шар упал) — без звука, чтобы не надоедало. */
  select() {},
  launch() {},
  tick(urgent?: boolean) {
    void urgent;
  },
  win() {},
  deny() {},
  cash() {},
  join() {},

  isEnabled: () => enabled,

  setEnabled(next: boolean) {
    enabled = next;
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'on' : 'off');
    } catch {
      /* ignore */
    }
    listeners.forEach((fn) => fn());
    if (next) hudSound.click();
  },
};

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Состояние выключателя звука для React. */
export function useHudSoundEnabled(): [boolean, (next: boolean) => void] {
  const on = useSyncExternalStore(subscribe, hudSound.isEnabled, () => true);
  return [on, hudSound.setEnabled];
}
