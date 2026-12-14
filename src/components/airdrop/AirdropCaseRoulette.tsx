import { useEffect, useMemo, useRef, useState } from 'react';
import { hudSound } from '../../utils/hudSound';
import {
  computeEffectiveChances,
  type AirdropCrateConfig,
  type AirdropCrateItem,
} from '../../store/airdropStore';

const TILE_W = 164;
const TILE_GAP = 8;
const STEP = TILE_W + TILE_GAP;
const TOTAL_TILES = 68;
const WIN_INDEX = 52;
const SPIN_MS = 5600;

let sharedAudioCtx: AudioContext | null = null;
function getAudio(): AudioContext | null {
  if (!hudSound.isEnabled() || typeof window === 'undefined') return null;
  if (!sharedAudioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') void sharedAudioCtx.resume();
  return sharedAudioCtx;
}

let cachedNoiseBuffer: AudioBuffer | null = null;
function getNoiseBuffer(ac: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ac.sampleRate) {
    return cachedNoiseBuffer;
  }
  const len = Math.floor(ac.sampleRate * 1.4);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  // Смесь белого и мягкого коричневого шума для натурального звучания ветра и грунта
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.08 * white) / 1.08;
    data[i] = white * 0.55 + last * 1.8;
  }
  cachedNoiseBuffer = buf;
  return buf;
}

let cachedSaturatorCurve: Float32Array<ArrayBuffer> | null = null;
function getSaturatorCurve(): Float32Array<ArrayBuffer> {
  if (cachedSaturatorCurve) return cachedSaturatorCurve;
  const n = 256;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 2.4);
  }
  cachedSaturatorCurve = curve;
  return curve;
}

/**
 * Реалистичный многослойный звук падения тяжёлого металлического кейса на землю:
 * 1) Свист рассекаемого воздуха во время падения
 * 2) Глухой саб-бас удар о грунт + плотный мид-панч
 * 3) Выброс земли и рассыпающегося гравия/камней
 * 4) Короткий металлический лязг замков + повторная микро-посадка после отскока
 */
export function playCrateDropSequenceSfx(impactDelaySec = 0.61) {
  try {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const tHit = now + impactDelaySec;
    const noiseBuf = getNoiseBuffer(ac);

    // 1. Свист воздуха при падении (0.04s -> tHit)
    const whooshSrc = ac.createBufferSource();
    whooshSrc.buffer = noiseBuf;
    const whooshFilter = ac.createBiquadFilter();
    whooshFilter.type = 'bandpass';
    whooshFilter.Q.setValueAtTime(1.8, now);
    whooshFilter.frequency.setValueAtTime(860, now + 0.04);
    whooshFilter.frequency.exponentialRampToValueAtTime(210, tHit);

    const whooshGain = ac.createGain();
    whooshGain.gain.setValueAtTime(0.0001, now + 0.04);
    whooshGain.gain.exponentialRampToValueAtTime(0.14, tHit - 0.04);
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, tHit + 0.03);

    whooshSrc.connect(whooshFilter).connect(whooshGain).connect(ac.destination);
    whooshSrc.start(now + 0.04);
    whooshSrc.stop(tHit + 0.05);

    // 2. Главный удар о землю: саб-бас с лёгкой сатурацией (вес ~150 кг)
    const subOsc = ac.createOscillator();
    const subShaper = ac.createWaveShaper();
    subShaper.curve = getSaturatorCurve();
    const subGain = ac.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(132, tHit);
    subOsc.frequency.exponentialRampToValueAtTime(42, tHit + 0.09);
    subOsc.frequency.exponentialRampToValueAtTime(24, tHit + 0.36);

    subGain.gain.setValueAtTime(0.001, tHit);
    subGain.gain.linearRampToValueAtTime(0.46, tHit + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.001, tHit + 0.42);

    subOsc.connect(subShaper).connect(subGain).connect(ac.destination);
    subOsc.start(tHit);
    subOsc.stop(tHit + 0.45);

    // 2b. Плотный телесный «тук» корпуса о землю
    const bodyOsc = ac.createOscillator();
    const bodyGain = ac.createGain();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(210, tHit);
    bodyOsc.frequency.exponentialRampToValueAtTime(58, tHit + 0.11);
    bodyGain.gain.setValueAtTime(0.24, tHit);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, tHit + 0.14);
    bodyOsc.connect(bodyGain).connect(ac.destination);
    bodyOsc.start(tHit);
    bodyOsc.stop(tHit + 0.16);

    // 3. Хруст земли и разлёт пыли/грунта при ударе
    const dirtSrc = ac.createBufferSource();
    dirtSrc.buffer = noiseBuf;
    const dirtFilter = ac.createBiquadFilter();
    dirtFilter.type = 'lowpass';
    dirtFilter.frequency.setValueAtTime(2100, tHit);
    dirtFilter.frequency.exponentialRampToValueAtTime(280, tHit + 0.34);

    const dirtGain = ac.createGain();
    dirtGain.gain.setValueAtTime(0.001, tHit);
    dirtGain.gain.linearRampToValueAtTime(0.32, tHit + 0.01);
    dirtGain.gain.exponentialRampToValueAtTime(0.001, tHit + 0.36);

    dirtSrc.connect(dirtFilter).connect(dirtGain).connect(ac.destination);
    dirtSrc.start(tHit, 0.15);
    dirtSrc.stop(tHit + 0.38);

    // 3b. Мелкие камушки/гравий, осыпающиеся после удара
    const pebbleOffsets = [0.04, 0.085, 0.13, 0.19, 0.25, 0.32];
    pebbleOffsets.forEach((off, idx) => {
      const tp = tHit + off;
      const pSrc = ac.createBufferSource();
      pSrc.buffer = noiseBuf;
      const pFilter = ac.createBiquadFilter();
      pFilter.type = 'bandpass';
      pFilter.Q.setValueAtTime(4.5, tp);
      pFilter.frequency.setValueAtTime(1400 + idx * 340 + Math.random() * 450, tp);

      const pGain = ac.createGain();
      const amp = 0.085 * (1 - idx * 0.13);
      pGain.gain.setValueAtTime(0.001, tp);
      pGain.gain.linearRampToValueAtTime(amp, tp + 0.004);
      pGain.gain.exponentialRampToValueAtTime(0.0008, tp + 0.038);

      pSrc.connect(pFilter).connect(pGain).connect(ac.destination);
      pSrc.start(tp, (idx * 0.17) % 0.9);
      pSrc.stop(tp + 0.045);
    });

    // 4. Короткий глухой лязг стальных замков кейса
    [295, 468, 740].forEach((freq, i) => {
      const mOsc = ac.createOscillator();
      const mGain = ac.createGain();
      mOsc.type = 'square';
      mOsc.frequency.setValueAtTime(freq, tHit + 0.006);
      mOsc.frequency.exponentialRampToValueAtTime(freq * 0.88, tHit + 0.085);

      const mFilter = ac.createBiquadFilter();
      mFilter.type = 'bandpass';
      mFilter.frequency.setValueAtTime(freq * 1.4, tHit);
      mFilter.Q.setValueAtTime(3.2, tHit);

      mGain.gain.setValueAtTime(0.032 / (i + 1), tHit + 0.006);
      mGain.gain.exponentialRampToValueAtTime(0.0005, tHit + 0.095);

      mOsc.connect(mFilter).connect(mGain).connect(ac.destination);
      mOsc.start(tHit + 0.006);
      mOsc.stop(tHit + 0.11);
    });

    // 5. Вторичная тяжёлая посадка после микро-отскока (tHit + 0.18s)
    const tSettle = tHit + 0.18;
    const setOsc = ac.createOscillator();
    const setGain = ac.createGain();
    setOsc.type = 'sine';
    setOsc.frequency.setValueAtTime(84, tSettle);
    setOsc.frequency.exponentialRampToValueAtTime(30, tSettle + 0.14);
    setGain.gain.setValueAtTime(0.16, tSettle);
    setGain.gain.exponentialRampToValueAtTime(0.001, tSettle + 0.16);
    setOsc.connect(setGain).connect(ac.destination);
    setOsc.start(tSettle);
    setOsc.stop(tSettle + 0.18);
  } catch {
    /* ignore */
  }
}

export function playCrateImpactSfx() {
  playCrateDropSequenceSfx(0.01);
}

function playCaseTickSfx() {
  try {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1050, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  } catch {
    /* ignore */
  }
}

function playCaseWinSfx(isRare: boolean) {
  try {
    const ac = getAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const freqs = isRare ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    freqs.forEach((f, idx) => {
      const t0 = now + idx * 0.06;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.09, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.55);
      osc.connect(gain).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
  } catch {
    /* ignore */
  }
}

interface AirdropCaseRouletteProps {
  crate: AirdropCrateConfig;
  winner: { item: AirdropCrateItem; chancePct: number };
  accentColor: string;
  spinNonce: number;
  onFinished: () => void;
}

/**
 * Аутентичная горизонтальная CS2-рулетка открытия кейса:
 * плавное торможение с тиками на каждой границе карточки и точной остановкой на выпавшем скине.
 */
export function AirdropCaseRoulette({
  crate,
  winner,
  accentColor,
  spinNonce,
  onFinished,
}: AirdropCaseRouletteProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  const [done, setDone] = useState(false);

  const strip = useMemo(() => {
    const chances = computeEffectiveChances(crate);
    const pool = crate.items.map((it) => ({
      item: it,
      weight: Math.max(1, chances.get(it.uid) ?? 1),
    }));
    const totalWeight = pool.reduce((a, b) => a + b.weight, 0) || 1;

    const pickWeighted = () => {
      let r = Math.random() * totalWeight;
      for (const p of pool) {
        r -= p.weight;
        if (r <= 0) return p.item;
      }
      return pool[pool.length - 1].item;
    };

    const tiles: AirdropCrateItem[] = [];
    for (let i = 0; i < TOTAL_TILES; i++) {
      tiles.push(i === WIN_INDEX ? winner.item : pickWeighted());
    }
    return tiles;
  }, [crate, winner, spinNonce]);

  useEffect(() => {
    finishedRef.current = false;
    setDone(false);

    const vp = viewportRef.current;
    const track = trackRef.current;
    if (!vp || !track) return;

    const vpWidth = vp.clientWidth || 760;
    // Небольшое случайное смещение внутри победной карточки (как в настоящем CS2)
    const jitter = (Math.random() - 0.5) * (TILE_W * 0.58);
    const targetX = WIN_INDEX * STEP + TILE_W / 2 - vpWidth / 2 + jitter;

    let rafId = 0;
    let lastTickSlot = -1;
    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / SPIN_MS);
      // Реалистичное CS2-торможение: быстрый старт и очень плавный финальный докат
      const eased = 1 - Math.pow(1 - t, 4.2);
      const currentX = targetX * eased;

      track.style.transform = `translate3d(${-currentX}px, 0, 0)`;

      const centerSlot = Math.floor((currentX + vpWidth / 2) / STEP);
      if (centerSlot !== lastTickSlot) {
        lastTickSlot = centerSlot;
        playCaseTickSfx();
      }

      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else if (!finishedRef.current) {
        finishedRef.current = true;
        setDone(true);
        playCaseWinSfx(winner.item.rarity === 'covert' || winner.item.rarity === 'gold');
        window.setTimeout(() => onFinished(), 550);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [spinNonce, winner, onFinished]);

  return (
    <div className="w-full max-w-4xl px-2">
      <div
        ref={viewportRef}
        className="relative h-[168px] w-full overflow-hidden border border-white/[0.1] bg-[#0B0F15] rounded-xl"
        style={{
          boxShadow: 'inset 0 0 40px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Боковые затемнения краёв ленты */}
        <div className="pointer-events-none absolute inset-y-0 left-0 z-20 w-24 bg-gradient-to-r from-[#0B0F15] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-20 w-24 bg-gradient-to-l from-[#0B0F15] to-transparent" />

        {/* Центральная игла CS2 */}
        <div
          className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-[2px] -translate-x-1/2"
          style={{
            backgroundColor: done ? winner.item.rarityColor : accentColor,
            boxShadow: `0 0 14px ${done ? winner.item.rarityColor : accentColor}`,
          }}
        >
          <span
            className="absolute -top-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45"
            style={{ backgroundColor: done ? winner.item.rarityColor : accentColor }}
          />
          <span
            className="absolute -bottom-0.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45"
            style={{ backgroundColor: done ? winner.item.rarityColor : accentColor }}
          />
        </div>

        {/* Бегущая лента карточек скинов */}
        <div
          ref={trackRef}
          className="flex h-full items-center will-change-transform"
          style={{ gap: `${TILE_GAP}px` }}
        >
          {strip.map((item, idx) => {
            const isWinCard = done && idx === WIN_INDEX;
            return (
              <div
                key={`${spinNonce}-${idx}`}
                className="relative flex h-[142px] shrink-0 flex-col justify-between overflow-hidden rounded-xl border p-2.5 transition-transform duration-300"
                style={{
                  width: `${TILE_W}px`,
                  borderColor: isWinCard ? item.rarityColor : 'rgba(255,255,255,0.07)',
                  background: `linear-gradient(180deg, #1c1d21 0%, ${item.rarityColor}22 100%)`,
                  boxShadow: isWinCard ? `0 0 28px -4px ${item.rarityColor}88` : undefined,
                }}
              >
                <div className="flex flex-1 items-center justify-center">
                  <img
                    src={item.image}
                    alt={item.name}
                    draggable={false}
                    className="h-20 w-32 object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.75)]"
                  />
                </div>
                <div className="min-w-0">
                  <div className="truncate font-num text-[10px] text-shade">{item.weapon}</div>
                  <div className="truncate text-xs font-semibold text-mist">{item.skinName}</div>
                </div>
                <span
                  className="absolute inset-x-0 bottom-0 h-[3px]"
                  style={{ backgroundColor: item.rarityColor }}
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
