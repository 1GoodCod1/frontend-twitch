import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { depositWheelAmounts, findSiteByName, useSitesStore } from '../../store/sitesStore';
import { hudSound } from '../../utils/hudSound';
import { SiteLogo } from './SiteLogo';
import { DepositWheelModal, SiteWheelModal } from './SiteWheelModal';
import { DepositWheelSettings } from './DepositWheelSettings';
import { formatMoney } from '../../utils/depositLedger';

const WheelGlyph = () => (
  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path strokeLinecap="square" d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
  </svg>
);

/** Сайт розыгрыша на карточке: колесо или ручной выбор. Запись депа победителя возьмёт его автоматически. */
export function GiveawaySiteStrip({ giveawayId, title }: { giveawayId: string; title?: string }) {
  const { t } = useTranslation();
  const { sites, loaded, load, giveawaySites, assign, openManager, depositRange, giveawayDeposits, assignDeposit } = useSitesStore();
  const [depWheel, setDepWheel] = useState(false);
  const [depSettings, setDepSettings] = useState(false);
  const depReady = depositWheelAmounts(depositRange).length >= 2;
  const dep = giveawayDeposits[giveawayId];
  const [wheel, setWheel] = useState(false);
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const assignedName = giveawaySites[giveawayId] ?? '';
  const assigned = findSiteByName(sites, assignedName);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    // Меню стоит fixed: при прокрутке закрываем, чтобы не повисло отдельно от кнопки
    const onScroll = (e: Event) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [menu]);

  const pick = (name: string | null) => {
    assign(giveawayId, name);
    setMenu(null);
    setWheel(false);
  };

  return (
    <div className="flex flex-col border-b border-[var(--hud-line)] bg-[var(--hud-bg-2)] lg:flex-row lg:items-stretch">
    <div className="flex min-w-0 flex-1 items-center gap-2.5 px-4 py-2">
      <span className="flex shrink-0 items-center gap-2">
        <span className="hud-cut-sm grid h-6 w-6 place-items-center bg-[var(--hud-bg-3)] text-peach">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="square" d="M12 21a9 9 0 100-18 9 9 0 000 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
          </svg>
        </span>
        <span className="hud-title text-[13px]">{t('sites.siteLabel')}</span>
      </span>

      {assignedName ? (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <SiteLogo site={assigned} name={assignedName} size={28} className="hud-cut-sm" />
          <span className="hud-title truncate text-[17px]">{assignedName}</span>
          {assigned?.url && (
            <a
              href={assigned.url}
              target="_blank"
              rel="noopener noreferrer"
              className="hud-label shrink-0 transition-colors hover:text-peach"
            >
              {t('sites.open')} ↗
            </a>
          )}
        </div>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[12px] text-shade">
          {loaded && sites.length === 0 ? t('sites.noSitesShort') : '—'}
        </span>
      )}

      <div className="flex shrink-0 items-center gap-1.5">
        {loaded && sites.length === 0 ? (
          <button type="button" onClick={openManager} className="hud-btn h-8 px-3 text-[12px]">
            + {t('sites.addShort')}
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                hudSound.click();
                setWheel(true);
              }}
              className={`hud-btn h-8 px-3 text-[12px] ${assignedName ? 'hud-btn-ghost' : ''}`}
              title={t('sites.wheelTitle')}
            >
              <WheelGlyph />
              {assignedName ? t('sites.respin') : t('sites.wheel')}
            </button>
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={(e) => {
                  if (menu) return setMenu(null);
                  const r = e.currentTarget.getBoundingClientRect();
                  setMenu({ top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
                }}
                className="hud-btn hud-btn-ghost h-8 px-2.5 text-[12px]"
                aria-haspopup="listbox"
                aria-expanded={!!menu}
                title={t('sites.choose')}
              >
                ▾
              </button>
              {menu && (
                <div
                  role="listbox"
                  style={{ top: menu.top, right: menu.right }}
                  className="hud-panel hud-panel-flat vl-scroll fixed z-[60] max-h-[50vh] w-56 overflow-y-auto bg-[var(--hud-bg-solid)] py-1 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.8)]"
                >
                  {sites.map((site) => (
                    <button
                      key={site.id}
                      type="button"
                      role="option"
                      aria-selected={site.name === assignedName}
                      onClick={() => {
                        hudSound.click();
                        pick(site.name);
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[var(--hud-bg-3)]"
                    >
                      <SiteLogo site={site} size={22} className="hud-cut-sm" />
                      <span className="truncate text-[13px] font-semibold text-mist">{site.name}</span>
                      {site.name === assignedName && <span className="ml-auto text-peach">✓</span>}
                    </button>
                  ))}
                  <div className="mt-1 flex border-t border-[var(--hud-line)] pt-1">
                    {assignedName && (
                      <button
                        type="button"
                        onClick={() => pick(null)}
                        className="flex-1 px-3 py-2 text-left text-[12px] text-rose transition-colors hover:bg-[var(--hud-bg-3)]"
                      >
                        {t('sites.clear')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMenu(null);
                        openManager();
                      }}
                      className="flex-1 px-3 py-2 text-left text-[12px] text-haze transition-colors hover:bg-[var(--hud-bg-3)] hover:text-mist"
                    >
                      {t('sites.manage')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {wheel && <SiteWheelModal title={title} onClose={() => setWheel(false)} onPick={(site) => pick(site.name)} />}
    </div>

    <div className="flex min-w-0 flex-1 items-center gap-2.5 border-t border-[var(--hud-line)] px-4 py-2 lg:border-l lg:border-t-0">
      <span className="flex shrink-0 items-center gap-2">
        <span className="hud-cut-sm grid h-6 w-6 place-items-center bg-[var(--hud-bg-3)] text-peach">
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="square" d="M4 7h16v10H4zM4 11h16M8 15h3" />
          </svg>
        </span>
        <span className="hud-title text-[13px]">{t('sites.depLabel')}</span>
      </span>
      {dep ? (
        <span className="hud-num min-w-0 flex-1 truncate text-[22px] text-mist">{formatMoney(dep.amount, dep.currency)}</span>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[12px] text-shade">
          {depReady ? '—' : t('sites.depNotSet')}
        </span>
      )}
      <div className="flex shrink-0 items-center gap-1.5">
        {depReady && (
          <button
            type="button"
            onClick={() => {
              hudSound.click();
              setDepWheel(true);
            }}
            className={`hud-btn h-8 px-3 text-[12px] ${dep ? 'hud-btn-ghost' : ''}`}
          >
            <WheelGlyph />
            {dep ? t('sites.respin') : t('sites.wheel')}
          </button>
        )}
        {dep && (
          <button
            type="button"
            onClick={() => assignDeposit(giveawayId, null)}
            className="hud-btn hud-btn-ghost h-8 w-8 px-0 text-[12px]"
            title={t('sites.depClear')}
            aria-label={t('sites.depClear')}
          >
            ✕
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            hudSound.click();
            setDepSettings(true);
          }}
          className={`hud-btn h-8 px-2.5 text-[12px] ${depReady ? 'hud-btn-ghost' : ''}`}
          title={t('sites.depSettings')}
          aria-label={t('sites.depSettings')}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="square" d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" />
          </svg>
          {!depReady && t('sites.depSettingsShort')}
        </button>
      </div>
      {depWheel && (
        <DepositWheelModal
          title={title}
          onClose={() => setDepWheel(false)}
          onSettings={() => {
            setDepWheel(false);
            setDepSettings(true);
          }}
          onPick={(amount) => {
            assignDeposit(giveawayId, { amount, currency: depositRange.currency });
            setDepWheel(false);
          }}
        />
      )}
      {depSettings && <DepositWheelSettings onClose={() => setDepSettings(false)} />}
    </div>
    </div>
  );
}
