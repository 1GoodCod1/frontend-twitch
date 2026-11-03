import { useEffect, useMemo, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { winnersApi, WinnerStatus, type Winner } from '../api/winners.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getErrorMessage } from '../utils/errors';
import {
  btnQuiet,
  glassPanel,
  inputDashboard,
} from '../components/streamer-dashboard/dashboardUi';
import WinnerInfoModal from '../components/WinnerInfoModal';
import { UserAvatar } from '../components/common/UserAvatar';
import { WinnerStatusBadge } from '../components/common/WinnerStatusBadge';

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

  if (!parsed) {
    return <span className="select-none pl-1 text-xs text-shade/40">—</span>;
  }

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    void navigator.clipboard.writeText(parsed.body);
    toast.success(t('common.copied', 'Текст скопирован'));
  };

  return (
    <div className="group/msg relative inline-flex max-w-full">
      {/* Pill button */}
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-line/60 bg-veil/40 px-2.5 py-1 text-xs text-mist/90 transition-all duration-150 hover:border-peach/50 hover:bg-veil/90 hover:text-mist hover:shadow-sm"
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
          <span className="shrink-0 rounded bg-canvas/70 px-1 py-0.5 font-mono text-[10px] text-shade/90">
            {parsed.time}
          </span>
        )}

        <span className="truncate font-normal text-mist/90">
          «{parsed.body}»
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
        <div className="overflow-hidden rounded-xl border border-line bg-plum/95 p-3.5 shadow-2xl shadow-canvas/90 backdrop-blur-md">
          {/* Header */}
          <div className="mb-2.5 flex items-center justify-between border-b border-line/60 pb-2">
            <div className="flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-md bg-peach/10 text-peach">
                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-mist">
                Ответ в чате
              </span>
            </div>
            {parsed.time && (
              <span className="rounded bg-canvas/80 px-1.5 py-0.5 font-mono text-[10px] text-shade">
                {parsed.time}
              </span>
            )}
          </div>

          {/* User identification */}
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-peach">
              {parsed.sender || twitchUsername}
            </span>
            <span className="text-[10px] text-shade">Twitch Chat</span>
          </div>

          {/* Full Message Box */}
          <div className="rounded-lg border border-line/50 bg-veil/50 p-2.5">
            <p className="break-words text-xs leading-relaxed text-mist select-text">
              {parsed.body}
            </p>
          </div>

          {/* Quick Copy Footer */}
          <div className="mt-2.5 flex items-center justify-between pt-1 text-[11px] text-shade">
            <span className="flex items-center gap-1">
              <svg className="h-3 w-3 text-peach" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Кликните, чтобы скопировать
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-peach hover:bg-peach/10 transition-colors"
            >
              Скопировать
            </button>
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
        {/* Шапка: заголовок и действия (сортировка + обновить) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h1 className="vl-display text-2xl font-semibold text-mist sm:text-3xl">
              {t('winnersHistory.title')}
            </h1>
            <span className="font-num text-lg font-semibold tabular-nums text-shade">{winners.length}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              className={`${btnQuiet} h-10 px-3.5 text-xs font-semibold`}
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
              className={`${btnQuiet} h-10 w-10 p-0`}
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

        {/* Отдельная панель фильтрации и поиска в стиле страницы депозитов */}
        <div className={`${glassPanel} flex flex-col gap-3.5 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between`}>
          {/* Большие кнопки-фильтры в стиле DepositStats */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line/70 bg-dusk/50 p-1" role="tablist">
            {tabs.map((tab) => {
              const isActive = statusFilter === tab.id;
              const activeBg =
                tab.tone === 'won'
                  ? 'bg-gradient-to-b from-[#22c55e] to-[#16a34a] text-white shadow-md shadow-mint/25'
                  : tab.tone === 'rerolled'
                    ? 'bg-amber-400 text-[#141414] shadow-sm'
                    : tab.tone === 'blocked'
                      ? 'bg-rose text-[#141414] shadow-sm'
                      : 'bg-peach text-[#141414] shadow-sm';

              const badgeStyle = isActive
                ? 'bg-black/20 text-current'
                : tab.tone === 'won'
                  ? 'text-mint bg-mint/15 border border-mint/25'
                  : tab.tone === 'rerolled'
                    ? 'text-amber-400 bg-amber-500/10'
                    : tab.tone === 'blocked'
                      ? 'text-rose-400 bg-rose-500/10'
                      : 'text-haze bg-veil/80';

              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-all ${
                    isActive ? activeBg : 'text-haze hover:bg-veil/60 hover:text-mist'
                  }`}
                >
                  <span>{t(tab.key)}</span>
                  <span className={`font-num rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums ${badgeStyle}`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Отдельный большой поиск */}
          <div className="relative min-w-[260px] lg:w-80">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-shade">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('winnersHistory.searchPlaceholder', 'Поиск по нику или названию розыгрыша…')}
              className={`${inputDashboard} !h-10 pl-10 pr-9 text-sm`}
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
        </div>

        <section className={`${glassPanel} relative overflow-visible`}>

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
                  className={`${btnQuiet} mt-3 px-3 py-1 text-xs`}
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
                  className={`hidden lg:grid ${rowGrid} items-center gap-x-4 border-b border-line/70 bg-veil/25 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-shade`}
                >
                  <div>{t('winnersHistory.winner', 'Победитель')}</div>
                  <div>{t('winnersHistory.giveawayLabel', 'Розыгрыш')}</div>
                  <div>{t('winnersHistory.responseMessage', 'Сообщение в чате')}</div>
                  <div>{t('winnersHistory.status', 'Статус')}</div>
                  <div className="text-right">{t('winnersHistory.actions', 'Действия')}</div>
                </div>

                <ul className="divide-y divide-line/60">
                  {filteredWinners.map((winner, index) => {
                    const wonDate = format(new Date(winner.wonAt), 'd MMM yyyy, HH:mm', { locale: dfLocale });
                    const entryMode = winner.giveaway?.settings?.entryMode;
                    const keyword = winner.giveaway?.settings?.keyword;
                    const isNearTop = index < 2;

                    return (
                      <li
                        key={winner.id}
                        className={`grid ${rowGrid} items-center gap-x-4 gap-y-2 px-4 py-3 transition-colors hover:bg-veil/30`}
                      >
                        {/* 1. Аватар, ник и дата */}
                        <div className="flex min-w-0 items-center gap-2.5">
                          <UserAvatar url={winner.user?.twitchAvatar} username={winner.twitchUsername} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-mist">{winner.twitchUsername}</span>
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
                          <span className="truncate font-medium">
                            {winner.giveaway?.title || t('winnersHistory.defaultTitle')}
                          </span>
                          {entryMode === 'keyword' && keyword && (
                            <span className="shrink-0 rounded-md border border-peach/20 bg-canvas/80 px-1.5 py-0.5 font-mono text-[10px] text-peach">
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
                          <WinnerStatusBadge status={winner.status} rerollReason={winner.rerollReason} />
                        </div>

                        {/* 5. Действия */}
                        <div className="flex shrink-0 items-center gap-1.5 sm:justify-end">
                          <button
                            type="button"
                            onClick={() => setSelectedWinner(winner)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-line/60 bg-veil/40 px-2.5 py-1 text-xs font-medium text-shade transition-colors hover:border-line hover:bg-veil hover:text-mist"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-line/60 bg-veil/40 px-2.5 py-1 text-xs font-medium text-shade transition-colors hover:border-peach/40 hover:bg-peach/10 hover:text-peach"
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
