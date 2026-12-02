import { useEffect, useMemo, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { streamerBlocksApi, type StreamerBlockedUser } from '../api/streamerBlocks.api';
import { publicApi, type TwitchUser } from '../api/public.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getErrorMessage } from '../utils/errors';
import {
  btnCancel,
  btnQuiet,
  glassPanel,
  inputDashboard,
} from '../components/streamer-dashboard/dashboardUi';
import { ConfirmDialog } from '../components/streamer-dashboard/ConfirmDialog';
import { UserAvatar } from '../components/common/UserAvatar';

export default function StreamerBlocklistPage() {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);

  const [blocked, setBlocked] = useState<StreamerBlockedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  // Разблокировка
  const [unblockingId, setUnblockingId] = useState<string | null>(null);
  const [pendingUnblock, setPendingUnblock] = useState<StreamerBlockedUser | null>(null);

  // Добавление в блок-лист
  const [showAddModal, setShowAddModal] = useState(false);
  const [usernameInput, setUsernameInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [verifyingUser, setVerifyingUser] = useState(false);
  const [verifiedUser, setVerifiedUser] = useState<TwitchUser | null>(null);
  const [userError, setUserError] = useState<string | null>(null);
  const [submittingBlock, setSubmittingBlock] = useState(false);

  const loadBlocked = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await streamerBlocksApi.list();
      setBlocked(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не удалось загрузить блок-лист'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadBlocked();
  }, [loadBlocked]);

  // Фильтрация поиска
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return blocked;
    return blocked.filter((b) =>
      b.twitchUsername.toLowerCase().includes(q) || (b.reason && b.reason.toLowerCase().includes(q))
    );
  }, [blocked, search]);

  // Разблокировка
  const handleUnblock = async (b: StreamerBlockedUser) => {
    setPendingUnblock(null);
    setUnblockingId(b.twitchUserId);
    try {
      await streamerBlocksApi.unblock(b.twitchUserId);
      setBlocked((prev) => prev.filter((x) => x.twitchUserId !== b.twitchUserId));
      toast.success(t('blockedUsers.unblocked', { user: b.twitchUsername }));
    } catch {
      toast.error('Не удалось снять блокировку');
    } finally {
      setUnblockingId(null);
    }
  };

  // Проверка ника
  const handleVerifyUser = async (nick: string) => {
    const clean = nick.trim().toLowerCase();
    if (!clean) {
      setVerifiedUser(null);
      setUserError(null);
      return;
    }

    setVerifyingUser(true);
    setUserError(null);
    try {
      const user = await publicApi.findTwitchUser(clean);
      if (!user?.id) {
        setVerifiedUser(null);
        setUserError('Пользователь не найден на Twitch');
      } else {
        setVerifiedUser(user);
        setUserError(null);
      }
    } catch {
      setVerifiedUser(null);
      setUserError('Пользователь не найден на Twitch');
    } finally {
      setVerifyingUser(false);
    }
  };

  // Добавление в блок-лист
  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNick = usernameInput.trim().toLowerCase();
    if (!cleanNick) return;

    setSubmittingBlock(true);
    try {
      let targetUser = verifiedUser;
      if (!targetUser || targetUser.login.toLowerCase() !== cleanNick) {
        targetUser = await publicApi.findTwitchUser(cleanNick);
        if (!targetUser?.id) {
          toast.error('Пользователь не найден на Twitch');
          setSubmittingBlock(false);
          return;
        }
      }

      await streamerBlocksApi.block({
        twitchUserId: targetUser.id,
        twitchUsername: targetUser.login,
        reason: reasonInput.trim() || undefined,
      });

      toast.success(`Пользователь ${targetUser.login} заблокирован`);
      setShowAddModal(false);
      setUsernameInput('');
      setReasonInput('');
      setVerifiedUser(null);
      setUserError(null);
      void loadBlocked(true);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Не удалось заблокировать пользователя'));
    } finally {
      setSubmittingBlock(false);
    }
  };

  const closeAddModal = () => {
    if (submittingBlock) return;
    setShowAddModal(false);
    setUsernameInput('');
    setReasonInput('');
    setVerifiedUser(null);
    setUserError(null);
  };

  return (
    <div className="vl-scroll h-full overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        {/* Шапка страницы: без шума и лишнего текста */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Заголовок раздела — в шапке-полосе; здесь только количество */}
          <span className="inline-flex h-10 items-center gap-2 rounded-lg border border-line/80 bg-plum px-3.5 font-num text-sm text-haze">
            {t('blockedUsers.statTotal')}
            <span className="font-semibold tabular-nums text-rose">{blocked.length}</span>
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadBlocked(true)}
              disabled={loading || refreshing}
              className={`${btnQuiet} h-10 w-10 p-0 text-xs`}
              title="Обновить"
              aria-label="Обновить"
            >
              <svg
                className={`mx-auto h-4 w-4 ${refreshing ? 'animate-spin text-rose' : 'text-shade'}`}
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

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-rose px-5 h-10 font-ui text-sm font-semibold !text-white shadow-sm transition-all hover:bg-rose/85 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
            >
              + Заблокировать
            </button>
          </div>
        </div>

        {/* Отдельная панель поиска и быстрых фильтров в стиле DepositStats */}
        <div className={`${glassPanel} flex flex-col gap-3.5 p-3.5 sm:p-4 lg:flex-row lg:items-center lg:justify-between`}>
          <div className="flex items-center gap-2">
            <span className="font-num text-sm font-semibold uppercase tracking-wider text-shade">
              Пользователей в блоке:
            </span>
            <span className="rounded-lg bg-rose/15 px-3 py-1 font-num text-sm font-bold text-rose">
              {filtered.length} {search ? `из ${blocked.length}` : ''}
            </span>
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
              placeholder="Поиск по нику…"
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

        {/* Список заблокированных */}
        <section className={`${glassPanel} overflow-hidden`}>
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-rose" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-sm font-medium text-mist">
              {search ? 'Никого не нашли' : 'В блок-листе пусто'}
            </p>
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className={`${btnQuiet} mt-3 px-3 py-1 text-xs`}
              >
                Очистить поиск
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-line/60">
            {filtered.map((b) => {
              const blockedDate = format(new Date(b.blockedAt), 'd MMM yyyy, HH:mm', { locale: dfLocale });
              const isUnblocking = unblockingId === b.twitchUserId;

              return (
                <li
                  key={b.twitchUserId}
                  className="group relative grid grid-cols-1 gap-x-4 gap-y-2 py-3 pl-5 pr-4 transition-colors hover:bg-veil/40 sm:grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_9.5rem_auto] lg:items-center"
                >
                  <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-rose/60" aria-hidden />
                  <div className="flex min-w-0 items-center gap-2.5">
                    <UserAvatar
                      username={b.twitchUsername}
                      size="md"
                    />
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-mist">
                        {b.twitchUsername}
                      </span>
                      <a
                        href={`https://twitch.tv/${b.twitchUsername}`}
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
                  </div>

                  <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                    {b.reason ? (
                      <span className="inline-block max-w-full truncate rounded-md border border-line-soft bg-canvas/40 px-2 py-0.5 text-xs text-mist/80" title={b.reason}>
                        {b.reason}
                      </span>
                    ) : (
                      <span className="hidden text-xs text-shade/60 lg:inline">—</span>
                    )}
                  </div>

                  <p className="font-num text-[11px] text-shade sm:row-start-1 sm:col-start-2 sm:text-right lg:col-start-auto lg:row-start-auto lg:text-left">
                    {blockedDate}
                  </p>

                  {/* Кнопка разблокировки */}
                  <div className="lg:text-right">
                    <button
                      type="button"
                      disabled={isUnblocking}
                      onClick={() => setPendingUnblock(b)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-mint/25 bg-mint/[0.06] px-2.5 py-1 text-xs font-medium text-mint transition-colors hover:border-mint/45 hover:bg-mint/15 disabled:opacity-50"
                    >
                      <span>{isUnblocking ? '…' : 'Разблокировать'}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        </section>
      </div>

      {/* Модалка добавления в блок-лист */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={closeAddModal}
        >
          <div
            className="relative flex w-full max-w-md flex-col overflow-hidden rounded-xl border border-mist/[0.1] bg-plum/95 p-6 sm:p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)] backdrop-blur-md"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Шапка модалки */}
            <div className="flex shrink-0 items-center justify-between pb-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose/15 text-rose">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                  </svg>
                </span>
                <h3 className="vl-display text-lg font-bold text-mist">Заблокировать пользователя</h3>
              </div>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={submittingBlock}
                className="grid h-8 w-8 place-items-center rounded-full bg-mist/[0.06] text-haze transition-colors hover:bg-mist/[0.12] hover:text-mist"
                title={t('common.close')}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAddBlock} className="mt-2 space-y-4">
              <div className="space-y-1.5">
                <label className="font-num text-xs font-semibold uppercase tracking-wider text-shade">
                  Ник на Twitch
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    value={usernameInput}
                    onChange={(e) => {
                      setUsernameInput(e.target.value);
                      if (userError) setUserError(null);
                    }}
                    onBlur={() => void handleVerifyUser(usernameInput)}
                    placeholder="viewer123"
                    className={`${inputDashboard} !h-11 text-sm`}
                  />
                  {verifyingUser && (
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3.5">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
                    </div>
                  )}
                </div>

                {userError && (
                  <p className="text-xs font-medium text-rose">{userError}</p>
                )}

                {verifiedUser && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-mint/30 bg-mint/[0.08] p-2.5">
                    <UserAvatar url={verifiedUser.profile_image_url} username={verifiedUser.login} size="sm" />
                    <span className="text-sm font-semibold text-mist">{verifiedUser.display_name}</span>
                    <span className="ml-auto text-xs font-bold text-mint">✓ найден на Twitch</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="font-num text-xs font-semibold uppercase tracking-wider text-shade">
                  Причина блокировки
                </label>
                <input
                  type="text"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Спам, твинк..."
                  className={`${inputDashboard} !h-11 text-sm`}
                />

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {['Спам', 'Твинк', 'Нарушение правил', 'Не отвечает'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setReasonInput(chip)}
                      className="rounded-lg border border-line-soft bg-veil/80 px-2.5 py-1 font-num text-xs font-medium text-shade transition-all hover:border-peach/50 hover:bg-peach/10 hover:text-peach"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={submittingBlock}
                  className={`${btnCancel} h-11 px-5 text-sm font-semibold`}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={submittingBlock || !usernameInput.trim()}
                  className="vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-rose px-6 h-11 font-ui text-sm font-bold !text-white shadow-md shadow-rose/20 transition-all hover:bg-rose/85 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
                >
                  {submittingBlock ? 'Блокировка…' : 'Заблокировать'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Подтверждение разблокировки */}
      {pendingUnblock && (
        <ConfirmDialog
          message={`Снять блокировку с ${pendingUnblock.twitchUsername}? Он снова сможет участвовать в розыгрышах.`}
          confirmLabel="Разблокировать"
          cancelLabel="Отмена"
          tone="primary"
          onConfirm={() => void handleUnblock(pendingUnblock)}
          onCancel={() => setPendingUnblock(null)}
        />
      )}
    </div>
  );
}
