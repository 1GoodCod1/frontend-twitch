import { useEffect, useMemo, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { winnersApi, WinnerStatus, type Winner } from '../api/winners.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getErrorMessage } from '../utils/errors';
import {
  btnQuiet,
  glassNested,
  glassPanel,
  inputDashboard,
} from '../components/streamer-dashboard/dashboardUi';
import WinnerInfoModal from '../components/WinnerInfoModal';
import { UserAvatar } from '../components/common/UserAvatar';

type StatusFilter = 'all' | 'WON' | 'REROLLED' | 'BLOCKED';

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

  const getRerollReasonLabel = (reason?: Winner['rerollReason']) => {
    if (!reason) return null;
    switch (reason) {
      case 'COOLDOWN':
        return t('winnersHistory.rerollReasonCooldown');
      case 'TWINK':
        return t('winnersHistory.rerollReasonTwink');
      case 'NO_RESPONSE':
        return t('winnersHistory.rerollReasonNoResponse');
      case 'SUSPICIOUS':
        return t('winnersHistory.rerollReasonSuspicious');
      default:
        return reason;
    }
  };

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        {/* Шапка: лаконичный заголовок и действия */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="vl-display text-2xl font-semibold text-mist sm:text-3xl">
              {t('winnersHistory.title')}
            </h1>
            <span className="rounded-full border border-line-soft bg-veil/80 px-2.5 py-0.5 font-num text-xs font-semibold tabular-nums text-shade">
              {winners.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
              className={`${btnQuiet} px-3 py-1.5 text-xs`}
              title="Сортировка"
            >
              <span>{sortOrder === 'desc' ? t('winnersHistory.sortNewest') : t('winnersHistory.sortOldest')}</span>
              <svg className="h-3 w-3 text-shade" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
              className={`${btnQuiet} p-2 text-xs`}
              title={t('winnersHistory.refresh')}
              aria-label={t('winnersHistory.refresh')}
            >
              <svg
                className={`h-4 w-4 ${refreshing ? 'animate-spin text-peach' : 'text-shade'}`}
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

        {/* Панель фильтров: вкладки + компактный поиск в одну строку */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'winnersHistory.filterAll', counts.total],
                ['WON', 'winnersHistory.filterWon', counts.won],
                ['REROLLED', 'winnersHistory.filterRerolled', counts.rerolled],
                ['BLOCKED', 'winnersHistory.filterBlocked', counts.blocked],
              ] as const
            ).map(([id, key, count]) => {
              const isActive = statusFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStatusFilter(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-peach text-white'
                      : 'bg-veil/70 text-shade hover:bg-veil hover:text-mist'
                  }`}
                >
                  <span>{t(key)}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-num text-[10px] tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-canvas/50 text-shade'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[240px] sm:w-72">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-shade">
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Поиск по нику…"
              className={`${inputDashboard} !py-1.5 pl-8 pr-7 text-xs`}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-shade hover:text-mist"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Список победителей */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
          </div>
        ) : filteredWinners.length === 0 ? (
          <div className={`${glassPanel} flex flex-col items-center justify-center py-16 text-center`}>
            <p className="text-sm font-medium text-mist">
              {search || statusFilter !== 'all' ? 'Ничего не найдено' : t('winnersHistory.empty')}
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
                Сбросить фильтры
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredWinners.map((winner) => {
              const wonDate = format(new Date(winner.wonAt), 'd MMM yyyy, HH:mm', { locale: dfLocale });
              const rerollReason = getRerollReasonLabel(winner.rerollReason);
              const isWon = winner.status === WinnerStatus.WON;
              const isRerolled = winner.status === WinnerStatus.REROLLED;
              const isBlocked = winner.status === WinnerStatus.BLOCKED;

              const entryMode = winner.giveaway?.settings?.entryMode;
              const keyword = winner.giveaway?.settings?.keyword;

              return (
                <div
                  key={winner.id}
                  className={`${glassNested} flex flex-col justify-between p-3.5 transition-colors hover:border-line hover:bg-veil/90`}
                >
                  <div className="space-y-3">
                    {/* Аватар, ник и статус */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          url={winner.user?.twitchAvatar}
                          username={winner.twitchUsername}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-semibold text-mist">
                              {winner.twitchUsername}
                            </span>
                            <a
                              href={`https://twitch.tv/${winner.twitchUsername}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-shade transition-colors hover:text-peach"
                              title="Twitch профиль"
                            >
                              <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                              </svg>
                            </a>
                          </div>
                          <p className="font-num text-[11px] text-shade">{wonDate}</p>
                        </div>
                      </div>

                      {/* Бейдж статуса */}
                      {isWon && (
                        <span className="shrink-0 rounded-full border border-lilac/30 bg-lilac/10 px-2 py-0.5 text-[10px] font-semibold text-lilac">
                          {t('winnersHistory.statusWon')}
                        </span>
                      )}
                      {isRerolled && (
                        <span
                          className="shrink-0 rounded-full border border-peach/30 bg-peach/10 px-2 py-0.5 text-[10px] font-semibold text-peach"
                          title={rerollReason || undefined}
                        >
                          {rerollReason ? `Реролл: ${rerollReason}` : t('winnersHistory.statusRerolled')}
                        </span>
                      )}
                      {isBlocked && (
                        <span className="shrink-0 rounded-full border border-rose/30 bg-rose/10 px-2 py-0.5 text-[10px] font-semibold text-rose">
                          {t('winnersHistory.statusBlocked')}
                        </span>
                      )}
                    </div>

                    {/* Название розыгрыша */}
                    <div className="flex items-center justify-between gap-2 text-xs text-mist/90">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <svg className="h-3.5 w-3.5 shrink-0 text-peach" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                        </svg>
                        <span className="truncate text-xs font-medium">
                          {winner.giveaway?.title || t('winnersHistory.defaultTitle')}
                        </span>
                      </div>
                      {entryMode === 'keyword' && keyword && (
                        <span className="shrink-0 rounded-md bg-canvas/70 px-1.5 py-0.5 font-mono text-[10px] text-shade">
                          #{keyword}
                        </span>
                      )}
                    </div>

                    {/* Ответ победителя если был */}
                    {winner.responseMessage && (
                      <div className="rounded-md border border-line-soft bg-canvas/50 px-2.5 py-1.5 text-xs italic text-mist/80">
                        «{winner.responseMessage}»
                      </div>
                    )}
                  </div>

                  {/* Нижняя панель действий */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line-soft pt-2.5">
                    <button
                      type="button"
                      onClick={() => setSelectedWinner(winner)}
                      className="inline-flex items-center gap-1.5 text-xs text-shade transition-colors hover:text-mist"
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
                      className="inline-flex items-center gap-1 text-xs text-shade transition-colors hover:text-peach"
                      title="Подписки пользователя"
                    >
                      <span>Подписки</span>
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
