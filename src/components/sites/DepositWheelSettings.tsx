import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { depositWheelAmounts, useSitesStore } from '../../store/sitesStore';
import { formatMoney, parseMoney } from '../../utils/depositLedger';
import { hudSound } from '../../utils/hudSound';

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="hud-label text-[9px]">{label}</span>
      <input
        type="number"
        min={0}
        value={Number.isFinite(value) && value > 0 ? value : ''}
        onChange={(e) => onChange(Number(e.target.value))}
        className="hud-input hud-num h-10 text-[16px]"
        placeholder="—"
      />
    </label>
  );
}

/** Колесо депа — отдельно от сайтов: диапазон (от/до/шаг) или свои суммы, валюта. Хранится в браузере. */
export function DepositWheelSettings({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const range = useSitesStore((s) => s.depositRange);
  const setRange = useSitesStore((s) => s.setDepositRange);
  const [draft, setDraft] = useState('');
  const amounts = depositWheelAmounts(range);
  const mode = range.mode ?? 'range';
  const symbol = range.currency === 'USD' ? '$' : '₽';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const addAmount = () => {
    const v = parseMoney(draft);
    if (v == null) return;
    const list = [...new Set([...(range.list ?? []), v])].sort((a, b) => a - b).slice(0, 16);
    setRange({ list });
    setDraft('');
    hudSound.click();
  };

  return createPortal(
    <div className="hud-backdrop z-[136]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('sites.depSettingsTitle')}
        className="hud-panel hud-modal w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-head">
          <h2 className="hud-title text-[17px]">{t('sites.depSettingsTitle')}</h2>
          <button type="button" onClick={onClose} className="hud-close ml-auto">
            {t('common.close')} ✕
          </button>
        </div>

        <div className="flex flex-col gap-4 p-5">
          {/* Режим и валюта */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="hud-seg [&>button]:!h-9 [&>button]:px-4 [&>button]:!text-[14px]" role="radiogroup">
              {(['range', 'list'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => {
                    setRange({ mode: m });
                    hudSound.click();
                  }}
                >
                  {m === 'range' ? t('sites.depModeRange') : t('sites.depModeList')}
                </button>
              ))}
            </div>
            <div className="hud-seg ml-auto [&>button]:!h-9 [&>button]:px-3 [&>button]:!text-[14px]" role="radiogroup">
              {(['RUB', 'USD'] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={range.currency === c} onClick={() => setRange({ currency: c })}>
                  {c === 'RUB' ? '₽' : '$'}
                </button>
              ))}
            </div>
          </div>

          {mode === 'range' ? (
            <div className="grid grid-cols-3 gap-2">
              <NumberField label={t('sites.depFrom')} value={range.min} onChange={(min) => setRange({ min })} />
              <NumberField label={t('sites.depTo')} value={range.max} onChange={(max) => setRange({ max })} />
              <NumberField label={t('sites.depStep')} value={range.step} onChange={(step) => setRange({ step })} />
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addAmount();
              }}
              className="flex gap-2"
            >
              <div className="relative min-w-0 flex-1">
                <input
                  inputMode="decimal"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t('sites.depAmountPh')}
                  className="hud-input hud-num h-10 pr-8 text-[16px]"
                />
                <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-[12px] text-shade">{symbol}</span>
              </div>
              <button type="submit" disabled={parseMoney(draft) == null} className="hud-btn h-10 px-5 text-[14px]">
                + {t('sites.depAdd')}
              </button>
            </form>
          )}

          {/* Что попадёт в колесо */}
          <div>
            <div className="hud-label mb-2">{t('sites.depInWheel', { n: amounts.length })}</div>
            {amounts.length < 2 ? (
              <p className="text-[12px] text-shade">{mode === 'range' ? t('sites.depInvalid') : t('sites.depListHint')}</p>
            ) : (
              <div className="flex flex-wrap gap-1">
                {amounts.map((a) => (
                  <span
                    key={a}
                    className="inline-flex items-center gap-1.5 border border-[var(--hud-line)] bg-[var(--hud-bg-2)] px-2 py-1 font-mono text-[12px] text-mist rounded-xl"
                  >
                    {formatMoney(a, range.currency)}
                    {mode === 'list' && (
                      <button
                        type="button"
                        onClick={() => setRange({ list: (range.list ?? []).filter((x) => x !== a) })}
                        className="text-shade transition-colors hover:text-rose"
                        aria-label={t('sites.delete')}
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-[var(--hud-line)] bg-[var(--hud-bg-head)] px-5 py-3">
          <button type="button" onClick={onClose} className="hud-btn h-10 px-6 text-[14px]">
            {t('hud.done')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
