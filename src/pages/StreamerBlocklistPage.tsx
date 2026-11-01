import { useEffect, useMemo, useState, useCallback } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { streamerBlocksApi, type StreamerBlockedUser } from '../api/streamerBlocks.api';
import { publicApi, type TwitchUser } from '../api/public.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getErrorMessage } from '../utils/errors';
import {
  btnQuiet,
  btnStop,
  glassNested,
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
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        {/* Шапка страницы: без шума и лишнего текста */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="vl-display text-2xl font-semibold text-mist sm:text-3xl">
              Блок-лист
            </h1>
            <span className="rounded-full border border-rose/30 bg-rose/10 px-2.5 py-0.5 font-num text-xs font-semibold tabular-nums text-rose">
              {blocked.length}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Поиск */}
            <div className="relative w-48 sm:w-64">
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
                  className="absolute inset-y-0 right-0 flex items-center pr-2 text-shade hover:text-mist"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => void loadBlocked(true)}
              disabled={loading || refreshing}
              className={`${btnQuiet} p-2 text-xs`}
              title="Обновить"
              aria-label="Обновить"
            >
              <svg
                className={`h-4 w-4 ${refreshing ? 'animate-spin text-rose' : 'text-shade'}`}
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
              className={`${btnStop} !bg-rose text-white hover:!bg-rose/85 px-3.5 py-1.5 text-xs font-semibold`}
            >
              + Заблокировать
            </button>
          </div>
        </div>

        {/* Список заблокированных */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-rose" />
          </div>
        ) : filtered.length === 0 ? (
          <div className={`${glassPanel} flex flex-col items-center justify-center py-16 text-center`}>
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((b) => {
              const blockedDate = format(new Date(b.blockedAt), 'd MMM yyyy, HH:mm', { locale: dfLocale });
              const isUnblocking = unblockingId === b.twitchUserId;

              return (
                <div
                  key={b.twitchUserId}
                  className={`${glassNested} flex flex-col justify-between p-3.5 transition-colors hover:border-line hover:bg-veil/90`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserAvatar
                          username={b.twitchUsername}
                          size="md"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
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
                          <p className="font-num text-[11px] text-shade">{blockedDate}</p>
                        </div>
                      </div>

                      <span className="shrink-0 rounded-full border border-rose/30 bg-rose/10 px-2 py-0.5 text-[10px] font-semibold text-rose">
                        Блок
                      </span>
                    </div>

                    {b.reason && (
                      <p className="rounded-md border border-line-soft bg-canvas/40 px-2.5 py-1 text-xs text-mist/80">
                        {b.reason}
                      </p>
                    )}
                  </div>

                  {/* Кнопка разблокировки */}
                  <div className="mt-3 border-t border-line-soft pt-2.5 text-right">
                    <button
                      type="button"
                      disabled={isUnblocking}
                      onClick={() => setPendingUnblock(b)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-mint/25 bg-mint/[0.06] px-2.5 py-1 text-xs font-medium text-mint transition-colors hover:border-mint/45 hover:bg-mint/15 disabled:opacity-50"
                    >
                      <span>{isUnblocking ? '…' : 'Разблокировать'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Модалка добавления в блок-лист */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={closeAddModal}
        >
          <div
            className={`${glassPanel} relative flex w-full max-w-sm flex-col overflow-hidden shadow-2xl shadow-black`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-rose" />

            <div className="flex shrink-0 items-center justify-between border-b border-mist/[0.08] px-5 py-3.5">
              <h3 className="text-sm font-semibold text-mist">Заблокировать пользователя</h3>
              <button
                type="button"
                onClick={closeAddModal}
                disabled={submittingBlock}
                className="rounded-lg border border-mist/10 bg-mist/[0.04] px-2 py-0.5 text-xs text-shade hover:text-mist"
              >
                {t('common.close')}
              </button>
            </div>

            <form onSubmit={handleAddBlock} className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-mist">Ник на Twitch</label>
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
                    className={inputDashboard}
                  />
                  {verifyingUser && (
                    <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
                    </div>
                  )}
                </div>

                {userError && (
                  <p className="text-[11px] text-rose">{userError}</p>
                )}

                {verifiedUser && (
                  <div className="flex items-center gap-2 rounded-lg border border-mint/25 bg-mint/[0.06] p-2">
                    <UserAvatar url={verifiedUser.profile_image_url} username={verifiedUser.login} size="sm" />
                    <span className="text-xs font-medium text-mist">{verifiedUser.display_name}</span>
                    <span className="text-[10px] text-mint">✓ подтверждён</span>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-mist">Причина</label>
                <input
                  type="text"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Спам, твинк..."
                  className={inputDashboard}
                />

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {['Спам', 'Твинк', 'Нарушение правил', 'Не отвечает'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setReasonInput(chip)}
                      className="rounded-md border border-line-soft bg-veil/70 px-2 py-0.5 text-[10px] text-shade transition-colors hover:border-line hover:text-mist"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeAddModal}
                  disabled={submittingBlock}
                  className={`${btnQuiet} px-3 py-1.5 text-xs`}
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={submittingBlock || !usernameInput.trim()}
                  className={`${btnStop} !bg-rose text-white hover:!bg-rose/85 px-4 py-1.5 text-xs font-semibold`}
                >
                  {submittingBlock ? '…' : 'Заблокировать'}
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
