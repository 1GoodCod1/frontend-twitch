import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format, formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { publicApi, type TwitchUserStats } from '../api/public.api';
import {
  fairnessApi,
  type ViewerParticipationItem,
  type ViewerParticipationOutcome,
} from '../api/fairness.api';
import { getErrorMessage } from '../utils/errors';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { giveawayTitle } from '../utils/giveawayTitle';

const GROUP_PAGE_SIZE = 20;

function outcomeBadge(outcome: ViewerParticipationOutcome, rerollReason: string | null) {
  switch (outcome) {
    case 'WON':
      return { label: 'Выиграл', cls: 'bg-mint-soft text-mint' };
    case 'REROLLED':
      return {
        label: rerollReason === 'NO_RESPONSE' ? 'Реролл · нет ответа' : 'Реролл',
        cls: 'bg-kick-soft text-peach',
      };
    case 'BLOCKED':
      return { label: 'Заблокирован', cls: 'bg-danger-soft text-rose' };
    case 'REJECTED_RULES':
      return { label: 'Отсев по правилам', cls: 'bg-danger-soft text-rose' };
    case 'PENDING_DRAW':
      return { label: 'Идёт розыгрыш', cls: 'bg-lilac/15 text-lilac' };
    case 'CANCELLED':
      return { label: 'Отменён', cls: 'bg-[var(--hud-bg-3)] text-shade' };
    default:
      return { label: 'Не выбран', cls: 'bg-[var(--hud-bg-3)] text-haze' };
  }
}

function entryModeLabel(mode: string, keywords: string[]): string {
  if (mode === 'channel_points') return 'Баллы канала';
  if (mode === 'any_message') return 'Любое сообщение';
  if (keywords.length > 0) return `«${keywords.join(', ')}»`;
  return 'Ключевое слово';
}

function rollOutcomeMeta(outcome: string): { text: string; pillCls: string } {
  if (outcome === 'WON') return { text: 'Победил', pillCls: 'bg-mint-soft text-mint' };
  if (outcome === 'REROLLED') return { text: 'Реролл', pillCls: 'bg-kick-soft text-peach' };
  if (outcome === 'BLOCKED') return { text: 'Блок', pillCls: 'bg-danger-soft text-rose' };
  return { text: 'Отсев', pillCls: 'bg-[var(--hud-bg-solid)] text-haze' };
}

function SummaryCell({
  label,
  value,
  valueClassName = 'text-mist',
}: {
  label: string;
  value: number;
  valueClassName?: string;
}) {
  return (
    <div className="rounded-xl bg-[var(--hud-bg-solid)] px-4 py-3.5 sm:px-5">
      <p className="text-xs text-haze">{label}</p>
      <p className={`font-num mt-1 text-2xl font-bold tabular-nums ${valueClassName}`}>
        {value.toLocaleString('ru-RU')}
      </p>
    </div>
  );
}

interface StreamerGroup {
  login: string;
  displayName: string;
  avatar: string | null;
  items: ViewerParticipationItem[];
  wonCount: number;
  rerollCount: number;
  latestAt: number;
}

export default function UserWinHistoryPage() {
  const { username } = useParams<{ username: string }>();
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);

  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [participations, setParticipations] = useState<ViewerParticipationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'won' | 'rerolled'>('all');
  const [selectedChannel, setSelectedChannel] = useState<string>('');
  const [channelMenuOpen, setChannelMenuOpen] = useState(false);
  const channelMenuRef = useRef<HTMLDivElement | null>(null);
  const [search, setSearch] = useState('');
  const [visibleByChannel, setVisibleByChannel] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!channelMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (channelMenuRef.current && !channelMenuRef.current.contains(e.target as Node)) {
        setChannelMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChannelMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [channelMenuOpen]);

  useEffect(() => {
    if (!username) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const user = await publicApi.findTwitchUser(username);
        if (!user?.id) throw new Error(t('userProfile.loadError'));
        const [stats, rawPart] = await Promise.all([
          publicApi.getTwitchUserStats(user.id),
          fairnessApi.getPublicUserParticipations(user.id).catch(() => null),
        ]);
        setUserStats(stats);
        const list = Array.isArray(rawPart)
          ? (rawPart as unknown as ViewerParticipationItem[])
          : (rawPart?.items ?? []);
        setParticipations(list);
      } catch (error) {
        toast.error(getErrorMessage(error, t('userProfile.notFoundToast')));
        setUserStats(null);
        setParticipations([]);
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [username, t]);

  const counts = useMemo(() => {
    const won = participations.filter((p) => p.myEntry.outcome === 'WON').length;
    const rerolled = participations.filter((p) => p.myEntry.outcome === 'REROLLED').length;
    const channels = new Set(participations.map((p) => p.channel.login.toLowerCase())).size;
    return { total: participations.length, won, rerolled, channels };
  }, [participations]);

  const channelOptions = useMemo(() => {
    const map = new Map<string, { login: string; displayName: string; count: number }>();
    for (const p of participations) {
      const key = p.channel.login.toLowerCase();
      const prev = map.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        map.set(key, {
          login: key,
          displayName: p.channel.displayName || p.channel.login,
          count: 1,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  }, [participations]);

  const groups = useMemo<StreamerGroup[]>(() => {
    const q = search.trim().toLowerCase();
    const filtered = participations.filter((item) => {
      if (selectedChannel && item.channel.login.toLowerCase() !== selectedChannel) return false;
      if (filter === 'won' && item.myEntry.outcome !== 'WON') return false;
      if (filter === 'rerolled' && item.myEntry.outcome !== 'REROLLED') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.channel.login.toLowerCase().includes(q) ||
        item.channel.displayName.toLowerCase().includes(q) ||
        item.winners.some((w) => w.username.toLowerCase().includes(q)) ||
        (item.fairness?.rolls ?? []).some((r) => r.winnerUsername.toLowerCase().includes(q))
      );
    });

    const byChannel = new Map<string, StreamerGroup>();
    for (const item of filtered) {
      const login = item.channel.login.toLowerCase();
      const ts = new Date(item.startedAt).getTime();
      let g = byChannel.get(login);
      if (!g) {
        g = {
          login,
          displayName: item.channel.displayName || item.channel.login,
          avatar: item.channel.avatar ?? null,
          items: [],
          wonCount: 0,
          rerollCount: 0,
          latestAt: ts,
        };
        byChannel.set(login, g);
      }
      g.items.push(item);
      if (item.myEntry.outcome === 'WON') g.wonCount += 1;
      if (item.myEntry.outcome === 'REROLLED') g.rerollCount += 1;
      if (ts > g.latestAt) g.latestAt = ts;
    }

    return [...byChannel.values()].sort((a, b) => b.latestAt - a.latestAt);
  }, [participations, selectedChannel, filter, search]);

  if (loading) {
    return (
      <PublicPage>
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-kick" />
        </div>
      </PublicPage>
    );
  }

  if (!userStats) {
    return (
      <PublicPage>
        <div className="flex flex-1 flex-col items-center justify-center gap-5 p-4 text-center">
          <h1 className="text-2xl font-bold text-mist">{t('userProfile.notFoundTitle')}</h1>
          <Link to="/" className="rounded-xl bg-[var(--hud-bg-solid)] px-5 py-2.5 text-sm text-mist">
            {t('userProfile.backHome')}
          </Link>
        </div>
      </PublicPage>
    );
  }

  const selectedChannelOption = channelOptions.find((c) => c.login === selectedChannel);

  return (
    <PublicPage>
      <PublicNav width="xl" logoSize="sm">
        <Link
          to={`/user/${userStats.username}`}
          className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm"
        >
          ← Профиль @{userStats.username}
        </Link>
        <PublicNavAuth />
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-7 sm:py-10">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 font-sans">
            <div>
              <Link
                to={`/user/${userStats.username}`}
                className="mb-2 inline-flex items-center gap-1.5 rounded-lg bg-[var(--hud-bg-solid)] px-3 py-1.5 text-xs font-medium text-haze transition-colors hover:text-mist"
              >
                ← Назад к профилю
              </Link>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-mist sm:text-3xl">
                  Участия в розыгрышах
                </h1>
                <span className="rounded-lg bg-lilac/15 px-2.5 py-1 text-xs font-medium text-lilac">
                  @{userStats.username}
                </span>
              </div>
            </div>

            {counts.total > 0 && (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <SummaryCell label="Участий" value={counts.total} />
                  <SummaryCell label="Стримеров" value={counts.channels} valueClassName="text-lilac" />
                  <SummaryCell label="Побед" value={counts.won} valueClassName="text-mint" />
                  <SummaryCell label="Рероллов" value={counts.rerolled} valueClassName="text-peach" />
                </div>

                {/* Панель фильтров: поиск, выбор стримера, исход */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Поиск по каналу, названию, победителю…"
                    className="h-10 min-w-[200px] flex-1 rounded-xl bg-[var(--hud-bg-solid)] px-3.5 text-sm text-mist outline-none placeholder:text-shade"
                  />

                  <div ref={channelMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setChannelMenuOpen((v) => !v)}
                      aria-haspopup="listbox"
                      aria-expanded={channelMenuOpen}
                      className="flex h-10 items-center gap-2 rounded-xl bg-[var(--hud-bg-solid)] px-3.5 text-sm font-medium text-mist transition-colors hover:bg-[var(--hud-bg-3)]"
                    >
                      <span>
                        {selectedChannelOption ? `@${selectedChannelOption.displayName}` : 'Все стримеры'}
                      </span>
                      <svg
                        className={`h-4 w-4 text-haze transition-transform ${channelMenuOpen ? 'rotate-180' : ''}`}
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        aria-hidden
                      >
                        <path
                          fillRule="evenodd"
                          d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                    {channelMenuOpen && (
                      <div
                        role="listbox"
                        className="absolute right-0 z-30 mt-1.5 max-h-64 min-w-[210px] overflow-y-auto rounded-xl bg-[var(--hud-bg-solid)] p-1.5 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)]"
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={selectedChannel === ''}
                          onClick={() => {
                            setSelectedChannel('');
                            setChannelMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                            selectedChannel === ''
                              ? 'bg-[var(--hud-bg-3)] font-semibold text-peach'
                              : 'text-mist hover:bg-[var(--hud-bg-3)]'
                          }`}
                        >
                          <span>Все стримеры</span>
                          <span className="font-num text-xs text-shade">{counts.total}</span>
                        </button>
                        {channelOptions.map((c) => {
                          const active = selectedChannel === c.login;
                          return (
                            <button
                              key={c.login}
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => {
                                setSelectedChannel(c.login);
                                setChannelMenuOpen(false);
                              }}
                              className={`mt-0.5 flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                                active
                                  ? 'bg-[var(--hud-bg-3)] font-semibold text-peach'
                                  : 'text-mist hover:bg-[var(--hud-bg-3)]'
                              }`}
                            >
                              <span className="truncate">@{c.displayName}</span>
                              <span className="font-num shrink-0 text-xs text-shade">{c.count}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="flex h-10 items-center gap-1 rounded-xl bg-[var(--hud-bg-solid)] p-1">
                    {(
                      [
                        ['all', 'Все'],
                        ['won', 'Победы'],
                        ['rerolled', 'Рероллы'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFilter(key)}
                        className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors ${
                          filter === key
                            ? 'bg-[var(--hud-bg-3)] text-mist'
                            : 'text-haze hover:text-mist'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {groups.length > 0 ? (
              <div className="flex flex-col gap-3">
                {groups.map((group, groupIndex) => {
                  const limit = visibleByChannel[group.login] ?? GROUP_PAGE_SIZE;
                  const visibleItems = group.items.slice(0, limit);
                  const remaining = group.items.length - visibleItems.length;
                  const defaultOpen = groups.length <= 2 || Boolean(selectedChannel) || groupIndex === 0;

                  return (
                    <details
                      key={group.login}
                      open={defaultOpen}
                      className="group/ch rounded-xl bg-[var(--hud-bg-solid)]"
                    >
                      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="text-haze transition-transform group-open/ch:rotate-90">›</span>
                          {group.avatar ? (
                            <img
                              src={getTwitchAvatarUrl(group.avatar, 70) || group.avatar}
                              alt=""
                              className="h-8 w-8 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-lilac/15 text-xs font-bold uppercase text-lilac">
                              {group.displayName.slice(0, 1)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-mist sm:text-base">
                              @{group.displayName}
                            </div>
                            <div className="font-num text-[11px] text-shade">
                              последнее · {format(new Date(group.latestAt), 'd MMM yyyy', { locale: dfLocale })}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-num rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-xs font-medium text-mist">
                            {group.items.length} уч.
                          </span>
                          {group.wonCount > 0 && (
                            <span className="font-num rounded-lg bg-mint-soft px-2.5 py-1 text-xs font-medium text-mint">
                              {group.wonCount} побед
                            </span>
                          )}
                          {group.rerollCount > 0 && (
                            <span className="font-num rounded-lg bg-kick-soft px-2.5 py-1 text-xs font-medium text-peach">
                              {group.rerollCount} реролл
                            </span>
                          )}
                        </div>
                      </summary>

                      <div className="flex flex-col gap-2 px-3 pb-3 sm:px-4 sm:pb-4">
                        {visibleItems.map((item) => {
                          const badge = outcomeBadge(item.myEntry.outcome, item.myEntry.rerollReason);
                          const rolls = item.fairness?.rolls ?? [];
                          const when = new Date(item.startedAt);
                          const ticketLabel =
                            item.myEntry.ticketFrom != null
                              ? item.myEntry.ticketTo != null && item.myEntry.ticketTo !== item.myEntry.ticketFrom
                                ? `#${item.myEntry.ticketFrom}–${item.myEntry.ticketTo}`
                                : `#${item.myEntry.ticketFrom}`
                              : null;
                          const finalWinnerRoll = [...rolls].reverse().find((r) => r.outcome === 'WON') ?? null;
                          const rerollsCount = rolls.filter((r) => r.outcome === 'REROLLED').length;

                          return (
                            <article
                              key={item.giveawayId}
                              className="flex flex-col gap-2.5 rounded-xl bg-[var(--hud-bg-3)] p-3.5 sm:p-4"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2.5">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className={`rounded-lg px-2 py-0.5 text-xs font-medium ${badge.cls}`}>
                                      {badge.label}
                                    </span>
                                    <span className="rounded-lg bg-[var(--hud-bg-solid)] px-2 py-0.5 text-xs text-haze">
                                      {entryModeLabel(item.entryMode, item.keywords)}
                                    </span>
                                    {rerollsCount > 0 && (
                                      <span className="rounded-lg bg-kick-soft px-2 py-0.5 text-xs font-medium text-peach">
                                        {rerollsCount}{' '}
                                        {rerollsCount === 1 ? 'реролл' : rerollsCount < 5 ? 'реролла' : 'рероллов'}
                                      </span>
                                    )}
                                  </div>

                                  <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                                    <h3 className="truncate text-sm font-semibold text-mist sm:text-[15px]">
                                      {giveawayTitle(item.title) || item.channel.displayName || item.channel.login}
                                    </h3>
                                    <span className="font-num text-[11px] text-shade">
                                      {format(when, 'd MMM yyyy, HH:mm', { locale: dfLocale })} ·{' '}
                                      {formatDistanceToNow(when, { addSuffix: true, locale: dfLocale })}
                                    </span>
                                  </div>
                                </div>

                                <Link
                                  to={`/fairness/${encodeURIComponent(item.giveawayId)}`}
                                  className="shrink-0 rounded-lg bg-[var(--hud-bg-solid)] px-3 py-1.5 text-xs font-semibold text-peach transition-opacity hover:opacity-85"
                                >
                                  Сертификат →
                                </Link>
                              </div>

                              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                                <div className="rounded-lg bg-[var(--hud-bg-solid)] px-3 py-2">
                                  <div className="text-[11px] text-shade">Билет в пуле</div>
                                  <div className="font-num mt-0.5 text-xs font-semibold text-mist sm:text-sm">
                                    {ticketLabel ? (
                                      <>
                                        {ticketLabel}{' '}
                                        <span className="font-normal text-haze">/ {item.myEntry.totalTickets}</span>
                                      </>
                                    ) : (
                                      <span className="text-haze">{item.myEntry.totalParticipants} уч.</span>
                                    )}
                                  </div>
                                </div>

                                <div className="rounded-lg bg-[var(--hud-bg-solid)] px-3 py-2">
                                  <div className="text-[11px] text-shade">Шанс</div>
                                  <div className="font-num mt-0.5 text-xs font-semibold text-mist sm:text-sm">
                                    {item.myEntry.winChancePercent != null && item.myEntry.winChancePercent > 0
                                      ? `${item.myEntry.winChancePercent.toFixed(2)}%`
                                      : '—'}
                                  </div>
                                </div>

                                <div className="col-span-2 rounded-lg bg-[var(--hud-bg-solid)] px-3 py-2 sm:col-span-1">
                                  <div className="text-[11px] text-shade">Победитель</div>
                                  <div className="mt-0.5 truncate text-xs font-semibold text-mint sm:text-sm">
                                    {finalWinnerRoll ? (
                                      <Link
                                        to={`/user/${encodeURIComponent(finalWinnerRoll.winnerUsername)}`}
                                        className="hover:underline"
                                      >
                                        @{finalWinnerRoll.winnerUsername}
                                      </Link>
                                    ) : (
                                      <span className="font-normal text-haze">—</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {rolls.length > 0 && (
                                <details className="group/rolls rounded-lg bg-[var(--hud-bg-solid)]">
                                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-medium text-haze transition-colors hover:text-mist">
                                    <span className="flex items-center gap-2">
                                      <span className="transition-transform group-open/rolls:rotate-90">›</span>
                                      <span>Ход розыгрыша</span>
                                      <span className="font-num text-shade">({rolls.length})</span>
                                    </span>
                                    {finalWinnerRoll && (
                                      <span className="font-num text-mint">
                                        билет #{finalWinnerRoll.winningTicket}
                                      </span>
                                    )}
                                  </summary>
                                  <div className="flex flex-col gap-1 px-2 pb-2">
                                    {rolls.map((roll) => {
                                      const meta = rollOutcomeMeta(roll.outcome);
                                      const isThisUser =
                                        roll.winnerUsername.toLowerCase() === userStats.username.toLowerCase();
                                      return (
                                        <div
                                          key={roll.rollIndex}
                                          className={`grid grid-cols-[2.2rem_4.8rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2.5 py-1.5 text-xs ${
                                            isThisUser ? 'bg-kick-soft' : 'bg-[var(--hud-bg-3)]'
                                          }`}
                                        >
                                          <span className="font-num text-shade">#{roll.rollIndex}</span>
                                          <span
                                            className={`inline-flex justify-center rounded-md px-2 py-0.5 text-[11px] font-medium ${meta.pillCls}`}
                                          >
                                            {meta.text}
                                          </span>
                                          <Link
                                            to={`/user/${encodeURIComponent(roll.winnerUsername)}`}
                                            className={`truncate hover:underline ${
                                              isThisUser ? 'font-semibold text-peach' : 'font-medium text-mist'
                                            }`}
                                          >
                                            @{roll.winnerUsername}
                                          </Link>
                                          <span className="font-num text-[11px] text-haze">
                                            #{roll.winningTicket}{' '}
                                            <span className="text-shade">/ {roll.totalTickets}</span>
                                          </span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </details>
                              )}
                            </article>
                          );
                        })}

                        {remaining > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setVisibleByChannel((prev) => ({
                                ...prev,
                                [group.login]: (prev[group.login] ?? GROUP_PAGE_SIZE) + GROUP_PAGE_SIZE,
                              }))
                            }
                            className="mt-1 rounded-xl bg-[var(--hud-bg-3)] py-2.5 text-xs font-medium text-mist transition-opacity hover:opacity-85"
                          >
                            Показать ещё {Math.min(GROUP_PAGE_SIZE, remaining)} (осталось {remaining})
                          </button>
                        )}
                      </div>
                    </details>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl bg-[var(--hud-bg-solid)] py-12 text-center text-sm text-haze">
                {counts.total === 0 ? 'Пока нет записей об участиях.' : 'По этому фильтру записей нет.'}
              </div>
            )}
          </div>
        </Container>
      </main>

      <PublicFooter width="xl">
        <span className="text-xs text-shade">© 2026 1MP Studio</span>
        <Link to="/privacy" className="text-xs text-shade transition-colors hover:text-mist">
          {t('userProfile.footerPrivacy')}
        </Link>
      </PublicFooter>
    </PublicPage>
  );
}
