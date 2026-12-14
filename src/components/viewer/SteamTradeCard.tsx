import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { isTradeUrl, skinDropsApi } from '../../api/skinDrops.api';
import { getErrorMessage } from '../../utils/errors';
import { TradeUrlChip, TradeUrlInput } from './TradeUrl';

/** Ссылка на обмен Steam в кабинете зрителя: на неё отправляют скины из раздач. На экране — только маска. */
export function SteamTradeCard({ initial }: { initial: string | null | undefined }) {
  const [saved, setSaved] = useState(initial ?? null);
  const [editing, setEditing] = useState(!initial);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setSaved(initial ?? null);
    setEditing(!initial);
  }, [initial]);

  const save = async (url: string | null) => {
    setBusy(true);
    try {
      const r = await skinDropsApi.setTradeUrl(url);
      setSaved(r.steamTrade);
      setValue('');
      setEditing(!r.steamTrade);
      toast.success(r.steamTrade ? 'Ссылка сохранена' : 'Ссылка удалена');
    } catch (e) {
      toast.error(getErrorMessage(e, 'Не удалось сохранить'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-[18px] bg-[var(--hud-bg-solid)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-bold text-mist">Ссылка на обмен Steam</h2>
        {saved ? (
          <span className="rounded-md bg-mint/12 px-2 py-0.5 text-[11px] font-semibold text-mint">сохранена</span>
        ) : (
          <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] font-semibold text-haze">не указана</span>
        )}
      </div>
      <p className="mt-1 text-[12px] text-haze">На неё стримеры отправят скин, если вы выиграете раздачу.</p>
      <div className="mt-3">
        {saved && !editing ? (
          <div className="flex flex-wrap gap-2">
            <div className="min-w-[16rem] flex-1">
              <TradeUrlChip masked={saved} onChange={() => setEditing(true)} compact />
            </div>
            <button type="button" disabled={busy} onClick={() => void save(null)} className="admin-btn h-11 px-4 text-[13px]">
              Удалить
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-start gap-2">
            <div className="min-w-[16rem] flex-1">
              <TradeUrlInput value={value} onChange={setValue} onEnter={() => void save(value.trim())} />
            </div>
            <button
              type="button"
              disabled={busy || !isTradeUrl(value)}
              onClick={() => void save(value.trim())}
              className="hud-btn !h-11 px-5 text-[13px] disabled:opacity-40"
            >
              Сохранить
            </button>
            {saved && (
              <button type="button" disabled={busy} onClick={() => setEditing(false)} className="admin-btn h-11 px-4 text-[13px]">
                Отмена
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
