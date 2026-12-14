import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { format, isSameDay } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { winnersApi, type WinnerMessage } from '../../api/winners.api';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import { safeHref } from '../../utils/sanitize';
import { parseTelegramCommand } from '../../utils/telegramMask';
import { HiddenTelegramBadge } from '../common/HiddenTelegramBadge';

function linkify(text: string): ReactNode {
  return text.split(/(https?:\/\/[^\s]+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={safeHref(part)} target="_blank" rel="noopener noreferrer" className="break-all text-peach hover:underline">
        {part}
      </a>
    ) : (
      part
    ),
  );
}

/**
 * История сообщений победителя на канале стримера — выезжает справа поверх карточки.
 * Сообщения после победы подсвечены: это и есть ответ. Пока панель открыта, список обновляется.
 */
/** Минимум о победителе; дата победы и аватар подтянутся сами, если их нет */
export interface ChatDrawerWinner {
  id: string;
  twitchUsername: string;
  wonAt?: string;
  user?: { twitchAvatar?: string | null } | null;
}

export function WinnerChatDrawer({ winner: initial, onClose }: { winner: ChatDrawerWinner; onClose: () => void }) {
  const [winner, setWinner] = useState(initial);
  useEffect(() => {
    if (initial.wonAt) return;
    winnersApi
      .getById(initial.id)
      .then((w) => setWinner({ id: w.id, twitchUsername: w.twitchUsername, wonAt: w.wonAt, user: w.user }))
      .catch(() => undefined);
  }, [initial]);
  const { i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const [items, setItems] = useState<WinnerMessage[] | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');
  const [closing, setClosing] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    let alive = true;
    const load = () =>
      winnersApi
        .getWinnerMessages(winner.id, 300)
        .then((rows) => {
          if (!alive) return;
          setItems(rows.slice().reverse());
          setError(false);
        })
        .catch(() => alive && setError(true));
    void load();
    const t = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [winner.id]);

  const close = () => {
    setClosing(true);
    setTimeout(onClose, 180);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const wonAt = winner.wonAt ? new Date(winner.wonAt).getTime() : Number.POSITIVE_INFINITY;
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (items ?? []).filter((m) => !needle || m.message.toLowerCase().includes(needle));
  }, [items, q]);
  const afterWin = (items ?? []).filter((m) => new Date(m.timestamp).getTime() >= wonAt).length;

  // Держимся низа списка, если пользователь сам не прокрутил вверх
  useEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [shown.length]);

  const avatar = getTwitchAvatarUrl(winner.user?.twitchAvatar, 70);
  // Где поставить разделитель «Победа»: перед первым сообщением после неё
  const winMarkAt = q ? -1 : shown.findIndex((m) => new Date(m.timestamp).getTime() >= wonAt);

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label={`Сообщения ${winner.twitchUsername}`}>
      <div className={`absolute inset-0 bg-black/45 transition-opacity duration-200 ${closing ? 'opacity-0' : 'opacity-100'}`} onClick={close} />
      <aside
        className={`stv-drawer absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-[var(--hud-bg-solid)] shadow-[-30px_0_80px_-20px_rgba(0,0,0,0.8)] ${closing ? 'is-closing' : ''}`}
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-white/[0.06] px-5 py-4">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[var(--hud-bg-3)]">
            {avatar ? (
              <img src={avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center font-extrabold text-shade">{winner.twitchUsername.slice(0, 1).toUpperCase()}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-extrabold text-mist">{winner.twitchUsername}</p>
            <p className="text-[12px] text-haze">
              Сообщения на вашем канале
              {items ? (
                <>
                  {' '}
                  · <span className="font-num text-mist">{items.length}</span>
                  {afterWin > 0 && (
                    <>
                      {' '}
                      · после победы <span className="font-num text-mint">{afterWin}</span>
                    </>
                  )}
                </>
              ) : null}
            </p>
          </div>
          <button type="button" onClick={close} className="admin-btn h-9 px-3 text-[12px]" aria-label="Закрыть">
            ✕
          </button>
        </header>

        <div className="shrink-0 px-4 pb-2 pt-3">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск по сообщениям"
            className="hud-input !h-10 w-full px-3.5 text-[13px]"
          />
        </div>

        <div
          ref={listRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          }}
          className="vl-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4"
        >
          {items === null && !error ? (
            <div className="grid h-40 place-items-center">
              <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/10 border-t-peach" />
            </div>
          ) : error && !items ? (
            <p className="py-10 text-center text-[13px] text-rose">Не удалось загрузить сообщения</p>
          ) : shown.length === 0 ? (
            <p className="py-10 text-center text-[13px] leading-relaxed text-shade">
              {q ? 'Ничего не нашли' : 'Сообщений нет. Чат сохраняется, пока на канале идёт розыгрыш.'}
            </p>
          ) : (
            shown.map((m, i) => {
              const at = new Date(m.timestamp);
              const prev = shown[i - 1];
              const newDay = !prev || !isSameDay(new Date(prev.timestamp), at);
              const isAfter = at.getTime() >= wonAt;
              const showWinMark = i === winMarkAt;
              const tg = parseTelegramCommand(m.message);
              return (
                <Fragment key={m.id}>
                  {newDay && (
                    <div className="sticky top-0 z-[1] flex justify-center py-2">
                      <span className="rounded-full bg-[var(--hud-bg-3)] px-3 py-0.5 font-num text-[11px] font-semibold text-haze">
                        {format(at, 'd MMMM yyyy', { locale: dfLocale })}
                      </span>
                    </div>
                  )}
                  {showWinMark && (
                    <div className="my-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-mint">
                      <span className="h-px flex-1 bg-mint/30" />
                      Победа · {winner.wonAt ? format(new Date(winner.wonAt), 'HH:mm') : ''}
                      <span className="h-px flex-1 bg-mint/30" />
                    </div>
                  )}
                  <div
                    className={`mb-1.5 flex items-start gap-2.5 rounded-xl px-3 py-2 text-[13px] leading-snug ${
                      isAfter ? 'bg-mint/[0.08] shadow-[inset_2px_0_0_rgba(74,222,128,0.8)]' : 'bg-[var(--hud-bg-3)]'
                    }`}
                  >
                    <span className="shrink-0 pt-px font-num text-[11px] tabular-nums text-shade">{format(at, 'HH:mm:ss')}</span>
                    <span className="min-w-0 flex-1 break-words text-mist">{tg ? <HiddenTelegramBadge parsed={tg} canReveal bare /> : linkify(m.message)}</span>
                  </div>
                </Fragment>
              );
            })
          )}
          {items && !q && afterWin === 0 && items.length > 0 && (
            <div className="mt-3 flex items-center gap-2 text-[12px] text-haze">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/10 border-t-peach" aria-hidden />
              После победы пока ничего не написал
            </div>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
