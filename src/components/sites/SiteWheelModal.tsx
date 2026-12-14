import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { StreamerSite } from '../../api/sites.api';
import { depositWheelAmounts, useSitesStore } from '../../store/sitesStore';
import { formatMoney } from '../../utils/depositLedger';
import { HudWheel, type WheelItem } from './HudWheel';
import { SiteLogo } from './SiteLogo';
import { giveawayTitle } from '../../utils/giveawayTitle';

function WheelShell({
  title,
  subtitle,
  spinning,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  spinning: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !spinning) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, spinning]);

  return createPortal(
    <div className="hud-backdrop z-[125]" onClick={() => !spinning && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="hud-panel hud-modal flex w-full max-w-md flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-head">
          <h2 className="hud-title text-[17px]">{title}</h2>
          {giveawayTitle(subtitle) && <span className="hud-label truncate">/ {giveawayTitle(subtitle)}</span>}
          <button type="button" onClick={onClose} disabled={spinning} className="hud-close ml-auto">
            {t('common.close')} ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Колесо выбора сайта для розыгрыша. */
export function SiteWheelModal({
  title,
  onPick,
  onClose,
}: {
  title?: string;
  onPick: (site: StreamerSite) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { sites, loaded, load, openManager } = useSitesStore();
  const pool = useMemo(() => sites.filter((s) => s.inWheel), [sites]);
  const items: WheelItem[] = useMemo(
    () => pool.map((s) => ({ key: s.id, label: s.name, logo: s.logo || undefined })),
    [pool],
  );
  const [spinning, setSpinning] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <WheelShell title={t('sites.wheelTitle')} subtitle={title} spinning={spinning} onClose={onClose}>
      {!loaded ? (
        <p className="hud-label px-5 py-10 text-center">{t('common.loading')}</p>
      ) : pool.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <p className="text-[14px] text-haze">{sites.length === 0 ? t('sites.wheelEmpty') : t('sites.wheelNone')}</p>
          <button type="button" onClick={openManager} className="hud-btn h-10 px-5 text-[14px]">
            {t('sites.manage')}
          </button>
        </div>
      ) : (
        <HudWheel
          items={items}
          onSpinningChange={setSpinning}
          onAccept={(item) => {
            const site = pool.find((s) => s.id === item.key);
            if (site) onPick(site);
          }}
          renderResult={(item) => {
            const site = pool.find((s) => s.id === item.key);
            return (
              <div className="flex items-center gap-3 border border-[rgba(var(--stv-accent-rgb),0.6)] bg-[rgba(var(--stv-accent-rgb),0.1)] p-3 rounded-xl">
                <SiteLogo site={site} name={item.label} size={44} className="hud-cut-sm" />
                <div className="min-w-0 flex-1">
                  <div className="hud-label">{t('sites.wheelResult')}</div>
                  <div className="hud-title mt-1 truncate text-[22px]">{item.label}</div>
                </div>
                {site?.url && (
                  <a href={site.url} target="_blank" rel="noopener noreferrer" className="hud-btn hud-btn-ghost h-9 px-3 text-[12px]">
                    {t('sites.open')} ↗
                  </a>
                )}
              </div>
            );
          }}
        />
      )}
    </WheelShell>
  );
}

/** Колесо суммы депа: суммы из диапазона, заданного в «Моих сайтах». */
export function DepositWheelModal({
  title,
  onPick,
  onClose,
  onSettings,
}: {
  title?: string;
  onPick: (amount: number) => void;
  onClose: () => void;
  onSettings: () => void;
}) {
  const { t } = useTranslation();
  const range = useSitesStore((s) => s.depositRange);
  const amounts = useMemo(() => depositWheelAmounts(range), [range]);
  const symbol = range.currency === 'USD' ? '$' : '₽';
  const items: WheelItem[] = useMemo(
    () =>
      amounts.map((a) => ({
        key: String(a),
        label: formatMoney(a, range.currency),
        badge: a >= 1000 ? `${Math.round((a / 1000) * 10) / 10}k` : `${a}${symbol}`,
      })),
    [amounts, range.currency, symbol],
  );
  const [spinning, setSpinning] = useState(false);

  return (
    <WheelShell title={t('sites.depWheelTitle')} subtitle={title} spinning={spinning} onClose={onClose}>
      {amounts.length < 2 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <p className="text-[14px] text-haze">{t('sites.depWheelEmpty2')}</p>
          <button type="button" onClick={onSettings} className="hud-btn h-10 px-5 text-[14px]">
            {t('sites.depSettings')}
          </button>
        </div>
      ) : (
        <HudWheel
          items={items}
          onSpinningChange={setSpinning}
          onAccept={(item) => onPick(Number(item.key))}
          renderResult={(item) => (
            <div className="flex items-center justify-between gap-3 border border-[rgba(var(--stv-accent-rgb),0.6)] bg-[rgba(var(--stv-accent-rgb),0.1)] px-4 py-3 rounded-xl">
              <span className="hud-label">{t('sites.depResult')}</span>
              <span className="hud-num text-[32px] text-mist">{item.label}</span>
            </div>
          )}
        />
      )}
    </WheelShell>
  );
}
