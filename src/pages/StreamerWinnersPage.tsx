import { useEffect, useMemo, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { winnersApi, WinnerStatus, type Winner } from '../api/winners.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getErrorMessage } from '../utils/errors';
import WinnerInfoModal from '../components/WinnerInfoModal';
import { parseTelegramCommand } from '../utils/telegramMask';
import { HiddenTelegramBadge } from '../components/common/HiddenTelegramBadge';
import { UserAvatar } from '../components/common/UserAvatar';
import { WinnerStatusBadge } from '../components/common/WinnerStatusBadge';
import { giveawayTitle } from '../utils/giveawayTitle';

type StatusFilter = 'all' | 'WON' | 'REROLLED' | 'BLOCKED';

const ExternalIcon = ({ className = 'h-3 w-3' }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
  </svg>
);

interface ParsedChatMsg {
  time: string | null;
  sender: string | null;
  body: string;
}

function parseChatMessage(raw?: string | null): ParsedChatMsg | null {
  if (!raw || !raw.trim()) return null;
  const cleaned = raw.trim();
  const stripped = cleaned.replace(/^[«"]/, '').replace(/[»"]$/, '');
  const match = stripped.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s+([^:\s]+):\s*(.*)$/s);
  if (match) {
    return {
      time: match[1],
      sender: match[2],
      body: match[3],
    };
  }
  return {
    time: null,
    sender: null,
    body: stripped,
  };
}

function WinnerChatMessage({
  rawMessage,
  twitchUsername,
  isNearTop = false,
}: {
  rawMessage?: string | null;
  twitchUsername: string;
  isNearTop?: boolean;
}) {
  const { t } = useTranslation();
  const parsed = useMemo(() => parseChatMessage(rawMessage), [rawMessage]);

  const tgCommand = useMemo(() => (parsed ? parseTelegramCommand(parsed.body) : null), [parsed]);

  if (!parsed) {
    return <span className="select-none pl-1 text-xs text-shade/40">—</span>;
  }

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(tgCommand?.handle || parsed.body);
    toast.success(tgCommand ? 'Telegram скопирован' : t('common.copied', 'Текст скопирован'));
  };

  return (
    <div className="group/msg relative inline-flex max-w-full">
      {/* Pill button */}
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1.5 text-xs font-medium text-mist/90 transition-colors hover:bg-white/[0.12] hover:text-mist"
        title="Нажмите, чтобы скопировать"
      >
        <svg
          className="h-3 w-3 shrink-0 text-peach/80 transition-colors group-hover/msg:text-peach"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
          />
        </svg>

        {parsed.time && (
          <span className="shrink-0 font-num text-[11px] text-shade">
            {parsed.time}
          </span>
        )}

        <span className="truncate font-normal text-mist/90">
          {tgCommand ? 'Telegram скрыт' : parsed.body}
        </span>
      </button>

      {/* Popover Hover Card */}
      <div
        className={`pointer-events-none absolute left-0 z-50 w-72 sm:w-80 opacity-0 transition-all duration-200 ease-out group-hover/msg:pointer-events-auto group-hover/msg:opacity-100 ${
          isNearTop
            ? 'top-full mt-2 translate-y-1 group-hover/msg:translate-y-0'
            : 'bottom-full mb-2 -translate-y-1 group-hover/msg:translate-y-0'
        }`}
      >
        <div className="overflow-hidden rounded-2xl bg-[var(--color-raised)] p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]">
          <div className="mb-2 flex items-center justify-between gap-3 px-0.5 text-xs">
            <span className="truncate font-bold text-peach">{parsed.sender || twitchUsername}</span>
            {parsed.time && <span className="shrink-0 font-num text-[11px] text-shade">{parsed.time}</span>}
          </div>
          <div className="rounded-xl bg-[var(--hud-bg-3)] p-3">
            {tgCommand ? (
              <HiddenTelegramBadge parsed={tgCommand} canReveal />
            ) : (
              <p className="break-words text-xs leading-relaxed text-mist select-text">{parsed.body}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function StreamerWinnersPage() {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);

  const [winners, setWinners] = useState<Winner[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [selectedWinner, setSelectedWinner] = useState<Winner | null>(null);

  const loadWinners = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await winnersApi.getAll();
      setWinners(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не удалось загрузить историю победителей'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadWinners();
  }, [loadWinners]);

  // Статистика для бейджей на вкладках
  const counts = useMemo(() => {
    let won = 0;
    let rerolled = 0;
    let blocked = 0;

    for (const w of winners) {
      if (w.status === WinnerStatus.WON) won++;
      else if (w.status === WinnerStatus.REROLLED) rerolled++;
      else if (w.status === WinnerStatus.BLOCKED) blocked++;
    }

    return { total: winners.length, won, rerolled, blocked };
  }, [winners]);

  // Фильтрация и сортировка
  const filteredWinners = useMemo(() => {
    const q = search.trim().toLowerCase();

    return winners
      .filter((w) => {
        if (statusFilter !== 'all' && w.status !== statusFilter) return false;
        if (q) {
          const matchNick = w.twitchUsername.toLowerCase().includes(q);
          const matchGw = (w.giveaway?.title || '').toLowerCase().includes(q);
          const matchMsg = (w.responseMessage || '').toLowerCase().includes(q);
          if (!matchNick && !matchGw && !matchMsg) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const tA = new Date(a.wonAt).getTime();
        const tB = new Date(b.wonAt).getTime();
        return sortOrder === 'desc' ? tB - tA : tA - tB;
      });
  }, [winners, search, statusFilter, sortOrder]);

  const tabs = [
    { id: 'all', key: 'winnersHistory.filterAll', count: counts.total, tone: 'neutral' },
    { id: 'WON', key: 'winnersHistory.filterWon', count: counts.won, tone: 'won' },
    { id: 'REROLLED', key: 'winnersHistory.filterRerolled', count: counts.rerolled, tone: 'rerolled' },
    { id: 'BLOCKED', key: 'winnersHistory.filterBlocked', count: counts.blocked, tone: 'blocked' },
  ] as const;

  const rowGrid = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(210px,1.2fr)_minmax(180px,1.1fr)_minmax(240px,1.8fr)_minmax(190px,auto)_minmax(160px,auto)]';

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        {/* Панель: фильтры по статусу, поиск, сортировка, обновить */}
        <div className="hud-panel flex flex-col gap-3 p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--hud-field)] p-1" role="tablist">
            {tabs.map((tab) => {
              const isActive = statusFilter === tab.id;
              const dot =
                tab.tone === 'won'
                  ? 'bg-mint'
                  : tab.tone === 'rerolled'
                    ? 'bg-amber-400'
                    : tab.tone === 'blocked'
                      ? 'bg-rose'
                      : '';
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex h-9 items-center gap-2 rounded-[9px] px-3.5 text-[13px] font-semibold transition-colors ${
                    isActive ? 'bg-[var(--hud-bg-3)] text-mist' : 'text-haze hover:text-mist'
                  }`}
                >
                  {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden />}
                  <span>{t(tab.key)}</span>
                  <span className={`font-num text-xs font-bold tabular-nums ${isActive ? 'text-haze' : 'text-shade'}`}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1 lg:w-72 lg:flex-none">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-shade">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('winnersHistory.searchPlaceholder')}
                className="hud-input !h-11 pl-10 pr-9 text-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-shade hover:text-mist"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              className={`hud-btn hud-btn-ghost !h-11 px-3.5 text-[13px]`}
              title={t('winnersHistory.sortLabel', 'Сортировка')}
            >
              <span>{sortOrder === 'desc' ? t('winnersHistory.sortNewest') : t('winnersHistory.sortOldest')}</span>
              <svg className="h-3.5 w-3.5 text-shade" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d={sortOrder === 'desc' ? 'M19 9l-7 7-7-7' : 'M5 15l7-7 7 7'}
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => void loadWinners(true)}
              disabled={loading || refreshing}
              className={`hud-btn hud-btn-ghost !h-11 !w-11 p-0`}
              title={t('winnersHistory.refresh')}
              aria-label={t('winnersHistory.refresh')}
            >
              <svg
                className={`mx-auto h-4 w-4 ${refreshing ? 'animate-spin text-peach' : 'text-shade'}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            </button>
          </div>
        </div>

        <section className={`hud-panel relative overflow-visible`}>

          {/* Список победителей */}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
            </div>
          ) : filteredWinners.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm font-medium text-mist">
                {search || statusFilter !== 'all' ? t('winnersHistory.emptySearch', 'Ничего не найдено') : t('winnersHistory.empty')}
              </p>
              {(search || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setStatusFilter('all');
                  }}
                  className={`hud-btn hud-btn-ghost mt-3 px-3 py-1 text-xs`}
                >
                  {t('winnersHistory.resetSearch', 'Сбросить фильтры')}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto lg:overflow-visible">
              <div className="min-w-[880px] lg:min-w-0">
                {/* Шапка таблицы для десктопа */}
                <div
                  className={`hidden lg:grid ${rowGrid} items-center gap-x-4 border-b border-[var(--hud-line)] bg-[var(--hud-bg-head)] px-5 py-3 text-[12px] font-semibold text-shade`}
                >
                  <div>{t('winnersHistory.winner', 'Победитель')}</div>
                  <div>{t('winnersHistory.giveawayLabel', 'Розыгрыш')}</div>
                  <div>{t('winnersHistory.responseMessage', 'Сообщение в чате')}</div>
                  <div>{t('winnersHistory.status', 'Статус')}</div>
                  <div className="text-right">{t('winnersHistory.actions', 'Действия')}</div>
                </div>

                <ul className="divide-y divide-[var(--hud-line)]">
                  {filteredWinners.map((winner, index) => {
                    const wonDate = format(new Date(winner.wonAt), 'd MMM yyyy, HH:mm', { locale: dfLocale });
                    const entryMode = winner.giveaway?.settings?.entryMode;
                    const keyword = winner.giveaway?.settings?.keyword;
                    const isNearTop = index < 2;

                    return (
                      <li
                        key={winner.id}
                        className={`grid ${rowGrid} items-center gap-x-4 gap-y-2 px-5 py-3.5 transition-colors hover:bg-white/[0.025]`}
                      >
                        {/* 1. Аватар, ник и дата */}
                        <div className="flex min-w-0 items-center gap-2.5">
                          <UserAvatar url={winner.user?.twitchAvatar} username={winner.twitchUsername} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[15px] font-bold text-mist">{winner.twitchUsername}</span>
                              <a
                                href={`https://twitch.tv/${winner.twitchUsername}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-shade transition-colors hover:text-peach"
                                title={t('winnersHistory.twitchProfile', 'Twitch профиль')}
                              >
                                <ExternalIcon />
                              </a>
                            </div>
                            <p className="font-num text-[11px] text-shade">{wonDate}</p>
                          </div>
                        </div>

                        {/* 2. Название розыгрыша */}
                        <div className="flex min-w-0 items-center gap-2 text-xs text-mist/90">
                          {giveawayTitle(winner.giveaway?.title) && (
                            <span className="truncate font-medium">{giveawayTitle(winner.giveaway?.title)}</span>
                          )}
                          {entryMode === 'keyword' && keyword && (
                            <span className="shrink-0 rounded-md bg-peach/10 px-1.5 py-0.5 font-num text-[11px] font-semibold text-peach">
                              #{keyword}
                            </span>
                          )}
                        </div>

                        {/* 3. Ответ победителя в чате с красивым ховером */}
                        <div className="min-w-0">
                          <WinnerChatMessage
                            rawMessage={winner.responseMessage}
                            twitchUsername={winner.twitchUsername}
                            isNearTop={isNearTop}
                          />
                        </div>

                        {/* 4. Статус (с достаточной шириной, никогда не перекрывает кнопки) */}
                        <div className="flex min-w-0 items-center">
                          <WinnerStatusBadge className="" status={winner.status} rerollReason={winner.rerollReason} />
                        </div>

                        {/* 5. Действия */}
                        <div className="flex shrink-0 items-center gap-1.5 sm:justify-end">
                          <button
                            type="button"
                            onClick={() => setSelectedWinner(winner)}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--hud-bg-3)] px-3 text-xs font-semibold text-haze transition-colors hover:bg-white/[0.12] hover:text-mist"
                          >
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span>Заметки</span>
                          </button>

                          <a
                            href={`/user/${winner.twitchUsername}#channels`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--hud-bg-3)] px-3 text-xs font-semibold text-haze transition-colors hover:bg-white/[0.12] hover:text-mist"
                            title={t('winnersHistory.subscriptionsBtn', 'Подписки')}
                          >
                            <span>Подписки</span>
                            <ExternalIcon />
                          </a>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Модалка с заметками и деталями */}
      {selectedWinner && (
        <WinnerInfoModal
          winner={selectedWinner}
          onClose={() => setSelectedWinner(null)}
        />
      )}
    </div>
  );
}
