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
import { SparkIcon, TrophyIcon } from './PublicGiveawayIcons';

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
    if (!activeWinner?.twitchUserId) {
      setWinnerStats(null);
      return;
    }
    const controller = new AbortController();
    setStatsLoading(true);
    publicApi
      .getTwitchUserStats(activeWinner.twitchUserId, undefined, controller.signal)
      .then((s) => setWinnerStats(s))
      .catch(() => setWinnerStats(null))
      .finally(() => setStatsLoading(false));

    return () => controller.abort();
  }, [activeWinner?.twitchUserId]);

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
      <div className="pubg-pop pointer-events-auto relative flex w-full max-w-sm flex-col items-center justify-center overflow-hidden rounded-3xl border border-line/80 bg-[#161822]/95 p-8 text-center shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        <div className="relative mb-5 grid h-20 w-20 place-items-center rounded-3xl border border-peach/30 bg-peach/10 text-peach shadow-[0_0_30px_rgba(37,101,255,0.25)]">
          <span className="absolute inset-0 rounded-3xl bg-peach/20 animate-ping opacity-35" />
          <SparkIcon className="h-9 w-9 animate-spin" />
        </div>
        <span className="font-num text-[11px] font-bold uppercase tracking-[0.2em] text-peach">
          {t('publicGiveaway.rolling')}
        </span>
        <h3 className="vl-display mt-2 text-xl font-bold text-mist">
          Выбираем победителя…
        </h3>
      </div>
    );
  }

  const avatarUrl = winnerStats?.avatar;
  const hasResponse = !!responseMsg || !!respAt;

  return (
    <div className="pubg-pop pointer-events-auto relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-line/90 bg-[#151722]/95 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95),0_0_60px_rgba(37,101,255,0.08)] backdrop-blur-2xl">
      {/* Кнопки управления в верхнем правом углу (без лишней шапки и линии) */}
      <div className="absolute top-4 right-4 z-20 flex items-center gap-2 sm:top-5 sm:right-5">
        {onToggleGrid && (
          <button
            type="button"
            onClick={onToggleGrid}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line/70 bg-veil/70 px-3 py-1.5 text-xs font-medium text-haze transition-colors hover:border-peach/50 hover:text-mist backdrop-blur-sm"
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
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line/70 bg-veil/70 text-haze transition-colors hover:border-line hover:bg-veil hover:text-mist backdrop-blur-sm"
          aria-label={t('winnerModal.close')}
          title={t('winnerModal.close')}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Если несколько победителей — удобные переключатели вкладок */}
      {!single && (
        <div className="flex gap-2 overflow-x-auto px-6 pt-5 pb-0">
          {winnerList.map((w, idx) => (
            <button
              key={w.twitchUserId || w.username || idx}
              type="button"
              onClick={() => setSelectedWinnerIndex(idx)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                selectedWinnerIndex === idx
                  ? 'bg-peach text-white shadow-md'
                  : 'border border-line/60 bg-veil/50 text-haze hover:border-line hover:text-mist'
              }`}
            >
              <span>#{idx + 1}</span>
              <span>{w.username}</span>
            </button>
          ))}
        </div>
      )}

      {/* Основной контент */}
      <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7 sm:py-7">
        {/* Карточка профиля победителя */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={activeWinner.username}
                  className="h-16 w-16 rounded-2xl object-cover ring-2 ring-peach/50 shadow-[0_8px_24px_rgba(37,101,255,0.25)] sm:h-20 sm:w-20"
                />
              ) : (
                <span
                  className="grid h-16 w-16 place-items-center rounded-2xl font-num text-2xl font-bold text-dusk shadow-[0_8px_24px_rgba(37,101,255,0.2)] ring-2 ring-peach/40 sm:h-20 sm:w-20"
                  style={avatarStyle(activeWinner.username)}
                >
                  {initialOf(activeWinner.username)}
                </span>
              )}
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-peach text-white shadow-md">
                <TrophyIcon className="h-3 w-3" />
              </span>
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-sans text-2xl font-extrabold tracking-tight text-mist sm:text-3xl">
                  {activeWinner.username}
                </h3>
                {winnerStats?.badges?.map((badge, idx) => (
                  <img
                    key={`${badge.setID}-${badge.version}-${idx}`}
                    src={badge.imageURL}
                    alt={badge.title}
                    title={badge.title}
                    className="h-4 w-4 shrink-0"
                  />
                ))}
              </div>
              {wonAt && (
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-shade">
                  <svg className="h-3.5 w-3.5 text-shade" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{format(wonAt, 'dd MMMM yyyy, HH:mm', { locale: dfLocale })}</span>
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0 self-start sm:self-center">
            <WinnerModalTimer
              wonAt={wonAtIso}
              responseMessage={responseMsg}
              respondedAt={respAtIso}
              active={revealed && !responseMsg && !respAtIso}
              tone="soft"
            />
          </div>
        </div>

        {/* Кнопки действий: Профиль, Подписки, Реролл */}
        <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <a
            href={`https://www.twitch.tv/${activeWinner.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#9146FF]/35 bg-[#9146FF]/15 px-4 font-ui text-xs font-semibold text-[#cbb0ff] transition-all hover:border-[#9146FF]/60 hover:bg-[#9146FF]/25 hover:text-white hover:shadow-[0_0_20px_rgba(145,70,255,0.2)]"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
            </svg>
            <span>{t('winnerModal.profile')}</span>
          </a>

          <button
            type="button"
            onClick={() => navigate(`/user/${activeWinner.username}#channels`)}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/15 px-4 font-ui text-xs font-semibold text-rose-300 transition-all hover:border-rose-500/50 hover:bg-rose-500/25 hover:text-white hover:shadow-[0_0_20px_rgba(244,63,94,0.18)]"
          >
            <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
            <span>{t('winnerModal.subscriptions')}</span>
          </button>

          <button
            type="button"
            onClick={onReroll}
            disabled={busy}
            title={t('winnerModal.rerollTitle')}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/15 px-4 font-ui text-xs font-semibold text-amber-300 transition-all hover:border-amber-500/60 hover:bg-amber-500/25 hover:text-white hover:shadow-[0_0_20px_rgba(245,158,11,0.18)] disabled:opacity-40"
          >
            <svg className={`h-4 w-4 shrink-0 ${busy ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            <span>{busy ? t('publicGiveaway.gridWaiting') : t('winnerModal.rerollThis')}</span>
          </button>
        </div>

        {/* Стильная плашка: Возраст аккаунта (в оригинальной палитре индиго/фиолетовый) */}
        {statsLoading && !winnerStats ? (
          <div className="mt-5 flex items-center justify-center rounded-2xl border border-mist/[0.08] bg-veil/40 p-4">
            <span className="text-xs text-shade">Загрузка информации об аккаунте…</span>
          </div>
        ) : winnerStats ? (
          <div className="mt-5 rounded-2xl border border-indigo-500/25 bg-gradient-to-r from-indigo-950/40 via-purple-950/20 to-[#141620] p-4 shadow-lg backdrop-blur-sm">
            <div className="flex items-center gap-3.5">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-indigo-400/30 bg-gradient-to-br from-indigo-500/25 to-purple-500/20 text-indigo-300 shadow-[0_0_16px_rgba(99,102,241,0.25)]">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-num text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-300">
                    Возраст аккаунта
                  </span>
                  {winnerStats.createdAt && (
                    <span className="shrink-0 font-num text-xs tabular-nums text-shade">
                      Регистрация: {format(new Date(winnerStats.createdAt), 'dd.MM.yyyy', { locale: dfLocale })}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {durationSegments.length > 0 ? (
                    durationSegments.map((seg, i) => (
                      <span
                        key={i}
                        className="inline-flex items-baseline gap-1 rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 font-num text-sm font-bold text-white shadow-sm"
                      >
                        <span className="text-mist">{seg.value}</span>
                        <span className="text-[11px] font-semibold uppercase text-indigo-300">{seg.label}</span>
                      </span>
                    ))
                  ) : (
                    <span className="inline-flex rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2.5 py-0.5 font-num text-sm font-bold text-white">
                      {winnerStats.accountAgeDays} {t('common.daysShort')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Плашка общения (ответ победителя в чате трансляции) в цветах модалок */}
        <section className="mt-5 rounded-2xl border border-mist/10 bg-veil/50 p-4 shadow-sm backdrop-blur-sm sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-lg border border-mist/10 bg-veil/80 text-haze">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                  />
                </svg>
              </div>
              <h4 className="font-num text-[11px] font-bold uppercase tracking-[0.16em] text-shade">
                {t('winnerModal.responseHeading')}
              </h4>
            </div>

            {hasResponse ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-num text-[11px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Получен ответ
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-mist/15 bg-veil/80 px-2.5 py-0.5 font-num text-[11px] font-medium text-shade">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-peach opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-peach" />
                </span>
                Ожидание в чате
              </span>
            )}
          </div>

          <div className="mt-3.5 rounded-xl border border-mist/[0.06] bg-[#12141d]/70 px-4 py-3 min-h-[52px] flex items-center">
            <div className="w-full">
              <WinnerModalResponse winner={winnerObj} />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
