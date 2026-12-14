import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fairnessApi, type FairnessRecentItem } from '../api/fairness.api';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';

function whenLabel(iso: string): { day: string; time: string } {
  const date = new Date(iso);
  const day = date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  return { day, time };
}

function DrawRow({ item }: { item: FairnessRecentItem }) {
  const when = whenLabel(item.drawnAt);
  const isRerolled = item.outcome === 'REROLLED';
  const rollQuery = item.rollIndex ? `?roll=${encodeURIComponent(String(item.rollIndex))}` : '';
  return (
    <Link
      to={`/fairness/${encodeURIComponent(item.giveawayId)}${rollQuery}`}
      className="flex items-center gap-4 rounded-xl bg-[var(--hud-bg-solid)] px-4 py-3.5 transition-colors hover:bg-[var(--hud-bg-3)]"
    >
      <div className="w-14 shrink-0 font-num leading-tight">
        <div className={`text-[15px] font-semibold ${isRerolled ? 'text-haze' : 'text-peach'}`}>{when.day}</div>
        <div className="text-xs text-shade">{when.time}</div>
      </div>
      <div className="min-w-0 flex-1">
        <div
          className={`truncate text-base font-semibold tracking-tight sm:text-[17px] ${
            isRerolled ? 'text-haze line-through decoration-shade/60' : 'text-mist'
          }`}
        >
          {item.winnerUsername}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {!isRerolled && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-mint-soft px-2 py-0.5 font-num text-[11px] font-bold tracking-wide text-mint">
              <svg className="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M5 3h14v2h2a1 1 0 011 1v3a5 5 0 01-4.1 4.92A6 6 0 0113 17.92V20h4v2H7v-2h4v-2.08a6 6 0 01-4.9-4A5 5 0 012 9V6a1 1 0 011-1h2V3zm-1 4v2a3 3 0 002.1 2.86A6 6 0 016 11V7H4zm16 0h-2v4a6 6 0 01-.1.86A3 3 0 0020 9V7z" />
              </svg>
              WIN
            </span>
          )}
          <span className="rounded-lg bg-lilac/15 px-2.5 py-0.5 text-xs font-medium text-lilac">
            @{item.channelDisplayName || item.channelLogin}
          </span>
          <span className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-0.5 text-xs text-haze">
            {item.placeLabel}
          </span>
          {isRerolled ? (
            <span className="rounded-lg bg-kick-soft px-2.5 py-0.5 text-xs font-medium text-peach">
              Реролл
            </span>
          ) : (
            item.replacedUsername && (
              <span className="rounded-lg bg-kick-soft px-2.5 py-0.5 text-xs font-medium text-peach">
                вместо {item.replacedUsername}
              </span>
            )
          )}
        </div>
      </div>
      <span className={`font-num ${isRerolled ? 'text-shade' : 'text-peach'}`}>→</span>
    </Link>
  );
}

export default function FairnessIndexPage() {
  // Ссылка вида /fairness?channel=ник сразу открывает журнал канала
  const [channel, setChannel] = useState(() => new URLSearchParams(window.location.search).get('channel') ?? '');
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);
  const channelMenuRef = useRef<HTMLDivElement | null>(null);
  const [date, setDate] = useState('');
  const [channels, setChannels] = useState<string[]>([]);
  const [items, setItems] = useState<FairnessRecentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!channelMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (channelMenuRef.current && !channelMenuRef.current.contains(e.target as Node)) {
        setChannelMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChannelMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [channelMenuOpen]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    fairnessApi
      .listRecent({ channel: channel || undefined, date: date || undefined, signal: ctrl.signal })
      .then((res) => {
        setItems(res.items);
        setChannels(res.channels);
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Не удалось загрузить розыгрыши');
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [channel, date]);

  return (
    <PublicPage>
      <PublicNav width="xl" logoSize="sm">
        <Link to="/" className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm">
          ← На главную
        </Link>
        <PublicNavAuth />
      </PublicNav>
      <main className="flex-1">
        <Container width="xl" className="py-7 sm:py-10">
          <div className="mx-auto w-full max-w-3xl font-sans">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <h1 className="text-2xl font-bold tracking-tight text-mist sm:text-3xl">
                Журнал розыгрышей
              </h1>

              <div className="flex flex-wrap items-center gap-2">
                <div ref={channelMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setChannelMenuOpen((v) => !v)}
                    aria-haspopup="listbox"
                    aria-expanded={channelMenuOpen}
                    className="flex h-10 items-center gap-2 rounded-xl bg-[var(--hud-bg-solid)] px-3.5 text-sm font-medium text-mist transition-colors hover:bg-[var(--hud-bg-3)]"
                  >
                    <span>{channel ? `@${channel}` : 'Все каналы'}</span>
                    <svg
                      className={`h-4 w-4 text-haze transition-transform ${channelMenuOpen ? 'rotate-180' : ''}`}
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                  {channelMenuOpen && (
                    <div
                      role="listbox"
                      className="absolute right-0 z-30 mt-1.5 max-h-64 min-w-[180px] overflow-y-auto rounded-xl bg-[var(--hud-bg-solid)] p-1.5 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)]"
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={channel === ''}
                        onClick={() => {
                          setChannel('');
                          setChannelMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          channel === ''
                            ? 'bg-[var(--hud-bg-3)] font-semibold text-peach'
                            : 'text-mist hover:bg-[var(--hud-bg-3)]'
                        }`}
                      >
                        <span>Все каналы</span>
                        {channel === '' && <span className="text-xs text-peach">●</span>}
                      </button>
                      {channels.map((login) => {
                        const active = channel === login;
                        return (
                          <button
                            key={login}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={() => {
                              setChannel(login);
                              setChannelMenuOpen(false);
                            }}
                            className={`mt-0.5 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                              active
                                ? 'bg-[var(--hud-bg-3)] font-semibold text-peach'
                                : 'text-mist hover:bg-[var(--hud-bg-3)]'
                            }`}
                          >
                            <span className="truncate">@{login}</span>
                            {active && <span className="text-xs text-peach">●</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex h-10 items-center gap-2 rounded-xl bg-[var(--hud-bg-solid)] px-3.5 font-num text-sm text-haze transition-colors hover:bg-[var(--hud-bg-3)]">
                  <input
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    aria-label="Дата"
                    className="bg-transparent text-sm font-medium text-mist outline-none [color-scheme:dark]"
                  />
                  {date && (
                    <button
                      type="button"
                      onClick={() => setDate('')}
                      aria-label="Сбросить дату"
                      className="text-xs text-shade transition-colors hover:text-mist"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>

            <Link
              to="/fairness/how"
              className="group mb-4 flex items-center gap-3 rounded-xl bg-[var(--hud-bg-solid)] px-4 py-3.5 transition-colors hover:bg-[var(--hud-bg-3)]"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-kick-soft text-peach" aria-hidden>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3zm-3 9l2 2 4-4" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-mist">Как выбирается победитель</span>
                <span className="block truncate text-xs text-haze">
                  drand, фиксация до броска, баланс удачи и проверка на живых данных
                </span>
              </span>
              <span className="text-peach transition-transform group-hover:translate-x-0.5">→</span>
            </Link>

            <section>
              {loading && (
                <div className="flex items-center justify-center py-12">
                  <div className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-kick" />
                </div>
              )}
              {error && <p className="py-10 text-center text-sm text-rose">{error}</p>}
              {!loading && !error && items.length === 0 && (
                <div className="rounded-xl bg-[var(--hud-bg-solid)] py-10 text-center text-sm text-haze">
                  Пока нет завершённых розыгрышей.
                </div>
              )}
              {!loading && !error && items.length > 0 && (
                <div className="flex flex-col gap-2">
                  {items.map((item) => (
                    <DrawRow key={`${item.giveawayId}-${item.rollIndex ?? item.drawnAt}`} item={item} />
                  ))}
                </div>
              )}
            </section>
          </div>
        </Container>
      </main>
      <PublicFooter width="xl">
        <span className="text-xs text-shade">© 2026 1MP Studio</span>
      </PublicFooter>
    </PublicPage>
  );
}
