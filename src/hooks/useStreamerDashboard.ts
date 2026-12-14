import { useEffect, useState, useRef, type SubmitEvent } from 'react';
import { useAuthStore } from '../store/authStore';
import { useGiveawaysStore } from '../store/giveawaysStore';
import { useWinnersStore } from '../store/winnersStore';
import { GiveawayStatus } from '../api/giveaways.api';
import { publicApi, TwitchUserStats } from '../api/public.api';
import { WinnerStatus } from '../api/winners.api';
import { notesApi, StreamerNote } from '../api/notes.api';
import { useSocket } from './useSocket';
import type { Winner } from '../api/winners.api';
import type { GiveawayFormData } from '../types/streamer-dashboard';
import { DEFAULT_GIVEAWAY_FORM_DATA } from '../types/streamer-dashboard';
import { buildCreateGiveawayDto, giveawayToCreateDto } from '../utils/giveawayForm';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export function useStreamerDashboard() {
  const { t } = useTranslation();

  const authUser = useAuthStore((s) => s.user);
  const authToken = useAuthStore((s) => s.token);
  const giveawaysRaw = useGiveawaysStore((s) => s.giveaways);
  const giveaways = Array.isArray(giveawaysRaw) ? giveawaysRaw : [];
  const currentGiveaway = useGiveawaysStore((s) => s.currentGiveaway);
  const lastFetchedAt = useGiveawaysStore((s) => s.lastFetchedAt);
  const giveawaysLoading = useGiveawaysStore((s) => s.isLoading);
  const fetchGiveaways = useGiveawaysStore((s) => s.fetchGiveaways);
  const fetchGiveaway = useGiveawaysStore((s) => s.fetchGiveaway);
  const createGiveaway = useGiveawaysStore((s) => s.createGiveaway);
  const startGiveaway = useGiveawaysStore((s) => s.startGiveaway);
  const endGiveaway = useGiveawaysStore((s) => s.endGiveaway);
  const selectWinnerGiveaway = useGiveawaysStore((s) => s.selectWinnerGiveaway);
  const extendGiveaway = useGiveawaysStore((s) => s.extendGiveaway);
  const deleteGiveaway = useGiveawaysStore((s) => s.deleteGiveaway);

  const winners = useWinnersStore((s) => s.winners);
  const winnersLoading = useWinnersStore((s) => s.isLoading);
  const giveawayWinner = useWinnersStore((s) => s.giveawayWinner);
  const fetchWinners = useWinnersStore((s) => s.fetchWinners);
  const fetchWinner = useWinnersStore((s) => s.fetchWinner);
  const rerollWinner = useWinnersStore((s) => s.rerollWinner);
  const blockWinner = useWinnersStore((s) => s.blockWinner);
  const setGiveawayWinner = useWinnersStore((s) => s.setGiveawayWinner);
  const fetchWinnersByGiveaway = useWinnersStore((s) => s.fetchWinnersByGiveaway);

  const GIVEAWAYS_STALE_MS = 60_000;
  const giveawaysStale = !giveaways.length || lastFetchedAt === null || Date.now() - lastFetchedAt > GIVEAWAYS_STALE_MS;

  const activeGiveaways = giveaways.filter((g) => g.status === GiveawayStatus.ACTIVE);
  const [showWinnerModal, setShowWinnerModal] = useState(false);
  const [showSelectWinnerConfirm, setShowSelectWinnerConfirm] = useState(false);
  const [confirmGiveawayId, setConfirmGiveawayId] = useState<string | null>(null);
  const [deletePrompt, setDeletePrompt] = useState<{ id: string; message: string } | null>(null);
  const [timerTick, setTimerTick] = useState(0);
  const lastOpenedWinnerIdRef = useRef<string | null>(null);
  const endingGiveawayIdRef = useRef<string | null>(null);
  const giveawayEndedRetryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [formData, setFormData] = useState<GiveawayFormData>(DEFAULT_GIVEAWAY_FORM_DATA);
  const [showWinnerInfoModal, setShowWinnerInfoModal] = useState(false);
  const [infoModalWinner, setInfoModalWinner] = useState<Winner | null>(null);
  const [winnerStats, setWinnerStats] = useState<TwitchUserStats | null>(null);
  const [statsForWinnerId, setStatsForWinnerId] = useState<string | null>(null);
  const [winnerNotes, setWinnerNotes] = useState<StreamerNote[]>([]);
  const [newNoteText, setNewNoteText] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);
  const [selectingGiveawayId, setSelectingGiveawayId] = useState<string | null>(null);
  const [extendingGiveawayId, setExtendingGiveawayId] = useState<string | null>(null);
  const [endingGiveawayId, setEndingGiveawayId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingGiveawayId, setDeletingGiveawayId] = useState<string | null>(null);
  const [pageReady, setPageReady] = useState(false);

  const streamerChannelId =
    currentGiveaway?.streamer?.twitchChannelId ??
    giveaways.find((g) => g.streamer?.twitchChannelId)?.streamer?.twitchChannelId ??
    null;
  const streamerFromGiveaway =
    currentGiveaway?.streamer ?? giveaways.find((g) => g.streamer?.twitchChannelId)?.streamer;
  const streamerAvatarUrl =
    getTwitchAvatarUrl(authUser?.profileImageUrl || authUser?.twitchAvatar, 70) ||
    getTwitchAvatarUrl(streamerFromGiveaway?.twitchAvatar, 70);

  useEffect(() => {
    return () => {
      if (giveawayEndedRetryTimeoutRef.current !== null) {
        clearTimeout(giveawayEndedRetryTimeoutRef.current);
        giveawayEndedRetryTimeoutRef.current = null;
      }
    };
  }, []);

  const { joinStreamerChat, leaveStreamerChat, participantStatsByGiveaway, isConnected } = useSocket({
    onWinnerResponded: (data) => void fetchWinner(data.winnerId),
    onGiveawayEnded: (data) => {
      if (!data.giveawayId) return;
      if (endingGiveawayIdRef.current === data.giveawayId) {
        endingGiveawayIdRef.current = null;
        void fetchGiveaway(data.giveawayId);
        void fetchGiveaways();
        void fetchWinners();
        return;
      }
      void fetchGiveaway(data.giveawayId);
      void fetchGiveaways();
      void fetchWinners();
      const tryShowWinner = (winner: Winner | null | undefined) => {
        if (!winner?.id) return;
        // Не перезаписываем уже открытого победителя (защита от двойного вызова ниже)
        if (lastOpenedWinnerIdRef.current === winner.id) return;
        lastOpenedWinnerIdRef.current = winner.id;
        setGiveawayWinner(winner);
        setShowWinnerModal(true);
      };
      void fetchWinnersByGiveaway(data.giveawayId).then(tryShowWinner);
      if (giveawayEndedRetryTimeoutRef.current !== null) {
        clearTimeout(giveawayEndedRetryTimeoutRef.current);
        giveawayEndedRetryTimeoutRef.current = null;
      }
      const gid = data.giveawayId;
      giveawayEndedRetryTimeoutRef.current = setTimeout(() => {
        giveawayEndedRetryTimeoutRef.current = null;
        if (lastOpenedWinnerIdRef.current) return;
        void fetchWinnersByGiveaway(gid).then(tryShowWinner);
      }, 500);
    },
    onWinnerSelected: (data) => {
      const incoming = data?.winner as Winner | undefined;
      if (!incoming?.id || !incoming.giveawayId) return;
      const current = useWinnersStore.getState().giveawayWinner;
      // Сокет часто повторяет уже загруженного победителя более бедной копией.
      if (current?.id === incoming.id) {
        setShowWinnerModal(true);
        return;
      }
      lastOpenedWinnerIdRef.current = incoming.id;
      setGiveawayWinner(incoming);
      setShowWinnerModal(true);
    },
  });

  useEffect(() => {
    if (giveawaysStale) void fetchGiveaways();
    void fetchWinners();
  }, [giveawaysStale, fetchGiveaways, fetchWinners]);

  const activeGiveawayIds = activeGiveaways.map((g) => g.id).sort().join(',');
  useEffect(() => {
    activeGiveaways.forEach((g) => {
      void fetchGiveaway(g.id);
      void fetchWinnersByGiveaway(g.id);
    });
  }, [activeGiveawayIds, fetchGiveaway, fetchWinnersByGiveaway]);

  // Чат кабинета: комната стримера на всё время страницы. Повтор при новом розыгрыше подтягивает историю.
  useEffect(() => {
    joinStreamerChat();
    return () => leaveStreamerChat();
  }, [joinStreamerChat, leaveStreamerChat, isConnected, activeGiveawayIds]);

  useEffect(() => {
    if (!giveawayWinner?.id) return;
    if (lastOpenedWinnerIdRef.current === giveawayWinner.id) return;
    lastOpenedWinnerIdRef.current = giveawayWinner.id;
    setShowWinnerModal(true);
    void fetchGiveaway(giveawayWinner.giveawayId);
  }, [giveawayWinner?.id, giveawayWinner?.giveawayId, fetchGiveaway]);

  useEffect(() => {
    if (!showWinnerModal || !giveawayWinner?.id || giveawayWinner.responseMessage || giveawayWinner.respondedAt)
      return;
    const id = giveawayWinner.id;
    void fetchWinner(id);
    const interval = setInterval(() => void fetchWinner(id), 2000);
    return () => clearInterval(interval);
  }, [showWinnerModal, giveawayWinner?.id, giveawayWinner?.responseMessage, giveawayWinner?.respondedAt, fetchWinner]);

  useEffect(() => {
    setWinnerStats(null);
    setStatsForWinnerId(null);
  }, [giveawayWinner?.id]);

  // Загрузка статов победителя сразу при появлении winner (префетч), не ждём открытия модалки
  // Зависимости: стабильные примитивы (id, twitchUserId, channelId-строки) — не объект-ссылка .streamer,
  // чтобы не перезапускаться на каждый fetchWinner/fetchWinners даже при неизменных данных.
  const winnerChannelId =
    giveawayWinner?.streamer?.twitchChannelId ?? currentGiveaway?.streamer?.twitchChannelId;
  useEffect(() => {
    if (!giveawayWinner?.id || !giveawayWinner?.twitchUserId) return;
    const winnerId = giveawayWinner.id;
    const twitchUserId = giveawayWinner.twitchUserId;
    const controller = new AbortController();
    let cancelled = false;
    publicApi
      .getTwitchUserStatsWithAuth(twitchUserId, winnerChannelId, controller.signal, authToken)
      .then((stats) => {
        if (cancelled) return;
        if (stats !== null) setWinnerStats(stats);
        setStatsForWinnerId(winnerId);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof Error && err.name === 'AbortError') return;
        console.warn('[twitch-stats] prefetch failed', err);
        setStatsForWinnerId(winnerId);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [giveawayWinner?.id, giveawayWinner?.twitchUserId, winnerChannelId, authToken]);

  // Автообновление статов победителя (Аккаунт создан, сообщения в чате и т.д.) пока открыта модалка
  const statsRefreshWinnerIdRef = useRef<string | null>(null);
  const STATS_REFRESH_MS = 25_000;
  useEffect(() => {
    if (!showWinnerModal || !giveawayWinner?.id || !giveawayWinner?.twitchUserId) return;
    const winnerId = giveawayWinner.id;
    statsRefreshWinnerIdRef.current = winnerId;
    const twitchUserId = giveawayWinner.twitchUserId;
    const refresh = () => {
      publicApi
        .getTwitchUserStatsWithAuth(twitchUserId, winnerChannelId, undefined, authToken)
        .then((stats) => {
          // Обновляем только если получили данные; null (временная 404/503) — игнорируем
          if (stats !== null && statsRefreshWinnerIdRef.current === winnerId) {
            setWinnerStats(stats);
            setStatsForWinnerId(winnerId);
          }
        })
        .catch((err: unknown) => {
          console.warn('[twitch-stats] refresh failed', err);
        });
    };
    refresh();
    const interval = setInterval(refresh, STATS_REFRESH_MS);
    return () => {
      clearInterval(interval);
      statsRefreshWinnerIdRef.current = null;
    };
   
  }, [showWinnerModal, giveawayWinner?.id, giveawayWinner?.twitchUserId, winnerChannelId, authToken]);

  useEffect(() => {
    if (!showWinnerModal || !giveawayWinner?.id) {
      setWinnerNotes([]);
      return;
    }
    setNotesLoading(true);
    let cancelled = false;
    notesApi
      .getByWinner(giveawayWinner.id)
      .then((list) => {
        if (!cancelled) setWinnerNotes(list);
      })
      .catch(() => {
        if (!cancelled) setWinnerNotes([]);
      })
      .finally(() => {
        if (!cancelled) setNotesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showWinnerModal, giveawayWinner?.id]);

  const firstActive = activeGiveaways[0];
  const entryMode =
    (firstActive?.settings?.entryMode as string) || formData.entryMode || 'keyword';
  const activeKeywords = [
    ...new Set(
      activeGiveaways
        .map((g) => {
          const mode = (g.settings?.entryMode as string) || 'keyword';
          if (mode !== 'keyword') return '';
          return typeof g.settings?.keyword === 'string' ? g.settings.keyword : '';
        })
        .filter((word) => word.length > 0),
    ),
  ];
  const keyword =
    activeKeywords.length > 0
      ? activeKeywords.join(' / ')
      : ((firstActive?.settings?.keyword as string) ?? formData.keyword ?? '+');
  const hasActiveGiveaway = activeGiveaways.length > 0;

  function getParticipantLobby(giveawayId: string): { joined: number; eligible: number; rejected: number | null } {
    const g = giveaways.find((x) => x.id === giveawayId);
    const apiJoined = g?._count?.participants ?? 0;
    const s = participantStatsByGiveaway[giveawayId];
    const joined = Math.max(s?.joined ?? 0, apiJoined);
    const eligible = s !== undefined ? s.eligible : joined;
    return { joined, eligible, rejected: typeof s?.rejected === 'number' ? s.rejected : null };
  }

  function getParticipantCount(giveawayId: string): number {
    return getParticipantLobby(giveawayId).joined;
  }

  function getTimerRemaining(giveawayId: string): string {
    void timerTick; // пересчёт при обновлении тика (каждую секунду)
    const g = giveaways.find((x) => x.id === giveawayId);
    if (!g?.endedAt) return '';
    const end = new Date(g.endedAt).getTime();
    const now = Date.now();
    const ms = Math.max(0, end - now);
    if (ms <= 0) return '0:00';
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  useEffect(() => {
    if (!activeGiveaways.some((g) => (g.duration ?? 0) > 0 && g.endedAt)) return;
    const interval = setInterval(() => setTimerTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [activeGiveawayIds]);

  useEffect(() => {
    if (activeGiveaways.length === 0) return;
    const interval = setInterval(() => {
      if (showWinnerModal && giveawayWinner?.giveawayId) {
        void fetchGiveaway(giveawayWinner.giveawayId);
      }
      void fetchGiveaways();
      void fetchWinners();
    }, 5000);
    return () => clearInterval(interval);
  }, [activeGiveaways.length, showWinnerModal, giveawayWinner?.giveawayId, fetchGiveaway, fetchGiveaways, fetchWinners]);

  // Автообновление истории (розыгрыши + победители) без рефреша, даже когда нет активных
  useEffect(() => {
    const HISTORY_POLL_MS = 30_000;
    const interval = setInterval(() => {
      void fetchGiveaways();
      void fetchWinners();
    }, HISTORY_POLL_MS);
    return () => clearInterval(interval);
  }, [fetchGiveaways, fetchWinners]);

  // Плавное появление после F5: показываем контент после загрузки giveaways (или макс. 500ms)
  useEffect(() => {
    const minDelayMs = 220;
    const maxWaitMs = 500;
    const fallback = setTimeout(() => setPageReady(true), maxWaitMs);
    if (!giveawaysLoading) {
      const ready = setTimeout(() => setPageReady(true), minDelayMs);
      return () => {
        clearTimeout(fallback);
        clearTimeout(ready);
      };
    }
    return () => clearTimeout(fallback);
  }, [giveawaysLoading]);

  const handleCreate = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Защита от двойного клика
    if (isCreating) return;
    
    // Валидация (название и длительность опциональны)
    if (formData.entryMode === 'keyword' && !formData.keyword?.trim()) {
      toast.error(t('toasts.enterKeyword'));
      return;
    }
    if (formData.entryMode === 'channel_points' && !formData.channelPointsRewardId?.trim()) {
      toast.error(t('toasts.channelPointsId'));
      return;
    }
    // Проверка лимита активных розыгрышей
    if (activeGiveaways.length >= 2) {
      toast.error(t('toasts.maxTwoActive'));
      return;
    }
    
    setIsCreating(true);
    try {
      const createDto = buildCreateGiveawayDto(formData);
      const newGiveaway = await createGiveaway(createDto);
      await startGiveaway(newGiveaway.id);
      toast.success(t('toasts.giveawayCreated'));
      void fetchGiveaways();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('toasts.giveawayCreateError')));
    } finally {
      setIsCreating(false);
    }
  };

  const openExistingWinner = (giveawayId: string) => {
    const existing = winners
      .filter((w) => w.giveawayId === giveawayId && w.status === WinnerStatus.WON)
      .sort((a, b) => new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime())[0];
    if (!existing) return false;
    lastOpenedWinnerIdRef.current = existing.id;
    setGiveawayWinner(existing);
    setShowWinnerModal(true);
    return true;
  };

  const handleSelectWinner = async (giveawayId: string, opts?: { quiet?: boolean }) => {
    if (!giveawayId) return false;
    if (getWonCount(giveawayId) >= getWinnersCount(giveawayId)) {
      return openExistingWinner(giveawayId);
    }
    setSelectingGiveawayId(giveawayId);
    try {
      await selectWinnerGiveaway(giveawayId);
      if (!opts?.quiet) toast.success(t('toasts.winnerPicked'));
      const winner = await fetchWinnersByGiveaway(giveawayId);
      if (winner) {
        lastOpenedWinnerIdRef.current = winner.id;
        setGiveawayWinner(winner);
        setShowWinnerModal(true);
      }
      void fetchGiveaways();
      void fetchWinners();
      return true;
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('toasts.pickWinnerError')));
      return false;
    } finally {
      setSelectingGiveawayId((current) => (current === giveawayId ? null : current));
    }
  };

  const promptEarlySelect = (giveawayId: string) => {
    if (!giveawayId) return;
    if (getWonCount(giveawayId) >= getWinnersCount(giveawayId)) {
      openExistingWinner(giveawayId);
      return;
    }
    setConfirmGiveawayId(giveawayId);
    setShowSelectWinnerConfirm(true);
  };
  const requestSelectWinner = (giveawayId: string) => {
    if (!giveawayId) return;
    if (getWonCount(giveawayId) >= getWinnersCount(giveawayId)) {
      openExistingWinner(giveawayId);
      return;
    }
    const g = giveaways.find((x) => x.id === giveawayId);
    const hasTimerNotExpired =
      !!g?.endedAt && new Date(g.endedAt).getTime() > Date.now();
    setConfirmGiveawayId(giveawayId);
    if (hasTimerNotExpired) {
      setShowSelectWinnerConfirm(true);
    } else {
      handleSelectWinner(giveawayId);
      setConfirmGiveawayId(null);
    }
  };

  const handleConfirmSelectWinner = async () => {
    const id = confirmGiveawayId;
    setShowSelectWinnerConfirm(false);
    setConfirmGiveawayId(null);
    if (!id) return false;
    return handleSelectWinner(id);
  };

  const dismissSelectWinnerConfirm = () => {
    setShowSelectWinnerConfirm(false);
    setConfirmGiveawayId(null);
  };

  const closeWinnerModalAndNotify = () => {
    setShowWinnerModal(false);
    setGiveawayWinner(null);
    toast.success(t('toasts.giveawayEnded'));
  };

  const handleEnd = async () => {
    const idToEnd = giveawayWinner?.giveawayId;
    if (!idToEnd) {
      if (giveawayWinner) {
        closeWinnerModalAndNotify();
        void fetchGiveaways();
      }
      return;
    }
    await handleEndGiveaway(idToEnd);
  };

  /** Завершить розыгрыш по id (из модалки или из карточки в «Активные розыгрыши»). */
  const handleEndGiveaway = async (giveawayId: string) => {
    if (!giveawayId) return;
    endingGiveawayIdRef.current = giveawayId;
    setTimeout(() => {
      if (endingGiveawayIdRef.current === giveawayId) endingGiveawayIdRef.current = null;
    }, 3000);
    setEndingGiveawayId(giveawayId);
    try {
      await endGiveaway(giveawayId);
      if (giveawayWinner?.giveawayId === giveawayId) {
        closeWinnerModalAndNotify();
      }
      void fetchGiveaways();
      void fetchWinners();
    } catch (error: unknown) {
      const msg = getErrorMessage(error, '');
      const doneAnyway = /not active|its not active|уже завершён|already ending/i.test(msg);
      if (doneAnyway) {
        if (giveawayWinner?.giveawayId === giveawayId) {
          closeWinnerModalAndNotify();
        }
        void fetchGiveaways();
        void fetchWinners();
      } else {
        toast.error(msg || t('toasts.endError'));
      }
    } finally {
      setEndingGiveawayId((current) => (current === giveawayId ? null : current));
    }
  };

  const handleRestart = async () => {
    const idToRestart = giveawayWinner?.giveawayId;
    if (!idToRestart) return;
    const source = giveaways.find((g) => g.id === idToRestart);
    setIsRestarting(true);
    try {
      await endGiveaway(idToRestart);
      setShowWinnerModal(false);
      const createDto = source
        ? giveawayToCreateDto(source)
        : buildCreateGiveawayDto(formData);
      const newGiveaway = await createGiveaway(createDto);
      await startGiveaway(newGiveaway.id);
      toast.success(t('toasts.giveawayRestarted'));
      void fetchGiveaways();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('toasts.restartError')));
    } finally {
      setIsRestarting(false);
    }
  };

  const handleExtend = async (giveawayId: string, additionalMinutes: number) => {
    if (!giveawayId) return;
    setExtendingGiveawayId(giveawayId);
    try {
      await extendGiveaway({ id: giveawayId, additionalMinutes });
      toast.success(t('toasts.giveawayExtended', { minutes: additionalMinutes }));
      void fetchGiveaway(giveawayId);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('toasts.extendError')));
    } finally {
      setExtendingGiveawayId((current) => (current === giveawayId ? null : current));
    }
  };

  const hasWinnerForGiveaway = (giveawayId: string) =>
    !!giveawayWinner && giveawayWinner.giveawayId === giveawayId;

  /**
   * Сколько активных победителей (статус WON) уже выбрано для данного розыгрыша.
   * REROLLED занимает слот на бэке (см. SelectWinnerUseCase), но в UI показываем
   * только реально "стоящих" победителей — то есть только WON.
   */
  const getWonCount = (giveawayId: string): number => {
    return winners.filter(
      (w) => w.giveawayId === giveawayId && w.status === 'WON',
    ).length;
  };

  const getPriorWin = (current: Winner | null) => {
    if (!current) return null;
    return (
      winners
        .filter(
          (row) =>
            row.id !== current.id &&
            row.twitchUserId === current.twitchUserId &&
            (row.status === WinnerStatus.WON || row.status === WinnerStatus.REROLLED),
        )
        .sort((a, b) => new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime())[0] ?? null
    );
  };

  const getWonWinners = (giveawayId: string) =>
    winners
      .filter((w) => w.giveawayId === giveawayId && w.status === WinnerStatus.WON)
      .sort((a, b) => new Date(b.wonAt).getTime() - new Date(a.wonAt).getTime())
      .map((w) => ({ id: w.id, nick: w.twitchUsername }));

  /**
   * Запланированное количество победителей у розыгрыша.
   * Источник правды — поле winnersCount; на старых розыгрышах падаем на settings.winnerCount.
   */
  const getWinnersCount = (giveawayId: string | undefined): number => {
    if (!giveawayId) return 1;
    const g = giveaways.find((x) => x.id === giveawayId);
    if (!g) return 1;
    if (typeof g.winnersCount === 'number' && g.winnersCount > 0) return Math.min(3, g.winnersCount);
    const fromSettings = g.settings?.winnerCount;
    if (typeof fromSettings === 'number' && fromSettings > 0) return Math.min(3, fromSettings);
    return 1;
  };

  const canCreateAnother = activeGiveaways.length === 1;

  const requestDeleteGiveaway = (giveawayId: string) => {
    if (!giveawayId) return;
    if (getWonCount(giveawayId) > 0) {
      toast.error(t('toasts.cannotDeleteHasWinner'));
      return;
    }

    const pc = getParticipantCount(giveawayId);
    const extra = pc > 0 ? t('confirm.deleteGiveawayExtra', { count: pc }) : '';
    setDeletePrompt({ id: giveawayId, message: t('confirm.deleteGiveaway', { extra }) });
  };

  const dismissDeleteGiveaway = () => setDeletePrompt(null);

  const handleDeleteGiveaway = async (giveawayId: string) => {
    if (!giveawayId) return;
    setDeletePrompt(null);
    setDeletingGiveawayId(giveawayId);
    try {
      await deleteGiveaway(giveawayId);
      if (giveawayWinner?.giveawayId === giveawayId) {
        lastOpenedWinnerIdRef.current = null;
        setGiveawayWinner(null);
        setShowWinnerModal(false);
      }
      toast.success(t('toasts.giveawayDeleted'));
      void fetchWinners();
      void fetchGiveaways();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('toasts.deleteError')));
    } finally {
      setDeletingGiveawayId(null);
    }
  };

  /** pick: false — только снять победителя, нового стример выберет сам тем же способом */
  const handleReroll = async (
    id: string,
    reason: NonNullable<Winner['rerollReason']>,
    opts?: { pick?: boolean },
  ): Promise<boolean> => {
    try {
      await rerollWinner(id, reason, opts);
      toast.success(t('toasts.winnerRerolled'));
      void fetchWinners();
      const gid = giveawayWinner?.giveawayId;
      if (gid) void fetchWinnersByGiveaway(gid);
      return true;
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('toasts.rerollError')));
      return false;
    }
  };

  const handleBlock = async (id: string) => {
    try {
      await blockWinner(id);
      toast.success(t('toasts.userBlocked'));
      void fetchWinners();
      const gid = giveawayWinner?.giveawayId;
      if (gid) void fetchWinnersByGiveaway(gid);
      // Закрываем модалку — победитель снят, стример может выбрать нового на его место.
      setShowWinnerModal(false);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t('toasts.blockError')));
    }
  };

  // История как в панели расширения: актуальные WON. Розыгрыш из Extension после Roll ещё ACTIVE,
  // после Stop — CANCELLED; раньше здесь фильтровали только ENDED, из‑за этого список на сайте был пуст.
  const endedWinners = winners.filter(
    (w) =>
      w.status === WinnerStatus.WON &&
      w.giveaway?.status != null &&
      w.giveaway.status !== GiveawayStatus.PENDING,
  );
  const recentWinners = endedWinners.slice(0, 10);

  const openWinnerInfo = (winner: Winner) => {
    setInfoModalWinner(winner);
    setShowWinnerInfoModal(true);
  };
  const closeWinnerInfo = () => {
    setShowWinnerInfoModal(false);
    setInfoModalWinner(null);
  };

  const addNote = async () => {
    if (!newNoteText.trim() || !giveawayWinner?.id) return;
    try {
      await notesApi.create(giveawayWinner.id, newNoteText.trim());
      setNewNoteText('');
      const list = await notesApi.getByWinner(giveawayWinner.id);
      setWinnerNotes(list);
    } catch {
      toast.error(t('toasts.noteAddError'));
    }
  };

  return {
    authUser,
    giveaways,
    currentGiveaway,
    activeGiveaways,
    showWinnerModal,
    setShowWinnerModal,
    formData,
    setFormData,
    showWinnerInfoModal,
    infoModalWinner,
    openWinnerInfo,
    closeWinnerInfo,
    winnerStats,
    statsForWinnerId,
    winnerNotes,
    newNoteText,
    setNewNoteText,
    notesLoading,
    streamerChannelId,
    streamerFromGiveaway,
    streamerAvatarUrl,
    isRestarting,
    selectingGiveawayId,
    isExtending: extendingGiveawayId !== null,
    isEnding: endingGiveawayId !== null,
    extendingGiveawayId,
    endingGiveawayId,
    isCreating,
    pageReady,
    winnersLoading,
    giveawayWinner,
    entryMode,
    keyword,
    hasActiveGiveaway,
    recentWinners,
    endedWinners,
    getParticipantCount,
    getParticipantLobby,
    getTimerRemaining,
    hasWinnerForGiveaway,
    getWonCount,
    getWonWinners,
    getPriorWin,
    getWinnersCount,
    canCreateAnother,
    handleCreate,
    requestSelectWinner,
    promptEarlySelect,
    selectWinner: handleSelectWinner,
    showSelectWinnerConfirm,
    handleConfirmSelectWinner,
    dismissSelectWinnerConfirm,
    handleEnd,
    handleEndGiveaway,
    handleRestart,
    handleExtend,
    requestDeleteGiveaway,
    deletePrompt,
    dismissDeleteGiveaway,
    handleDeleteGiveaway,
    deletingGiveawayId,
    handleReroll,
    handleBlock,
    addNote,
  };
}
