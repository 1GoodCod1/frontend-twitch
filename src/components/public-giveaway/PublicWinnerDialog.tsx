import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { publicGiveawayApi, type PublicGiveawayDrawState, type PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { publicApi, type TwitchUserStats } from '../../api/public.api';
import { WinnerStatus, type Winner } from '../../api/winners.api';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import { getDurationSegments } from '../../utils/duration';
import WinnerModalTimer from '../WinnerModalTimer';
import WinnerModalResponse from '../streamer-dashboard/WinnerModalResponse';
import { ConfettiBit } from './ConfettiBit';
import { SparkIcon } from './PublicGiveawayIcons';

export interface PublicWinnerDialogProps {
  giveawayId?: string;
  winners: PublicGiveawayWinner[] | null;
  drawState: PublicGiveawayDrawState | null;
  busy?: boolean;
  onReroll: () => void;
  onClose: () => void;
  onToggleGrid?: () => void;
}

export function PublicWinnerDialog({
  giveawayId,
  winners,
  drawState,
  busy = false,
  onReroll,
  onClose,
  onToggleGrid,
}: PublicWinnerDialogProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dfLocale = dateFnsLocaleForUi(i18n.language);

  const revealed = !!winners?.length;
  const winnerList = winners ?? [];
  const single = winnerList.length <= 1;

  const [selectedWinnerIndex, setSelectedWinnerIndex] = useState(0);
  const activeWinner = winnerList[selectedWinnerIndex] ?? winnerList[0];

  const [winnerStats, setWinnerStats] = useState<TwitchUserStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);

  // Локальное состояние ответа из чата Twitch
  const [responseMsg, setResponseMsg] = useState<string | null>(drawState?.responseMessage ?? null);
  const [respAt, setRespAt] = useState<number | null>(drawState?.respondedAt ?? null);

  useEffect(() => {
    if (drawState?.responseMessage) {
      setResponseMsg(drawState.responseMessage);
      setRespAt(drawState.respondedAt ?? null);
    }
  }, [drawState?.responseMessage, drawState?.respondedAt]);

  // Непрерывный опрос ответа победителя
  useEffect(() => {
    if (!giveawayId) return;
    const interval = setInterval(() => {
      publicGiveawayApi
        .getDrawState(giveawayId)
        .then((st) => {
          if (st) {
            if (st.responseMessage) setResponseMsg(st.responseMessage);
            if (st.respondedAt) setRespAt(st.respondedAt);
          }
        })
        .catch(() => {});
    }, 1200);

    return () => clearInterval(interval);
  }, [giveawayId]);

  // Подгружаем статистику Twitch для победителя
  useEffect(() => {
    if (!activeWinner?.twitchUserId && !activeWinner?.username) {
      setWinnerStats(null);
      return;
    }
    const controller = new AbortController();
    setStatsLoading(true);

    const load = async () => {
      let stats: TwitchUserStats | null = null;
      if (activeWinner?.twitchUserId) {
        try {
          stats = await publicApi.getTwitchUserStats(activeWinner.twitchUserId, undefined, controller.signal);
        } catch {
          // ignore
        }
      }
      if (!stats?.avatar && activeWinner?.username) {
        try {
          const user = await publicApi.findTwitchUser(activeWinner.username);
          if (user?.profile_image_url) {
            stats = stats
              ? { ...stats, avatar: user.profile_image_url }
              : {
                  id: user.id,
                  username: user.login,
                  displayName: user.display_name,
                  avatar: user.profile_image_url,
                  accountAgeDays: 0,
                };
          }
        } catch {
          // ignore
        }
      }
      if (!controller.signal.aborted) {
        setWinnerStats(stats);
        setStatsLoading(false);
      }
    };

    load().catch(() => {
      if (!controller.signal.aborted) {
        setWinnerStats(null);
        setStatsLoading(false);
      }
    });

    return () => controller.abort();
  }, [activeWinner?.twitchUserId, activeWinner?.username]);

  const wonAt = drawState?.wonAt ? new Date(drawState.wonAt) : null;
  const wonAtIso = wonAt ? wonAt.toISOString() : new Date().toISOString();
  const respAtIso = respAt ? new Date(respAt).toISOString() : null;

  const winnerObj: Winner = useMemo(() => {
    const username = activeWinner?.username || '';
    const userId = activeWinner?.twitchUserId || username;
    return {
      id: userId,
      giveawayId: giveawayId || '',
      userId,
      streamerId: '',
      twitchUserId: activeWinner?.twitchUserId || '',
      twitchUsername: username,
      status: WinnerStatus.WON,
      wonAt: wonAtIso,
      responseMessage: responseMsg,
      respondedAt: respAtIso,
      createdAt: wonAtIso,
      updatedAt: wonAtIso,
      user: {
        id: userId,
        twitchUserId: activeWinner?.twitchUserId || '',
        twitchUsername: username,
        twitchAvatar: winnerStats?.avatar,
      },
    };
  }, [activeWinner, giveawayId, wonAtIso, responseMsg, respAtIso, winnerStats?.avatar]);

  // Длительность возраста аккаунта
  const durationSegments = useMemo(() => {
    if (!winnerStats?.createdAt) return [];
    const all = getDurationSegments(winnerStats.createdAt, {
      y: t('duration.y'),
      mo: t('duration.mo'),
      d: t('duration.d'),
      h: t('duration.h'),
      min: t('duration.min'),
    });
    const filtered = all.filter((s) => s.label !== t('duration.h') && s.label !== t('duration.min'));
    return (filtered.length > 0 ? filtered : all).slice(0, 3);
  }, [winnerStats?.createdAt, t]);

  if (!revealed) {
    return (
      <div className="pubg-pop pointer-events-auto relative flex w-full max-w-md flex-col items-center justify-center overflow-hidden rounded-2xl border border-line bg-plum p-10 text-center shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95)]">
        <div className="relative mb-6 grid h-20 w-20 place-items-center rounded-2xl border border-peach/40 bg-kick-soft text-peach">
          <SparkIcon className="h-9 w-9 animate-spin" />
        </div>
        <span className="font-num text-xs font-bold uppercase tracking-[0.22em] text-peach">
          {t('publicGiveaway.rolling')}
        </span>
        <h3 className="vl-display mt-2.5 text-2xl font-bold text-mist">
          Выбираем победителя…
        </h3>
      </div>
    );
  }

  const avatarUrl = winnerStats?.avatar;

  return (
    <div className="pubg-pop pointer-events-auto relative flex max-h-[92vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-2xl border border-line bg-plum shadow-[0_40px_110px_-20px_rgba(0,0,0,0.96)]">
      {/* Двухзонный билет-сцена: слева досье победителя (6 колонок), справа широкий живой монитор чата (6 колонок) */}
      <div className="vl-scroll grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-visible">
        {/* ================= ЛЕВАЯ СЦЕНА: БИЛЕТ ПОБЕДИТЕЛЯ ================= */}
        <div className="relative flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 lg:p-9">
          <div>
            {/* Мобильные кнопки закрытия/сетки (на десктопе они в правой колонке) */}
            <div className="mb-4 flex items-center justify-end gap-2 lg:hidden">
              {onToggleGrid && (
                <button
                  type="button"
                  onClick={onToggleGrid}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-veil px-3 text-xs font-semibold text-mist"
                >
                  <span>{t('publicGiveaway.drawStyleGrid')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-veil text-haze hover:text-mist"
                aria-label={t('winnerModal.close')}
              >
                ✕
              </button>
            </div>

            {!single && (
              <div className="mb-5 flex flex-wrap gap-2">
                {winnerList.map((w, idx) => (
                  <button
                    key={w.twitchUserId || w.username || idx}
                    type="button"
                    onClick={() => setSelectedWinnerIndex(idx)}
                    className={`flex items-center gap-2 rounded-lg px-3.5 py-2 font-num text-xs font-bold transition-all ${
                      selectedWinnerIndex === idx
                        ? 'bg-peach text-dusk shadow-md'
                        : 'border border-line bg-veil/60 text-haze hover:border-kick/40 hover:text-mist'
                    }`}
                  >
                    <span>#{idx + 1}</span>
                    <span>{w.username}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Крупный герой-блок: большой аватар с конфетти и огромный никнейм */}
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
              <div className="relative shrink-0 self-start">
                <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
                  {Array.from({ length: 14 }).map((_, i) => (
                    <ConfettiBit key={i} i={i} />
                  ))}
                </div>
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={activeWinner.username}
                    className="relative h-24 w-24 rounded-2xl bg-elevated object-cover ring-2 ring-peach/60 shadow-[0_14px_34px_-10px_rgba(37,101,255,0.45)] sm:h-28 sm:w-28"
                  />
                ) : (
                  <span
                    className="relative grid h-24 w-24 place-items-center rounded-2xl font-num text-4xl font-extrabold text-dusk ring-2 ring-peach/60 sm:h-28 sm:w-28"
                    style={avatarStyle(activeWinner.username)}
                  >
                    {initialOf(activeWinner.username)}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="vl-display break-all text-3xl font-extrabold tracking-[-0.03em] text-mist sm:text-4xl lg:text-[2.65rem]">
                    {activeWinner.username}
                  </h2>
                  {winnerStats?.badges?.map((badge, idx) => (
                    <img
                      key={`${badge.setID}-${badge.version}-${idx}`}
                      src={badge.imageURL}
                      alt={badge.title}
                      title={badge.title}
                      className="h-5 w-5 shrink-0"
                    />
                  ))}
                </div>
                {wonAt && (
                  <p className="mt-2 font-num text-xs font-medium tabular-nums text-shade">
                    {format(wonAt, 'dd MMMM yyyy, HH:mm', { locale: dfLocale })}
                  </p>
                )}
              </div>
            </div>

            {/* Крупная типографическая витрина возраста аккаунта и даты регистрации */}
            <div className="mt-7 border-y border-line/80 py-5">
              {statsLoading && !winnerStats ? (
                <div className="flex items-center gap-3 py-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-mist/15 border-t-peach" />
                  <span className="font-num text-sm text-shade">Загружаем данные Twitch-аккаунта…</span>
                </div>
              ) : winnerStats ? (
                <div className="flex flex-wrap items-center justify-between gap-6">
                  <div>
                    <div className="font-num text-[11px] font-bold uppercase tracking-[0.18em] text-shade">
                      Возраст аккаунта
                    </div>
                    <div className="vl-display mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 font-num">
                      {durationSegments.length > 0 ? (
                        durationSegments.map((seg, i) => (
                          <span key={i} className="inline-flex items-baseline gap-1">
                            <span className="text-3xl font-extrabold tabular-nums text-mist sm:text-4xl">
                              {seg.value}
                            </span>
                            <span className="text-sm font-bold uppercase tracking-wider text-peach">
                              {seg.label}
                            </span>
                          </span>
                        ))
                      ) : (
                        <span className="inline-flex items-baseline gap-1.5">
                          <span className="text-3xl font-extrabold tabular-nums text-mist sm:text-4xl">
                            {winnerStats.accountAgeDays}
                          </span>
                          <span className="text-sm font-bold uppercase tracking-wider text-peach">
                            {t('common.daysShort')}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {winnerStats.createdAt && (
                    <div className="sm:border-l sm:border-line/80 sm:pl-6">
                      <div className="font-num text-[11px] font-bold uppercase tracking-[0.18em] text-shade">
                        Дата регистрации
                      </div>
                      <div className="vl-display mt-1.5 font-num text-2xl font-bold tabular-nums text-haze sm:text-3xl">
                        {format(new Date(winnerStats.createdAt), 'dd.MM.yyyy', { locale: dfLocale })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="py-1 font-num text-sm text-shade">
                  Данные об аккаунте недоступны
                </div>
              )}
            </div>
          </div>

          {/* Крупные кнопки действий внизу левой сцены */}
          <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <a
              href={`https://www.twitch.tv/${activeWinner.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="vl-hover inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-line bg-veil px-4 font-ui text-sm font-semibold text-mist transition-colors hover:border-kick/60 hover:bg-kick-soft"
            >
              <svg className="h-4 w-4 shrink-0 text-[#9146FF]" viewBox="0 0 24 24" fill="currentColor">
                <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
              </svg>
              <span>{t('winnerModal.profile')}</span>
            </a>

            <button
              type="button"
              onClick={() => navigate(`/user/${activeWinner.username}#channels`)}
              className="vl-hover inline-flex h-12 items-center justify-center gap-2.5 rounded-xl border border-line bg-veil px-4 font-ui text-sm font-semibold text-mist transition-colors hover:border-kick/60 hover:bg-kick-soft"
            >
              <svg className="h-4 w-4 shrink-0 text-rose" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
              <span>{t('winnerModal.subscriptions')}</span>
            </button>

            <button
              type="button"
              onClick={onReroll}
              disabled={busy}
              title={t('winnerModal.rerollTitle')}
              className="vl-hover inline-flex h-12 items-center justify-center gap-2.5 rounded-xl bg-peach px-5 font-ui text-sm font-bold text-white shadow-[0_10px_28px_-8px_rgba(37,101,255,0.65)] transition-colors hover:bg-kick-hover disabled:pointer-events-none disabled:opacity-40"
            >
              <svg className={`h-4 w-4 shrink-0 ${busy ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>{busy ? t('publicGiveaway.gridWaiting') : t('winnerModal.rerollThis')}</span>
            </button>
          </div>
        </div>

        {/* ================= ПРАВАЯ СЦЕНА: ОТРЫВНОЙ МОНИТОР ЧАТА И ТАЙМЕРА ================= */}
        <div className="relative flex flex-col border-t border-dashed border-line bg-dusk/75 p-6 sm:p-8 lg:col-span-6 lg:border-t-0 lg:border-l lg:p-9">
          {/* Фирменные вырубки «билета» сверху и снизу на линии отрыва */}
          <span
            aria-hidden
            className="pointer-events-none absolute -top-3.5 -left-3.5 hidden h-7 w-7 rounded-full border border-line bg-[#0b0c10] lg:block"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-3.5 -left-3.5 hidden h-7 w-7 rounded-full border border-line bg-[#0b0c10] lg:block"
          />

          {/* Шапка монитора: заголовок + таймер слева, управление окном справа */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 pb-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-num text-xs font-bold uppercase tracking-[0.18em] text-mist">
                {t('winnerModal.responseHeading')}
              </span>
              <WinnerModalTimer
                wonAt={wonAtIso}
                responseMessage={responseMsg}
                respondedAt={respAtIso}
                active={revealed && !responseMsg && !respAtIso}
                tone="soft"
              />
            </div>

            <div className="hidden items-center gap-2 lg:flex">
              {onToggleGrid && (
                <button
                  type="button"
                  onClick={onToggleGrid}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-veil/80 px-3 font-ui text-xs font-semibold text-haze transition-colors hover:border-kick/50 hover:text-mist"
                  title="Свернуть окно и посмотреть сетку"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
                  </svg>
                  <span>{t('publicGiveaway.drawStyleGrid')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-veil/80 text-haze transition-colors hover:border-line hover:bg-veil hover:text-mist"
                aria-label={t('winnerModal.close')}
                title={t('winnerModal.close')}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Широкое поле живого чата */}
          <div className="vl-scroll mt-4 flex min-h-[220px] flex-1 flex-col justify-start overflow-y-auto rounded-xl border border-line/60 bg-canvas/75 px-5 py-4 sm:min-h-[260px]">
            <WinnerModalResponse winner={winnerObj} size="lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
