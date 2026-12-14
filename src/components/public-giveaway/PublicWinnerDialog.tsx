import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { publicGiveawayApi, type PublicGiveawayDrawState, type PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { publicApi, type TwitchUserStats } from '../../api/public.api';
import { WinnerStatus, type Winner } from '../../api/winners.api';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import { getDurationSegments } from '../../utils/duration';
import WinnerModalTimer from '../WinnerModalTimer';
import WinnerModalResponse from '../streamer-dashboard/WinnerModalResponse';
import { ConfettiBit } from './ConfettiBit';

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
  // Свежее состояние из опроса. Ответ привязан к конкретному броску (wonAt):
  // после реролла или нового розыгрыша старый ответ не переносится к новому победителю.
  const currentWonAt = drawState?.wonAt ?? null;
  const [polled, setPolled] = useState<PublicGiveawayDrawState | null>(null);
  useEffect(() => {
    setPolled(null);
  }, [currentWonAt]);

  useEffect(() => {
    if (!giveawayId || currentWonAt == null) return;
    let alive = true;
    const tick = () =>
      publicGiveawayApi
        .getDrawState(giveawayId)
        .then((st) => {
          // Ответ на другой бросок (устаревший запрос) — пропускаем
          if (alive && st && st.wonAt === currentWonAt) setPolled(st);
        })
        .catch(() => {});
    const interval = setInterval(tick, 1200);
    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [giveawayId, currentWonAt]);

  const live = polled && polled.wonAt === currentWonAt ? polled : drawState;
  // Ответ выбранного победителя: отдельно по каждому, общий — только если победитель один
  const winnerKey = activeWinner?.twitchUserId || activeWinner?.username?.toLowerCase() || '';
  const own = winnerKey ? live?.responses?.[winnerKey] : undefined;
  const responseMsg = own?.message ?? (live?.responses ? null : single ? (live?.responseMessage ?? null) : null);
  const respAt = own?.respondedAt ?? (live?.responses ? null : single ? (live?.respondedAt ?? null) : null);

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
      <div className="pubg-pop pointer-events-auto flex w-full max-w-[18rem] flex-col items-center rounded-3xl bg-[var(--hud-bg-solid)] px-8 pt-9 pb-8 text-center shadow-[0_32px_90px_-20px_rgba(0,0,0,0.92)]">
        {/* Кольцо точек: по нему бежит огонёк, как шарик по барабану */}
        <div className="relative h-24 w-24" aria-hidden>
          {Array.from({ length: 14 }, (_, i) => {
            const ang = (i / 14) * Math.PI * 2 - Math.PI / 2;
            return (
              <span
                key={i}
                className="stv-chase-dot absolute h-2.5 w-2.5 rounded-full bg-kick"
                style={{
                  left: `calc(50% + ${(Math.cos(ang) * 42).toFixed(2)}% - 5px)`,
                  top: `calc(50% + ${(Math.sin(ang) * 42).toFixed(2)}% - 5px)`,
                  animationDelay: `${(i * 1.12) / 14 - 1.12}s`,
                }}
              />
            );
          })}
          <span className="absolute inset-[30%] rounded-full bg-kick/15 blur-md" />
        </div>
        <h3 className="mt-7 text-lg font-bold tracking-tight text-mist">Выбираем победителя</h3>
        <div className="mt-4 h-1 w-24 overflow-hidden rounded-full bg-[var(--hud-bg-3)]" aria-hidden>
          <div className="stv-wait-bar h-full rounded-full bg-kick" />
        </div>
      </div>
    );
  }

  const avatarUrl = winnerStats?.avatar;
  const activeRollIndex = drawState?.fairness?.rolls?.[selectedWinnerIndex]?.rollIndex;
  const fairnessHref = giveawayId
    ? `/fairness/${encodeURIComponent(giveawayId)}${activeRollIndex ? `?roll=${activeRollIndex}` : ''}`
    : null;

  const iconBtn =
    'grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--hud-bg-3)] text-haze transition-colors hover:bg-white/[0.12] hover:text-mist';
  const ageText =
    durationSegments.length > 0
      ? durationSegments.map((seg) => `${seg.value} ${seg.label}`).join(' ')
      : winnerStats
        ? `${winnerStats.accountAgeDays} ${t('common.daysShort')}`
        : '';

  return (
    <div className="pubg-pop pointer-events-auto relative flex max-h-[92vh] w-full max-w-[34rem] flex-col overflow-hidden rounded-3xl bg-[var(--hud-bg-solid)] font-sans shadow-[0_40px_110px_-20px_rgba(0,0,0,0.94)]">
      {/* Верх: победители (если их несколько), сетка, закрыть */}
      <div className="flex items-center gap-2 px-4 pt-4">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {!single &&
            winnerList.map((w, idx) => (
              <button
                key={w.twitchUserId || w.username || idx}
                type="button"
                onClick={() => setSelectedWinnerIndex(idx)}
                className={`flex max-w-[11rem] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedWinnerIndex === idx
                    ? 'bg-[var(--hud-bg-3)] text-mist'
                    : 'text-haze hover:text-mist'
                }`}
              >
                <span className="font-num text-shade">{idx + 1}</span>
                <span className="truncate">{w.username}</span>
              </button>
            ))}
        </div>
        {onToggleGrid && (
          <button
            type="button"
            onClick={onToggleGrid}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-haze transition-colors hover:bg-[var(--hud-bg-3)] hover:text-mist"
            title={t('publicGiveaway.drawStyleGrid')}
            aria-label={t('publicGiveaway.drawStyleGrid')}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
            </svg>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-haze transition-colors hover:bg-[var(--hud-bg-3)] hover:text-mist"
          aria-label={t('winnerModal.close')}
          title={t('winnerModal.close')}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6">
        {/* Победитель */}
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
              {Array.from({ length: 14 }).map((_, i) => (
                <ConfettiBit key={i} i={i} />
              ))}
            </div>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={activeWinner.username}
                className="relative h-24 w-24 rounded-full bg-[var(--hud-bg-3)] object-cover ring-4 ring-[var(--hud-bg-3)]"
              />
            ) : (
              <span
                className="relative grid h-24 w-24 place-items-center rounded-full font-num text-4xl font-bold text-dusk ring-4 ring-[var(--hud-bg-3)]"
                style={avatarStyle(activeWinner.username)}
              >
                {initialOf(activeWinner.username)}
              </span>
            )}
          </div>

          <div className="mt-4 flex max-w-full flex-wrap items-center justify-center gap-2">
            <h2 className="break-all text-3xl font-extrabold tracking-tight text-mist">{activeWinner.username}</h2>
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
            <p className="mt-1 font-num text-xs tabular-nums text-shade">
              {format(wonAt, 'dd MMMM yyyy, HH:mm', { locale: dfLocale })}
            </p>
          )}

          {/* Аккаунт Twitch: возраст и дата регистрации */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {statsLoading && !winnerStats ? (
              <span className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--hud-bg-3)] px-3.5">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-mist/15 border-t-kick" />
                <span className="h-2 w-20 rounded-full bg-white/[0.06]" />
              </span>
            ) : winnerStats ? (
              <>
                <span className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--hud-bg-3)] px-3.5">
                  <span className="text-xs text-haze">Аккаунт</span>
                  <span className="font-num text-sm font-bold tabular-nums text-mist">{ageText}</span>
                </span>
                {winnerStats.createdAt && (
                  <span className="inline-flex h-9 items-center gap-2 rounded-xl bg-[var(--hud-bg-3)] px-3.5">
                    <span className="text-xs text-haze">с</span>
                    <span className="font-num text-sm font-bold tabular-nums text-mist">
                      {format(new Date(winnerStats.createdAt), 'dd.MM.yyyy', { locale: dfLocale })}
                    </span>
                  </span>
                )}
              </>
            ) : null}
          </div>
        </div>

        {/* Ответ в чате — главное место окна */}
        <div className="mt-5 rounded-2xl bg-[var(--hud-bg-3)]">
          <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-1">
            <span className="text-sm font-semibold text-mist">{t('winnerModal.responseHeading')}</span>
            <WinnerModalTimer
              wonAt={wonAtIso}
              responseMessage={responseMsg}
              respondedAt={respAtIso}
              active={revealed && !responseMsg && !respAtIso}
              tone="soft"
            />
          </div>
          <div className="vl-scroll max-h-[40vh] min-h-[9rem] overflow-y-auto px-4 pt-2 pb-4">
            <WinnerModalResponse winner={winnerObj} size="lg" />
          </div>
        </div>
      </div>

      {/* Действия */}
      <div className="flex items-center gap-2 border-t border-[var(--hud-line)] px-4 py-3.5 sm:px-5">
        <a
          href={`https://www.twitch.tv/${activeWinner.username}`}
          target="_blank"
          rel="noopener noreferrer"
          className={iconBtn}
          title={t('winnerModal.profile')}
          aria-label={t('winnerModal.profile')}
        >
          <svg className="h-[18px] w-[18px] text-[#9146FF]" viewBox="0 0 24 24" fill="currentColor">
            <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
          </svg>
        </a>
        <button
          type="button"
          onClick={() => navigate(`/user/${activeWinner.username}#channels`)}
          className={iconBtn}
          title={t('winnerModal.subscriptions')}
          aria-label={t('winnerModal.subscriptions')}
        >
          <svg className="h-[18px] w-[18px] text-rose" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </button>
        {fairnessHref && (
          <Link
            to={fairnessHref}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[var(--hud-bg-3)] px-3.5 text-sm font-semibold text-mist transition-colors hover:bg-white/[0.12]"
          >
            <svg className="h-4 w-4 text-mint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span className="hidden sm:inline">{t('publicGiveaway.fairness')}</span>
          </Link>
        )}
        <button
          type="button"
          onClick={onReroll}
          disabled={busy}
          title={t('winnerModal.rerollTitle')}
          className="ml-auto inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-kick px-5 text-sm font-semibold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-40"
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
  );
}
