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

  // Непрерывный опрос ответа победителя (точно так же, как в кабинете стримера)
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

  // Подгружаем статистику Twitch для победителя (аватарка, бейджи, возраст аккаунта)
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

  // Длительность возраста аккаунта (берём до 3 значимых сегментов, без секунд и минут)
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
      <div className="pubg-pop pointer-events-auto relative flex w-full max-w-sm flex-col items-center justify-center overflow-hidden rounded-2xl border border-mist/[0.1] bg-[#14131b]/95 p-8 text-center shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
        <div className="relative mb-5 grid h-20 w-20 place-items-center rounded-3xl border border-mist/[0.08] bg-veil/60 text-peach">
          <span className="absolute inset-0 rounded-3xl bg-peach/10 animate-ping opacity-25" />
          <SparkIcon className="h-8 w-8 animate-spin" />
        </div>
        <span className="font-num text-[11px] font-semibold uppercase tracking-[0.2em] text-peach">
          {t('publicGiveaway.rolling')}
        </span>
        <h3 className="vl-display mt-2 text-xl font-bold text-mist">
          Выбираем победителя…
        </h3>
      </div>
    );
  }

  const avatarUrl = winnerStats?.avatar;

  return (
    <div className="pubg-pop pointer-events-auto relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-mist/[0.12] bg-[#12141c]/95 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
      {/* Шапка в стиле кабинета стримера */}
      <header className="flex items-center gap-3 border-b border-mist/[0.08] px-5 py-3.5 sm:px-6">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-peach">
          {t('winnerModal.giveawayHeading')}
        </p>
        <span className="shrink-0 font-num text-xs tabular-nums text-haze">
          {winnerList.length > 1 ? `${selectedWinnerIndex + 1}/${winnerList.length}` : '1/1'}
        </span>
        {onToggleGrid && (
          <button
            type="button"
            onClick={onToggleGrid}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-haze transition-colors hover:bg-mist/[0.06] hover:text-mist"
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
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs text-haze transition-colors hover:bg-mist/[0.06] hover:text-mist"
          aria-label={t('winnerModal.closeAria')}
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
          {t('winnerModal.close')}
        </button>
      </header>

      {/* Несколько победителей: переключатель табов */}
      {!single && (
        <div className="flex gap-2 overflow-x-auto border-b border-mist/[0.08] bg-veil/40 px-5 py-2">
          {winnerList.map((w, idx) => (
            <button
              key={w.twitchUserId || w.username || idx}
              type="button"
              onClick={() => setSelectedWinnerIndex(idx)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                selectedWinnerIndex === idx
                  ? 'bg-peach text-white shadow-sm'
                  : 'bg-mist/5 text-shade hover:text-mist'
              }`}
            >
              {w.username}
            </button>
          ))}
        </div>
      )}

      {/* Основной контент модалки */}
      <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-5 sm:px-6">
        {/* Карточка профиля победителя */}
        <div className="flex items-start gap-3.5">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt=""
              className="h-12 w-12 shrink-0 rounded-full object-cover shadow-sm ring-1 ring-mist/10"
            />
          ) : (
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl font-num text-lg font-bold text-dusk shadow-sm"
              style={avatarStyle(activeWinner.username)}
            >
              {initialOf(activeWinner.username)}
            </span>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-1.5">
              <p className="truncate text-2xl font-semibold leading-none tracking-tight text-mist">
                {activeWinner.username}
              </p>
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
              <p className="mt-1 text-xs text-shade">
                {format(wonAt, 'dd MMM yyyy HH:mm', { locale: dfLocale })}
              </p>
            )}
          </div>

          <WinnerModalTimer
            wonAt={wonAtIso}
            responseMessage={responseMsg}
            respondedAt={respAtIso}
            active={revealed && !responseMsg && !respAtIso}
            tone="soft"
          />
        </div>

        {/* Кнопки действий: Профиль, Подписки, Переиграть */}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <a
            href={`https://www.twitch.tv/${activeWinner.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-peach/30 bg-peach/10 px-3.5 py-2 text-sm font-medium text-peach transition-colors hover:bg-peach/20"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
            </svg>
            {t('winnerModal.profile')}
          </a>

          <button
            type="button"
            onClick={() => navigate(`/user/${activeWinner.username}#channels`)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose/35 bg-rose/10 px-3.5 py-2 text-sm font-medium text-rose transition-colors hover:bg-rose/20"
          >
            <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
            {t('winnerModal.subscriptions')}
          </button>

          <button
            type="button"
            onClick={onReroll}
            disabled={busy}
            title={t('winnerModal.rerollTitle')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-400/20 disabled:opacity-50"
          >
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {busy ? t('publicGiveaway.gridWaiting') : t('winnerModal.rerollThis')}
          </button>
        </div>

        {/* Единственная стильная плашка — Возраст аккаунта */}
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

        {/* Секция ответа победителя в чате */}
        <section className="mt-5 border-t border-mist/10 pt-4">
          <h3 className="mb-2 text-xs font-semibold text-shade">
            {t('winnerModal.responseHeading')}
          </h3>
          <WinnerModalResponse winner={winnerObj} />
        </section>
      </div>
    </div>
  );
}
