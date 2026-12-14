import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import type { StreamerSite } from '../../api/sites.api';
import { useSitesStore } from '../../store/sitesStore';
import { getErrorMessage } from '../../utils/errors';
import { hudSound } from '../../utils/hudSound';
import { SiteLogo } from './SiteLogo';
import { LogoPicker } from './LogoPicker';

type Draft = { id: string | null; name: string; url: string; logo: string };
const EMPTY: Draft = { id: null, name: '', url: '', logo: '' };

function normalizeUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/** «Мои сайты»: где победители открывают/депают. Лого, ссылка, участие в колесе. */
export function SitesManagerModal() {
  const { t } = useTranslation();
  const { managerOpen, closeManager, sites, loaded, create, update, remove } = useSitesStore();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!managerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeManager();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [managerOpen, closeManager]);

  if (!managerOpen) return null;

  const editing = draft.id !== null;

  const save = async () => {
    const name = draft.name.trim();
    if (!name) return;
    setSaving(true);
    try {
      const body = { name, url: normalizeUrl(draft.url), logo: draft.logo };
      if (draft.id) await update(draft.id, body);
      else await create({ ...body, inWheel: true });
      hudSound.click();
      setDraft(EMPTY);
    } catch (error) {
      hudSound.deny();
      toast.error(getErrorMessage(error, t('sites.saveError')));
    } finally {
      setSaving(false);
    }
  };

  const toggleWheel = (site: StreamerSite) => {
    hudSound.click();
    void update(site.id, { inWheel: !site.inWheel }).catch((error) =>
      toast.error(getErrorMessage(error, t('sites.saveError'))),
    );
  };

  const doRemove = (site: StreamerSite) => {
    if (confirmDelete !== site.id) {
      setConfirmDelete(site.id);
      hudSound.click();
      return;
    }
    setConfirmDelete(null);
    hudSound.deny();
    if (draft.id === site.id) setDraft(EMPTY);
    void remove(site.id).catch((error) => toast.error(getErrorMessage(error, t('sites.saveError'))));
  };

  return createPortal(
    <div className="hud-backdrop z-[135]" onClick={closeManager}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('sites.title')}
        className="hud-panel hud-modal flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="hud-head shrink-0">
          <h2 className="hud-title text-[17px]">{t('sites.title')}</h2>
          <span className="hud-label">{sites.length}</span>
          <button type="button" onClick={closeManager} className="hud-close ml-auto">
            {t('common.close')} ✕
          </button>
        </div>

        {/* Список */}
        <div className="vl-scroll min-h-0 flex-1 overflow-y-auto">
          {!loaded ? (
            <p className="hud-label px-5 py-6">{t('common.loading')}</p>
          ) : sites.length === 0 ? (
            <p className="px-5 py-8 text-center text-[13px] text-shade">{t('sites.empty')}</p>
          ) : (
            <ul className="divide-y divide-[var(--hud-line)]">
              {sites.map((site) => (
                <li
                  key={site.id}
                  className={`flex items-center gap-3 px-5 py-2.5 ${draft.id === site.id ? 'bg-[rgba(var(--stv-accent-rgb),0.08)]' : ''}`}
                >
                  <SiteLogo site={site} size={36} className="hud-cut-sm" />
                  <div className="min-w-0 flex-1">
                    <div className="hud-title truncate text-[16px]">{site.name}</div>
                    {site.url ? (
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate font-mono text-[11px] text-shade transition-colors hover:text-peach"
                      >
                        {site.url.replace(/^https?:\/\//, '')} ↗
                      </a>
                    ) : (
                      <span className="font-mono text-[11px] text-shade">{t('sites.noUrl')}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    data-on={site.inWheel}
                    onClick={() => toggleWheel(site)}
                    className="hud-chip h-8 shrink-0 px-2.5 text-[11px]"
                    title={t('sites.inWheelHint')}
                  >
                    <span className="hud-check" aria-hidden />
                    {t('sites.inWheel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft({ id: site.id, name: site.name, url: site.url, logo: site.logo });
                      setConfirmDelete(null);
                    }}
                    className="hud-btn hud-btn-ghost h-8 w-8 shrink-0 px-0"
                    title={t('sites.edit')}
                    aria-label={t('sites.edit')}
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                      <path strokeLinecap="square" d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => doRemove(site)}
                    className={`hud-btn h-8 shrink-0 text-[11px] ${
                      confirmDelete === site.id ? 'hud-btn-solid-danger px-2.5' : 'hud-btn-danger w-8 px-0'
                    }`}
                    title={t('sites.delete')}
                    aria-label={t('sites.delete')}
                  >
                    {confirmDelete === site.id ? (
                      t('sites.deleteSure')
                    ) : (
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                        <path strokeLinecap="square" d="M5 7h14M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                      </svg>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Форма добавления / правки */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="shrink-0 border-t border-[var(--hud-line)] bg-[var(--hud-bg-head)] p-4"
        >
          <div className="hud-label mb-2.5">{editing ? t('sites.editing') : t('sites.add')}</div>
          <LogoPicker
            value={draft.logo}
            siteUrl={draft.url}
            onChange={(logo) => setDraft((d) => ({ ...d, logo }))}
            onSiteName={(name, prev) => setDraft((d) => (!d.name.trim() || d.name === prev ? { ...d, name } : d))}
          >
            <input
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              placeholder={t('sites.namePh')}
              maxLength={40}
              className="hud-input h-10 font-ui"
              aria-label={t('sites.namePh')}
            />
            <input
              value={draft.url}
              onChange={(e) => setDraft((d) => ({ ...d, url: e.target.value }))}
              placeholder="https://…"
              className="hud-input h-10 font-mono text-[13px]"
              aria-label={t('sites.urlPh')}
            />
          </LogoPicker>
          <div className="mt-3 flex justify-end gap-2">
            {editing && (
              <button type="button" onClick={() => setDraft(EMPTY)} className="hud-btn hud-btn-ghost h-10 px-4 text-[13px]">
                {t('common.cancel')}
              </button>
            )}
            <button type="submit" disabled={saving || !draft.name.trim()} className="hud-btn h-10 px-6 text-[14px]">
              {editing ? t('sites.save') : `+ ${t('sites.addShort')}`}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
