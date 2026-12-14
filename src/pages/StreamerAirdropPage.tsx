import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AirdropCrateImage } from '../components/airdrop/AirdropCrateSvg';
import { AirdropCaseRoulette, playCrateDropSequenceSfx } from '../components/airdrop/AirdropCaseRoulette';
import { SkinPicker } from '../components/airdrop/SkinPicker';
import {
  computeEffectiveChances,
  getCratePalette,
  useAirdropStore,
  type AirdropCrateItem,
  type AirdropHistoryEntry,
  type AirdropSlot,
} from '../store/airdropStore';
import { hudSound } from '../utils/hudSound';

type StageMode = 'podium' | 'rolling' | 'opening' | 'revealed';

/**
 * Аирдроп: три кейса со скинами CS2. Кейсы, шансы и история хранятся на сервере,
 * бросок при открытии тоже делает сервер. Здесь — сцена падения кейса, рулетка и редактор.
 */
export default function StreamerAirdropPage() {
  const { crates, selectedSlot, history, loading, error, load, select, open, pushHistory, clearHistory } = useAirdropStore();
  const [stageMode, setStageMode] = useState<StageMode>('podium');
  const [dropKey, setDropKey] = useState(1);
  const [spinNonce, setSpinNonce] = useState(0);
  const [currentWin, setCurrentWin] = useState<{ item: AirdropCrateItem; chancePct: number; drop: AirdropHistoryEntry } | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  const activeCrate = crates.find((c) => c.slot === selectedSlot) ?? crates[0];
  const palette = getCratePalette(activeCrate?.paletteId ?? 'emerald');
  const chances = useMemo(() => (activeCrate ? computeEffectiveChances(activeCrate) : new Map<string, number>()), [activeCrate]);

  // Звук падения кейса на землю
  useEffect(() => {
    if (stageMode === 'podium' && activeCrate) playCrateDropSequenceSfx(0.61);
     
  }, [dropKey, stageMode, activeCrate?.slot]);

  const handleSelect = (slot: AirdropSlot) => {
    if (stageMode === 'opening' || stageMode === 'rolling') return;
    hudSound.click();
    select(slot);
    setStageMode('podium');
    setCurrentWin(null);
    setDropKey((k) => k + 1);
  };

  const handleOpen = async () => {
    if (!activeCrate) return;
    if (activeCrate.items.length === 0) {
      setEditorOpen(true);
      return;
    }
    hudSound.click();
    setStageMode('rolling');
    const res = await open(activeCrate.slot);
    if (!res) {
      setStageMode('podium');
      return;
    }
    setCurrentWin(res);
    setSpinNonce((n) => n + 1);
    setStageMode('opening');
  };

  const handleRouletteFinished = useCallback(() => {
    setStageMode('revealed');
    if (currentWin) pushHistory(currentWin.drop);
  }, [currentWin, pushHistory]);

  if (loading && crates.length === 0) {
    return (
      <div className="grid h-full place-items-center text-[14px] text-shade">Загружаем аирдроп…</div>
    );
  }
  if (!activeCrate) {
    return (
      <div className="grid h-full place-items-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <p className="text-[14px] text-haze">{error ?? 'Аирдроп недоступен'}</p>
          <button type="button" onClick={() => void load()} className="hud-btn h-11 px-6 text-[15px]">
            Повторить
          </button>
        </div>
      </div>
    );
  }

  const busy = stageMode === 'opening' || stageMode === 'rolling';
  const winColor = currentWin?.item.rarityColor;

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-5 sm:px-6">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5">
        {/* Сцена: кейс падает на землю → рулетка → выпавший скин */}
        <section className="relative overflow-hidden rounded-[22px] bg-[#0b0d10]">
          <div
            key={stageMode === 'podium' ? `ground-${activeCrate.slot}-${dropKey}` : 'ground-static'}
            className={`pointer-events-none absolute inset-0 ${stageMode === 'podium' ? 'stv-ground-shake' : ''}`}
          >
            <img src="/airdrop/earth-ground.jpg" alt="" aria-hidden className="h-full w-full select-none object-cover object-bottom opacity-80" />
            <div
              className="absolute inset-0 transition-all duration-700"
              style={{
                background:
                  stageMode === 'revealed' && winColor
                    ? `radial-gradient(ellipse 56% 60% at 50% 45%, ${winColor}33 0%, rgba(8,9,11,0.78) 72%), linear-gradient(180deg, rgba(8,9,11,0.9) 0%, rgba(8,9,11,0.35) 55%, rgba(8,9,11,0.82) 100%)`
                    : `radial-gradient(ellipse 46% 52% at 50% 34%, ${palette.primary}26 0%, transparent 72%), linear-gradient(180deg, rgba(8,9,11,0.86) 0%, rgba(8,9,11,0.25) 52%, rgba(8,9,11,0.7) 100%)`,
              }}
            />
          </div>

          <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: palette.primary, boxShadow: `0 0 12px ${palette.primary}` }} />
              <h1 className="hud-title truncate text-[22px] text-white">{activeCrate.name}</h1>
              <span className="rounded-lg bg-black/40 px-2.5 py-1 text-[12px] font-semibold text-haze backdrop-blur-sm">
                {activeCrate.items.length} скинов · {activeCrate.autoChances ? 'авто-шансы' : 'свои шансы'}
              </span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                hudSound.click();
                setEditorOpen(true);
              }}
              className="hud-btn hud-btn-ghost h-10 !bg-black/45 px-4 text-[14px] backdrop-blur-sm"
            >
              Настроить кейс
            </button>
          </div>

          <div className={`relative z-10 flex min-h-[440px] flex-col items-center px-4 pb-8 pt-2 sm:min-h-[490px] ${stageMode === 'podium' || stageMode === 'rolling' ? 'justify-end' : 'justify-center'}`}>
            {(stageMode === 'podium' || stageMode === 'rolling') && (
              <div key={`podium-${activeCrate.slot}-${dropKey}`} className="relative flex flex-col items-center">
                <div className="relative flex flex-col items-center">
                  <div className={`stv-crate-drop relative z-20 ${stageMode === 'rolling' ? 'animate-pulse' : ''}`}>
                    <AirdropCrateImage palette={palette} className="h-72 w-72 sm:h-[340px] sm:w-[340px]" />
                  </div>
                  <div
                    className="stv-crate-shadow-drop pointer-events-none relative z-10 -mt-12 h-12 w-64 rounded-[50%] blur-md sm:-mt-14 sm:h-14 sm:w-[310px]"
                    style={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.72) 55%, transparent 100%)' }}
                  />
                  <div
                    className="stv-dust-ring pointer-events-none absolute -bottom-2 z-10 h-16 w-72 rounded-[50%] blur-[4px] sm:h-20 sm:w-[360px]"
                    style={{ background: 'radial-gradient(ellipse at center, transparent 34%, rgba(186,166,140,0.36) 66%, transparent 100%)' }}
                  />
                  <div
                    className="stv-dirt-plume pointer-events-none absolute bottom-1 z-30 h-20 w-80 rounded-[50%] blur-xl sm:w-[400px]"
                    style={{ background: 'radial-gradient(ellipse at center, rgba(164,146,122,0.34) 0%, rgba(120,106,88,0.14) 55%, transparent 100%)' }}
                  />
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleOpen()}
                  className="hud-btn relative z-30 mt-5 h-14 px-12 text-[18px] !text-[#111]"
                  style={{ background: palette.primary, boxShadow: `0 14px 36px -8px ${palette.glow}` }}
                >
                  {stageMode === 'rolling' ? 'Открываем…' : activeCrate.items.length ? 'Открыть кейс' : 'Добавить скины'}
                </button>
              </div>
            )}

            {stageMode === 'opening' && currentWin && (
              <div className="flex w-full flex-col items-center gap-5">
                <div className="rounded-lg bg-black/40 px-3 py-1 text-[13px] font-semibold text-haze backdrop-blur-sm">
                  Открытие · {activeCrate.name}
                </div>
                <AirdropCaseRoulette
                  crate={activeCrate}
                  winner={currentWin}
                  accentColor={palette.primary}
                  spinNonce={spinNonce}
                  onFinished={handleRouletteFinished}
                />
              </div>
            )}

            {stageMode === 'revealed' && currentWin && (
              <div className="stv-skin-inspect-in flex flex-col items-center text-center">
                <span
                  className="rounded-full px-3 py-1 text-[12px] font-bold"
                  style={{ background: `${currentWin.item.rarityColor}2a`, color: currentWin.item.rarityColor }}
                >
                  {currentWin.item.rarityLabel} · шанс {currentWin.chancePct}%
                </span>
                <img
                  src={currentWin.item.image}
                  alt={currentWin.item.name}
                  draggable={false}
                  className="my-3 h-44 w-auto max-w-[380px] object-contain sm:h-52"
                  style={{ filter: `drop-shadow(0 20px 28px rgba(0,0,0,0.85)) drop-shadow(0 0 40px ${currentWin.item.rarityColor}66)` }}
                />
                <div className="text-[13px] font-semibold text-haze">{currentWin.item.weapon}</div>
                <h2 className="hud-title mt-1 text-[30px] text-white sm:text-[36px]">{currentWin.item.skinName}</h2>
                <span className="mt-3 h-1 w-28 rounded-full" style={{ background: currentWin.item.rarityColor }} />
                <div className="mt-6 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleOpen()}
                    className="hud-btn h-12 px-8 text-[16px] !text-[#111]"
                    style={{ background: palette.primary, boxShadow: `0 10px 28px -8px ${palette.glow}` }}
                  >
                    Открыть ещё
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStageMode('podium');
                      setDropKey((k) => k + 1);
                    }}
                    className="hud-btn hud-btn-ghost h-12 !bg-black/45 px-6 text-[15px] backdrop-blur-sm"
                  >
                    К кейсу
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Три кейса */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {crates.map((crate) => {
            const pal = getCratePalette(crate.paletteId);
            const on = crate.slot === activeCrate.slot;
            return (
              <button
                key={crate.slot}
                type="button"
                disabled={busy}
                onClick={() => handleSelect(crate.slot)}
                className="group relative flex items-center gap-4 overflow-hidden rounded-[18px] px-4 py-3 text-left transition-all disabled:opacity-50"
                style={{
                  background: on ? `linear-gradient(100deg, ${pal.primary}26, var(--hud-bg-solid) 70%)` : 'var(--hud-bg-solid)',
                  boxShadow: on ? `inset 0 0 0 1.5px ${pal.primary}` : undefined,
                }}
              >
                <AirdropCrateImage palette={pal} className="h-16 w-16 shrink-0 transition-transform duration-300 group-hover:scale-105" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-bold text-mist">{crate.name}</div>
                  <div className="mt-0.5 text-[12px] text-shade">
                    {crate.items.length} скинов · {crate.autoChances ? 'авто-шансы' : 'свои шансы'}
                  </div>
                </div>
                <span className="text-[12px] font-bold" style={{ color: on ? pal.primary : 'var(--color-shade)' }}>
                  {on ? 'Выбран' : pal.code}
                </span>
              </button>
            );
          })}
        </div>

        {/* Содержимое */}
        <section className="hud-panel p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="hud-title text-[16px]">Содержимое кейса · {activeCrate.items.length}</h3>
            <button type="button" onClick={() => setEditorOpen(true)} disabled={busy} className="text-[13px] font-semibold text-peach hover:underline">
              Изменить скины и шансы →
            </button>
          </div>
          {activeCrate.items.length === 0 ? (
            <p className="rounded-xl bg-[var(--hud-bg-3)] py-12 text-center text-[13px] text-shade">В кейсе пока нет скинов — нажмите «Настроить кейс»</p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5">
              {[...activeCrate.items]
                .sort((a, b) => (chances.get(a.uid) ?? 0) - (chances.get(b.uid) ?? 0))
                .map((item) => (
                  <div
                    key={item.uid}
                    className="group relative flex flex-col overflow-hidden rounded-xl p-3"
                    style={{ background: `linear-gradient(180deg, var(--hud-bg-3) 0%, ${item.rarityColor}1f 100%)` }}
                  >
                    <span className="absolute right-2 top-2 rounded-md bg-black/45 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-mist">
                      {chances.get(item.uid) ?? 0}%
                    </span>
                    <div className="flex h-24 items-center justify-center">
                      <img src={item.image} alt={item.name} loading="lazy" draggable={false} className="max-h-20 w-full object-contain transition-transform duration-300 group-hover:scale-105" />
                    </div>
                    <div className="truncate text-[11px] text-shade">{item.weapon}</div>
                    <div className="truncate text-[13px] font-semibold text-mist" title={item.name}>
                      {item.skinName}
                    </div>
                    <span className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: item.rarityColor }} />
                  </div>
                ))}
            </div>
          )}
        </section>

        {/* История — с сервера, переживает перезагрузку */}
        {history.length > 0 && (
          <section className="hud-panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="hud-title text-[16px]">Последние дропы · {history.length}</h3>
              <button type="button" onClick={() => void clearHistory()} className="text-[13px] font-semibold text-shade hover:text-rose">
                Очистить
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {history.map((h) => (
                <div key={h.id} className="flex shrink-0 items-center gap-3 rounded-xl bg-[var(--hud-bg-3)] py-2 pl-2 pr-3" title={h.item.name}>
                  <span className="grid h-10 w-14 place-items-center rounded-lg" style={{ background: `${h.item.rarityColor}22` }}>
                    <img src={h.item.image} alt="" className="max-h-9 w-12 object-contain" />
                  </span>
                  <div className="min-w-0">
                    <div className="max-w-[160px] truncate text-[13px] font-semibold text-mist">{h.item.skinName}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-shade">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: h.crateColor }} />
                      {h.crateName} · {h.chancePct}% · {new Date(h.droppedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {editorOpen && <CrateEditor slot={activeCrate.slot} onClose={() => setEditorOpen(false)} />}
    </div>
  );
}

/** Редактор кейса: слева — что в кейсе и шансы, справа — подбор скинов из каталога */
function CrateEditor({ slot, onClose }: { slot: AirdropSlot; onClose: () => void }) {
  const crate = useAirdropStore((s) => s.crates.find((c) => c.slot === slot));
  const { rename, setAutoChances, addSkin, removeItem, setChance, equalize, byRarity, reset, flush } = useAirdropStore();
  const palette = getCratePalette(crate?.paletteId ?? 'emerald');
  const chances = useMemo(() => (crate ? computeEffectiveChances(crate) : new Map<string, number>()), [crate]);
  const addedIds = useMemo(() => new Set(crate?.items.map((it) => it.skinId) ?? []), [crate]);
  const manualSum = crate ? Math.round(crate.items.reduce((a, it) => a + (Number(it.manualChance) || 0), 0) * 100) / 100 : 0;

  const close = () => {
    void flush(slot);
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
     
  }, []);

  if (!crate) return null;

  return createPortal(
    <div className="hud-backdrop z-[180]" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Настройка кейса"
        className="hud-panel hud-modal flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--hud-line)] px-5 py-4">
          <AirdropCrateImage palette={palette} className="h-10 w-10 shrink-0" />
          <input
            value={crate.name}
            onChange={(e) => rename(slot, e.target.value)}
            maxLength={28}
            aria-label="Название кейса"
            className="hud-input h-10 w-56 text-[15px] font-bold"
          />
          <div className="hud-seg !grid-cols-2 [&>button]:!h-9 [&>button]:!text-[13px] [&>button]:px-3" role="radiogroup" aria-label="Шансы">
            <button type="button" role="radio" aria-checked={crate.autoChances} onClick={() => setAutoChances(slot, true)}>
              Авто-шансы
            </button>
            <button type="button" role="radio" aria-checked={!crate.autoChances} onClick={() => setAutoChances(slot, false)}>
              Свои шансы
            </button>
          </div>
          <button type="button" onClick={close} className="hud-btn ml-auto h-10 px-5 text-[14px]">
            Готово
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* Что в кейсе */}
          <div className="flex min-h-0 flex-col border-b border-[var(--hud-line)] lg:border-b-0 lg:border-r">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <span className="text-[13px] font-semibold text-haze">
                В кейсе: {crate.items.length} ·{' '}
                {crate.autoChances ? (
                  <span className="text-shade">шансы по редкости CS2</span>
                ) : (
                  <span className={Math.abs(manualSum - 100) < 0.5 ? 'text-[var(--hud-win)]' : 'text-amber-300'}>сумма {manualSum}%</span>
                )}
              </span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => equalize(slot)} className="hud-chip h-8 px-2.5 text-[12px]">
                  Поровну
                </button>
                <button type="button" onClick={() => byRarity(slot)} className="hud-chip h-8 px-2.5 text-[12px]">
                  По редкости
                </button>
                <button type="button" onClick={() => void reset(slot)} className="hud-chip h-8 px-2.5 text-[12px] hover:!text-rose">
                  Сброс
                </button>
              </div>
            </div>
            <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-3">
              {crate.items.length === 0 && (
                <p className="rounded-xl bg-[var(--hud-bg-3)] px-4 py-10 text-center text-[13px] text-shade">Добавьте скины из каталога справа</p>
              )}
              <ul className="flex flex-col gap-1.5">
                {crate.items.map((item) => (
                  <li key={item.uid} className="relative flex items-center gap-3 overflow-hidden rounded-xl bg-[var(--hud-bg-3)] py-2 pl-3.5 pr-2">
                    <span className="absolute inset-y-0 left-0 w-1" style={{ background: item.rarityColor }} />
                    <img src={item.image} alt="" className="h-10 w-14 shrink-0 object-contain" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-mist">{item.name}</div>
                      <div className="text-[11px] font-semibold" style={{ color: item.rarityColor }}>
                        {item.rarityLabel}
                      </div>
                    </div>
                    {crate.autoChances ? (
                      <span className="shrink-0 text-[14px] font-bold tabular-nums text-mist">{chances.get(item.uid) ?? 0}%</span>
                    ) : (
                      <span className="flex shrink-0 items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="0.5"
                          value={item.manualChance}
                          onChange={(e) => setChance(slot, item.uid, Number(e.target.value))}
                          className="hud-input h-9 w-[4.5rem] px-2 text-right text-[14px] tabular-nums"
                          aria-label={`Шанс: ${item.name}`}
                        />
                        <span className="text-[12px] text-shade">%</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeItem(slot, item.uid)}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-shade transition-colors hover:bg-[color-mix(in_srgb,var(--color-rose)_15%,transparent)] hover:text-rose"
                      title="Убрать из кейса"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Каталог */}
          <SkinPicker addedIds={addedIds} onAdd={(skin) => addSkin(slot, skin)} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
