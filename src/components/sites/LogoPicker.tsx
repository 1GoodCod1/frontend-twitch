import { useEffect, useRef, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { sitesApi } from '../../api/sites.api';
import { getErrorMessage } from '../../utils/errors';
import { MAX_LOGO_FILE_BYTES, renderLogo, suggestFit, type LogoBg, type LogoFit } from '../../utils/imageToDataUrl';

/** stake.com → «Stake»; host=true — сам домен. Только похожее на настоящий домен */
function nameFromUrl(raw: string, host = false): string | null {
  const v = raw.trim();
  if (!v) return null;
  try {
    const h = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`).hostname.replace(/^www\./, '').toLowerCase();
    if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(h)) return null;
    if (host) return h;
    const label = h.split('.')[0];
    return label.charAt(0).toUpperCase() + label.slice(1);
  } catch {
    return null;
  }
}

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif,image/x-icon,image/vnd.microsoft.icon';

/**
 * Лого сайта: файл кнопкой, перетаскиванием или Ctrl+V, либо иконка с самого сайта по ссылке.
 * Широкий логотип можно вписать целиком (с фоном), а не обрезать до квадрата.
 */
export function LogoPicker({
  value,
  siteUrl,
  onChange,
  onSiteName,
  children,
}: {
  value: string;
  siteUrl: string;
  onChange: (logo: string) => void;
  /** Название из домена (stake.com → Stake), если взяли иконку с сайта; prev — прошлое такое же автоназвание */
  onSiteName?: (name: string, prev: string | null) => void;
  /** Поля справа от квадрата (название, ссылка) */
  children?: ReactNode;
}) {
  const [src, setSrc] = useState<Blob | string | null>(value || null);
  const [fit, setFit] = useState<LogoFit>('cover');
  const [bg, setBg] = useState<LogoBg>('none');
  const [busy, setBusy] = useState<null | 'file' | 'site'>(null);
  const [drag, setDrag] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastOut = useRef(value);
  /** Домен, для которого лого подтянулось само; null — лого выбрано руками или его нет */
  const autoHost = useRef<string | null>(null);
  const autoName = useRef<string | null>(null);

  // Сайт выбрали для правки / форму сбросили — начинаем с его лого
  useEffect(() => {
    if (value === lastOut.current) return;
    lastOut.current = value;
    autoHost.current = null;
    autoName.current = null;
    setSrc(value || null);
    setFit('cover');
    setBg('none');
  }, [value]);

  const apply = async (next: Blob | string, nextFit: LogoFit, nextBg: LogoBg) => {
    const out = await renderLogo(next, { fit: nextFit, bg: nextBg });
    lastOut.current = out;
    setSrc(next);
    setFit(nextFit);
    setBg(nextBg);
    onChange(out);
  };

  const takeFile = async (file: File | undefined | null) => {
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      toast.error('Это не картинка — нужен PNG, JPG, WEBP, SVG или GIF');
      return;
    }
    if (file.size > MAX_LOGO_FILE_BYTES) {
      toast.error('Файл больше 10 МБ — возьмите картинку поменьше');
      return;
    }
    setBusy('file');
    try {
      const f = await suggestFit(file);
      await apply(file, f, f === 'contain' ? 'dark' : 'none');
      autoHost.current = null;
    } catch {
      toast.error('Не удалось прочитать картинку');
    } finally {
      setBusy(null);
    }
  };

  // Ctrl+V с картинкой — пока окно открыто; обычную вставку текста в поля не трогаем
  const takeFileRef = useRef(takeFile);
  useEffect(() => {
    takeFileRef.current = takeFile;
  });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      void takeFileRef.current(file);
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const fromSite = async (silent = false) => {
    if (!siteUrl.trim()) {
      if (!silent) toast('Сначала впишите ссылку на сайт');
      return;
    }
    setBusy('site');
    try {
      const res = await sitesApi.favicon(siteUrl);
      await apply(res.logo, 'cover', 'none');
      // Подтянутое само — заменим, если ссылку поправят; выбранное кнопкой — оставляем
      autoHost.current = silent ? nameFromUrl(siteUrl, true) : null;
      const name = nameFromUrl(siteUrl);
      if (name) {
        onSiteName?.(name, autoName.current);
        autoName.current = name;
      }
      if (!silent && res.size !== null && res.size < 64) {
        toast(`Иконка сайта маленькая (${res.size}×${res.size}) — лого может быть нечётким`);
      }
    } catch (e) {
      if (!silent) toast.error(getErrorMessage(e, 'Не удалось взять иконку с сайта'));
    } finally {
      setBusy(null);
    }
  };

  // Вписали ссылку, а лого ещё нет (или оно подтянуто само для прошлой ссылки) —
  // берём иконку сайта сами, один раз на домен
  const tried = useRef(new Set<string>());
  const fromSiteRef = useRef(fromSite);
  useEffect(() => {
    fromSiteRef.current = fromSite;
  });
  useEffect(() => {
    const host = nameFromUrl(siteUrl, true);
    if (!host || tried.current.has(host)) return;
    if (value && (autoHost.current === null || autoHost.current === host)) return;
    const id = window.setTimeout(() => {
      tried.current.add(host);
      void fromSiteRef.current(true);
    }, 900);
    return () => window.clearTimeout(id);
  }, [siteUrl, value]);

  const reRender = (nextFit: LogoFit, nextBg: LogoBg) => {
    if (!src) return;
    void apply(src, nextFit, nextBg).catch(() => toast.error('Не удалось обработать картинку'));
  };

  const clear = () => {
    // Убрали лого руками — сами его обратно не подтягиваем
    const host = nameFromUrl(siteUrl, true);
    if (host) tried.current.add(host);
    autoHost.current = null;
    lastOut.current = '';
    setSrc(null);
    setFit('cover');
    setBg('none');
    onChange('');
  };

  const hasLogo = !!value;

  return (
    <div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            void takeFile(e.dataTransfer.files?.[0]);
          }}
          title="Загрузить лого: нажмите, перетащите файл или вставьте Ctrl+V"
          aria-label="Загрузить лого"
          className={`group relative grid h-[92px] w-[92px] shrink-0 place-items-center overflow-hidden rounded-[16px] border-2 border-dashed transition-colors ${
            drag
              ? 'border-[var(--color-kick)] bg-[rgba(var(--stv-accent-rgb),0.12)] text-peach'
              : hasLogo
                ? 'border-solid border-white/10'
                : 'border-white/15 bg-[var(--hud-field)] text-shade hover:border-[var(--color-kick)] hover:text-peach'
          }`}
          style={
            hasLogo
              ? {
                  backgroundImage:
                    'linear-gradient(45deg, rgba(255,255,255,.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.06) 75%), linear-gradient(45deg, rgba(255,255,255,.06) 25%, transparent 25%, transparent 75%, rgba(255,255,255,.06) 75%)',
                  backgroundSize: '12px 12px',
                  backgroundPosition: '0 0, 6px 6px',
                }
              : undefined
          }
        >
          {busy ? (
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
          ) : hasLogo ? (
            <>
              <img src={value} alt="" className="h-full w-full object-cover" draggable={false} />
              <span className="absolute inset-0 grid place-items-center bg-black/55 text-[11px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100">
                Заменить
              </span>
            </>
          ) : (
            <span className="flex flex-col items-center gap-1 px-1 text-center">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
              </svg>
              <span className="text-[11px] font-semibold leading-tight">{drag ? 'Отпустите' : 'Лого'}</span>
            </span>
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          className="hidden"
          onChange={(e) => {
            void takeFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">{children}</div>
      </div>

      {/* Действия с лого */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void fromSite(false)}
          disabled={busy !== null}
          className="admin-btn h-8 gap-1.5 px-3 text-[12px] disabled:opacity-50"
          title="Взять иконку сайта по ссылке"
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
          </svg>
          {busy === 'site' ? 'Ищем иконку…' : 'С сайта'}
        </button>

        {hasLogo && src && (
          <>
            <div className="flex items-center gap-0.5 rounded-[10px] bg-[var(--hud-field)] p-0.5">
              {(
                [
                  ['cover', 'Заполнить', 'Обрезать до квадрата'],
                  ['contain', 'Вписать', 'Показать целиком — для широких логотипов'],
                ] as const
              ).map(([id, label, hint]) => (
                <button
                  key={id}
                  type="button"
                  title={hint}
                  onClick={() => reRender(id, id === 'contain' && bg === 'none' ? 'dark' : bg)}
                  className={`h-7 rounded-[8px] px-2.5 text-[12px] font-semibold transition-colors ${
                    fit === id ? 'bg-[var(--hud-bg-3)] text-mist' : 'text-haze hover:text-mist'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {fit === 'contain' && (
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Фон лого">
                {(
                  [
                    ['none', 'Без фона'],
                    ['dark', 'Тёмный фон'],
                    ['light', 'Светлый фон'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={bg === id}
                    title={label}
                    aria-label={label}
                    onClick={() => reRender(fit, id)}
                    className={`h-6 w-6 rounded-full ring-2 transition ${bg === id ? 'ring-[var(--color-kick)]' : 'ring-white/10 hover:ring-white/30'}`}
                    style={
                      id === 'none'
                        ? { background: 'repeating-conic-gradient(rgba(255,255,255,.35) 0 25%, transparent 0 50%) 50% / 8px 8px' }
                        : { background: id === 'dark' ? '#15171c' : '#f4f5f7' }
                    }
                  />
                ))}
              </div>
            )}
            <button type="button" onClick={clear} className="admin-btn is-danger h-8 px-3 text-[12px]">
              Убрать
            </button>
          </>
        )}
        {!hasLogo && !busy && <span className="text-[11.5px] text-shade">или перетащите картинку, вставьте Ctrl+V</span>}
      </div>
    </div>
  );
}
