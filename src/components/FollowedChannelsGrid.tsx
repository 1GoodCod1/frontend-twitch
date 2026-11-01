import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { getTwitchAvatarUrl } from '../utils/avatar';
import {
  type EnrichedFollowedChannel,
  type FollowDurationInfo,
  type GapPattern,
  classifyFollowGap,
  getDetailedFollowDuration,
} from '../utils/followPatterns';
import type { FollowedChannel } from '../api/public.api';
import { publicApi } from '../api/public.api';

const AVATAR_GRADIENTS = [
  'from-elevated via-plum to-dusk',
  'from-plum via-veil to-elevated',
  'from-dusk via-plum to-canvas',
  'from-veil via-elevated to-plum',
];

function getChannelGradient(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_GRADIENTS[Math.abs(hash) % AVATAR_GRADIENTS.length];
}

/** Live-статус стримера */
interface LiveStatus {
  live: boolean;
  title?: string;
  viewerCount?: number;
  gameName?: string;
}

type Props = {
  isLoading: boolean;
  error?: string | null;
  edges: (FollowedChannel | EnrichedFollowedChannel)[];
  /** grid — плитки с крупным аватаром; timeline — хронология с паузами; rows — широкая строка */
  layout?: 'cards' | 'grid' | 'rows' | 'timeline';
  showExactDuration?: boolean;
  tone?: 'legacy' | 'soft';
};

const GRID_CLASS =
  'grid w-full gap-4 grid-cols-[repeat(auto-fill,minmax(9.25rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] lg:grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] xl:grid-cols-[repeat(auto-fill,minmax(13.75rem,1fr))]';

function gapLabelKey(pattern: GapPattern): string {
  switch (pattern) {
    case 'instant':
      return 'followerGrid.gapInstant';
    case 'rapid':
      return 'followerGrid.gapRapid';
    case 'normal':
      return 'followerGrid.gapNormal';
    case 'long':
      return 'followerGrid.gapLong';
    case 'huge':
      return 'followerGrid.gapHuge';
  }
}

function FollowGapConnector({
  pattern,
  gapFormatted,
  previousName,
}: {
  pattern: GapPattern;
  gapFormatted: string;
  previousName?: string;
}) {
  const { t } = useTranslation();

  const spacing =
    pattern === 'instant'
      ? 'py-1'
      : pattern === 'rapid'
        ? 'py-2'
        : pattern === 'normal'
          ? 'py-4'
          : pattern === 'long'
            ? 'py-7'
            : 'py-10';

  const lineClass =
    pattern === 'instant' || pattern === 'rapid'
      ? 'from-peach/70 via-peach to-peach/70'
      : pattern === 'huge' || pattern === 'long'
        ? 'from-transparent via-line to-transparent'
        : 'from-line/30 via-haze/50 to-line/30';

  const pillClass =
    pattern === 'instant'
      ? 'border-peach/50 bg-peach/15 text-peach'
      : pattern === 'rapid'
        ? 'border-peach/35 bg-kick-soft text-peach'
        : pattern === 'huge' || pattern === 'long'
          ? 'border-line bg-raised text-mist'
          : 'border-line/80 bg-elevated/80 text-haze';

  return (
    <div className={`relative flex flex-col items-center ${spacing}`} aria-hidden={false}>
      <div className={`h-px w-full max-w-md bg-gradient-to-r ${lineClass}`} />
      <div
        className={`relative z-[1] -my-2 max-w-[min(100%,22rem)] rounded-full border px-3 py-1.5 text-center font-num text-[10px] uppercase tracking-[0.12em] shadow-[0_0_20px_-8px_rgba(0,0,0,0.8)] ${pillClass}`}
      >
        <span className="font-semibold">{t(gapLabelKey(pattern))}</span>
        <span className="mx-1.5 opacity-40">·</span>
        <span className="tabular-nums">{gapFormatted}</span>
        {previousName && (pattern === 'long' || pattern === 'huge') && (
          <span className="mt-0.5 block truncate text-[9px] normal-case tracking-normal opacity-70">
            {t('followerGrid.gapAfter', { name: previousName })}
          </span>
        )}
      </div>
      {(pattern === 'long' || pattern === 'huge') && (
        <div className="mt-1 flex h-6 items-center gap-1 opacity-50">
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1 w-1 rounded-full bg-shade" />
          ))}
        </div>
      )}
    </div>
  );
}

/** Бейдж «LIVE» с пульсирующей точкой */
function LiveBadge({ viewerCount }: { viewerCount?: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2 py-0.5 font-num text-[10px] font-extrabold uppercase tracking-wider text-white shadow-[0_0_12px_rgba(244,63,94,0.6)]">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
      </span>
      <span>LIVE</span>
      {viewerCount != null && viewerCount > 0 && (
        <>
          <span className="opacity-40">·</span>
          <span className="text-white/90">
            {viewerCount >= 1000 ? `${(viewerCount / 1000).toFixed(1)}k` : viewerCount}
          </span>
        </>
      )}
    </span>
  );
}

function ChannelFollowTile({
  ch,
  enriched,
  showExactDuration,
  isRu,
  dfLocale,
  imageErrors,
  onImageError,
  liveStatus,
}: {
  ch: FollowedChannel;
  enriched?: EnrichedFollowedChannel;
  showExactDuration: boolean;
  isRu: boolean;
  dfLocale: ReturnType<typeof dateFnsLocaleForUi>;
  imageErrors: Record<string, boolean>;
  onImageError: (id: string) => void;
  liveStatus?: LiveStatus;
}) {
  const { t } = useTranslation();
  const duration: FollowDurationInfo =
    enriched?.duration || getDetailedFollowDuration(ch.followedAt, isRu);

  const avatar = getTwitchAvatarUrl(ch.avatarUrl, 300);
  const hasImage = avatar && !imageErrors[ch.channelId];
  const gradient = getChannelGradient(ch.channelLogin);
  const initials = (ch.channelName.slice(0, 2) || ch.channelLogin.slice(0, 2) || '??').toUpperCase();
  const followDate = new Date(ch.followedAt);
  const dateLabel = isRu
    ? format(followDate, 'dd.MM.yyyy', { locale: dfLocale })
    : format(followDate, 'MMM d, yyyy', { locale: dfLocale });
  const pillMain = showExactDuration
    ? dateLabel
    : duration.compactFormatted;
  const pillSub = showExactDuration ? duration.compactFormatted : dateLabel;

  const isLive = liveStatus?.live === true;

  const cardBorder = isLive
    ? 'border-rose-500/70 bg-gradient-to-b from-rose-950/25 via-plum/95 to-elevated shadow-[0_0_24px_-4px_rgba(244,63,94,0.35)] ring-1 ring-rose-500/30 hover:border-rose-400 hover:shadow-[0_0_32px_-4px_rgba(244,63,94,0.5)]'
    : 'border-line/80 bg-gradient-to-b from-plum/95 to-elevated/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] hover:border-peach/40 hover:shadow-[0_0_28px_-12px_var(--color-kick-glow)]';

  const avatarRing = isLive
    ? 'ring-2 ring-rose-500 shadow-[0_0_14px_rgba(244,63,94,0.4)]'
    : '';

  return (
    <article className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-all duration-300 ${cardBorder}`}>
      <a
        href={`https://twitch.tv/${ch.channelLogin}`}
        target="_blank"
        rel="noopener noreferrer"
        className="relative block aspect-square w-full overflow-hidden bg-canvas/40"
        title={t('followerGrid.openChannel')}
      >
        {hasImage ? (
          <img
            src={avatar}
            alt=""
            onError={() => onImageError(ch.channelId)}
            className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${avatarRing}`}
          />
        ) : (
          <div
            className={`grid h-full w-full place-items-center bg-gradient-to-br ${gradient} font-num text-2xl font-bold text-mist ${avatarRing}`}
          >
            {initials}
          </div>
        )}

        {/* Live badge (без меток типа ветеран/свежий) */}
        {isLive && (
          <span className="absolute top-2 left-2 z-10">
            <LiveBadge viewerCount={liveStatus?.viewerCount} />
          </span>
        )}
      </a>

      <div className="flex min-h-0 flex-1 flex-col items-center gap-2 px-3 pb-3 pt-2.5 text-center">
        <a
          href={`https://twitch.tv/${ch.channelLogin}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`w-full truncate text-[15px] font-semibold leading-tight transition-colors sm:text-base ${
            isLive ? 'text-rose-400 hover:text-rose-300 font-bold' : 'text-mist hover:text-peach'
          }`}
        >
          {ch.channelName}
        </a>

        {isLive && liveStatus?.gameName && (
          <p className="w-full truncate rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-medium text-rose-300 border border-rose-500/20">
            🎮 {liveStatus.gameName}
          </p>
        )}

        <div className="w-full rounded-xl border border-line/70 bg-raised/90 px-2.5 py-2 font-num text-sm leading-snug text-haze">
          <p className="tabular-nums text-mist">{pillMain}</p>
          <p className="mt-0.5 text-[11px] text-shade">{pillSub}</p>
        </div>

        {enriched?.isInstantFollow && enriched.gapFormatted && (
          <span className="font-num text-[10px] font-medium text-peach">+{enriched.gapFormatted}</span>
        )}

        {isLive && (
          <a
            href={`https://twitch.tv/${ch.channelLogin}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-0.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600/20 border border-rose-500/40 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-600 hover:text-white transition-all shadow-sm"
          >
            <svg className="h-3 w-3 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            <span>{isRu ? 'Смотреть стрим' : 'Watch Live'}</span>
          </a>
        )}
      </div>
    </article>
  );
}

function ChannelFollowCard({
  ch,
  enriched,
  showExactDuration,
  isRu,
  dfLocale,
  imageErrors,
  onImageError,
  liveStatus,
}: {
  ch: FollowedChannel;
  enriched?: EnrichedFollowedChannel;
  showExactDuration: boolean;
  isRu: boolean;
  dfLocale: ReturnType<typeof dateFnsLocaleForUi>;
  imageErrors: Record<string, boolean>;
  onImageError: (id: string) => void;
  liveStatus?: LiveStatus;
}) {
  const { t } = useTranslation();
  const duration: FollowDurationInfo =
    enriched?.duration || getDetailedFollowDuration(ch.followedAt, isRu);

  const avatar = getTwitchAvatarUrl(ch.avatarUrl, 300);
  const hasImage = avatar && !imageErrors[ch.channelId];
  const gradient = getChannelGradient(ch.channelLogin);
  const initials = (ch.channelName.slice(0, 2) || ch.channelLogin.slice(0, 2) || '??').toUpperCase();
  const followDate = new Date(ch.followedAt);
  const tenure = showExactDuration ? duration.exactFormatted : duration.compactFormatted;

  const isLive = liveStatus?.live === true;

  const cardBorder = isLive
    ? 'border-rose-500/70 bg-gradient-to-r from-rose-950/25 via-elevated/90 to-plum/80 shadow-[0_0_28px_-6px_rgba(244,63,94,0.35)] ring-1 ring-rose-500/30 hover:border-rose-400'
    : 'border-line/70 bg-gradient-to-r from-plum/95 via-elevated/90 to-plum/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] hover:border-kick/35 hover:shadow-[0_0_32px_-14px_var(--color-kick-glow)]';

  const avatarRing = isLive
    ? 'ring-2 ring-rose-500 shadow-[0_0_14px_rgba(244,63,94,0.4)]'
    : 'ring-2 ring-line/80';

  return (
    <article className={`group relative overflow-hidden rounded-2xl border transition-all duration-300 ${cardBorder}`}>
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
        <a
          href={`https://twitch.tv/${ch.channelLogin}`}
          target="_blank"
          rel="noopener noreferrer"
          className="relative mx-auto shrink-0 sm:mx-0"
          title={t('followerGrid.openChannel')}
        >
          {hasImage ? (
            <img
              src={avatar}
              alt=""
              onError={() => onImageError(ch.channelId)}
              className={`h-20 w-20 rounded-2xl object-cover transition-all duration-200 group-hover:scale-[1.02] sm:h-24 sm:w-24 ${avatarRing} ${isLive ? 'group-hover:ring-rose-400' : 'group-hover:ring-peach/45'}`}
            />
          ) : (
            <div
              className={`grid h-20 w-20 place-items-center rounded-2xl bg-gradient-to-br ${gradient} font-num text-lg font-bold text-mist sm:h-24 sm:w-24 ${avatarRing}`}
            >
              {initials}
            </div>
          )}
          {isLive && (
            <span className="absolute -top-1 -left-1">
              <LiveBadge viewerCount={liveStatus?.viewerCount} />
            </span>
          )}
        </a>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <a
            href={`https://twitch.tv/${ch.channelLogin}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`block truncate text-lg font-semibold transition-colors sm:text-xl ${isLive ? 'text-rose-400 hover:text-rose-300 font-bold' : 'text-mist hover:text-peach'}`}
          >
            {ch.channelName}
          </a>
          <p className="truncate font-num text-sm text-shade">@{ch.channelLogin}</p>
          {isLive && liveStatus?.gameName && (
            <p className="mt-1 truncate text-xs font-medium text-rose-300/90">🎮 {liveStatus.gameName}</p>
          )}
          {isLive && liveStatus?.title && (
            <p className="mt-0.5 line-clamp-1 text-xs text-shade">{liveStatus.title}</p>
          )}
        </div>

        <div className="grid w-full shrink-0 grid-cols-3 gap-2 border-t border-line/50 pt-4 sm:w-auto sm:min-w-[min(100%,28rem)] sm:border-t-0 sm:border-l sm:border-line/50 sm:pl-5 sm:pt-0">
          <div className="text-center sm:text-left">
            <p className="font-num text-[9px] uppercase tracking-[0.14em] text-shade">{t('followerGrid.since')}</p>
            <p className="mt-1 font-num text-[11px] leading-snug text-haze sm:text-xs">
              {format(followDate, 'dd MMM yyyy', { locale: dfLocale })}
            </p>
            <p className="font-num text-[10px] text-shade">{format(followDate, 'HH:mm', { locale: dfLocale })}</p>
          </div>

          <div className="text-center">
            <p className="font-num text-[9px] uppercase tracking-[0.14em] text-shade">
              {t('followerGrid.followsSince')}
            </p>
            <p className="mt-1 font-num text-xl font-semibold tabular-nums text-peach sm:text-2xl">{tenure}</p>
            <p className="font-num text-[10px] text-shade">
              {duration.totalDays} {isRu ? 'дн.' : 'd'}
            </p>
          </div>

          <div className="flex flex-col items-center justify-center gap-1.5 sm:items-end">
            {isLive ? (
              <a
                href={`https://twitch.tv/${ch.channelLogin}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 rounded-xl bg-rose-600/20 border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-400 hover:bg-rose-600 hover:text-white transition-all shadow-sm"
              >
                <svg className="h-3 w-3 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                <span>{isRu ? 'В эфире' : 'Live'}</span>
              </a>
            ) : enriched?.isInstantFollow && enriched.gapFormatted ? (
              <span className="font-num text-[10px] font-medium text-peach">+{enriched.gapFormatted}</span>
            ) : (
              <span className="font-num text-[10px] text-shade opacity-60">offline</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * Хук для батч-запроса live-статуса каналов.
 * Сначала пробует быстрый единый батч /public/streams/live,
 * если он недоступен — делает фолбэк поштучно.
 */
function useLiveStatuses(channelIds: string[]) {
  const [statuses, setStatuses] = useState<Record<string, LiveStatus>>({});

  useEffect(() => {
    if (!channelIds.length) {
      setStatuses({});
      return;
    }

    let cancelled = false;

    const fetchLive = async () => {
      // 1. Быстрый единый батч-запрос на бэкенд
      try {
        const batchMap = await publicApi.getStreamsLiveBatch(channelIds);
        if (cancelled) return;
        if (batchMap && typeof batchMap === 'object' && Object.keys(batchMap).length > 0) {
          setStatuses(batchMap);
          return;
        }
      } catch {
        // фолбэк при ошибке батча
      }

      // 2. Фолбэк на поштучные вызовы с ограничением пачек по 4 канала
      const map: Record<string, LiveStatus> = {};
      const chunkSize = 4;
      const targetIds = channelIds.slice(0, 40);

      for (let i = 0; i < targetIds.length; i += chunkSize) {
        if (cancelled) return;
        const chunk = targetIds.slice(i, i + chunkSize);
        const results = await Promise.allSettled(
          chunk.map((id) =>
            publicApi.getStreamLive(id).then((res) => ({ id, status: res }))
          )
        );
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value.status) {
            map[r.value.id] = r.value.status;
          }
        }
        // Обновляем порциями по мере получения
        if (!cancelled && Object.keys(map).length > 0) {
          setStatuses((prev) => ({ ...prev, ...map }));
        }
      }
    };

    void fetchLive();

    return () => {
      cancelled = true;
    };
  }, [channelIds.join(',')]);

  return statuses;
}

export function FollowedChannelsGrid({
  isLoading,
  error,
  edges,
  layout = 'grid',
  showExactDuration = true,
}: Props) {
  const { t, i18n } = useTranslation();
  const isRu = i18n.language.startsWith('ru');
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  // Собираем channelId для проверки live-статуса
  const channelIds = useMemo(() => edges.map((e) => e.channelId).filter(Boolean), [edges]);
  const liveStatuses = useLiveStatuses(channelIds);

  const timelineSorted = useMemo(() => {
    if (layout !== 'timeline') return edges;
    return [...edges].sort(
      (a, b) => new Date(b.followedAt).getTime() - new Date(a.followedAt).getTime()
    );
  }, [edges, layout]);

  const handleImageError = (channelId: string) => {
    setImageErrors((prev) => ({ ...prev, [channelId]: true }));
  };

  const isGrid = layout === 'grid' || layout === 'cards';

  if (isLoading) {
    if (isGrid) {
      return (
        <div className={GRID_CLASS}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="overflow-hidden rounded-xl border border-line/50 bg-plum/40">
              <div className="aspect-square animate-pulse bg-canvas/30" />
              <div className="space-y-2 p-3">
                <div className="mx-auto h-3 w-3/4 animate-pulse rounded bg-line/40" />
                <div className="h-10 animate-pulse rounded-lg bg-line/30" />
              </div>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-[7.5rem] animate-pulse rounded-2xl border border-line/50 bg-plum/40 sm:h-[6.5rem]"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose/30 bg-rose/10 p-6 text-center text-sm font-medium text-rose">
        {error}
      </div>
    );
  }

  if (!edges || edges.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line/70 bg-elevated/40 py-16 text-center">
        <p className="text-sm text-shade">{t('followerGrid.empty')}</p>
      </div>
    );
  }

  const renderTile = (ch: FollowedChannel | EnrichedFollowedChannel) => {
    const enriched = 'duration' in ch ? (ch as EnrichedFollowedChannel) : undefined;
    return (
      <ChannelFollowTile
        key={ch.channelId}
        ch={ch}
        enriched={enriched}
        showExactDuration={showExactDuration}
        isRu={isRu}
        dfLocale={dfLocale}
        imageErrors={imageErrors}
        onImageError={handleImageError}
        liveStatus={liveStatuses[ch.channelId]}
      />
    );
  };

  if (isGrid) {
    return <div className={GRID_CLASS}>{edges.map(renderTile)}</div>;
  }

  if (layout === 'timeline') {
    return (
      <div className="flex w-full flex-col gap-1">
        {timelineSorted.map((ch, index) => {
          const enriched = 'duration' in ch ? (ch as EnrichedFollowedChannel) : undefined;
          const older = timelineSorted[index + 1];
          const gapSeconds = enriched?.gapSeconds;
          const gapFormatted = enriched?.gapFormatted;
          const pattern = classifyFollowGap(gapSeconds);

          return (
            <div key={ch.channelId}>
              {renderTile(ch)}
              {older && pattern && gapFormatted && (
                <FollowGapConnector
                  pattern={pattern}
                  gapFormatted={gapFormatted}
                  previousName={older.channelName}
                />
              )}
            </div>
          );
        })}
      </div>
    );
  }

  /* rows — широкие карточки в один столбец */
  return (
    <div className="flex flex-col gap-3">
      {edges.map((ch) => {
        const enriched = 'duration' in ch ? (ch as EnrichedFollowedChannel) : undefined;
        return (
          <ChannelFollowCard
            key={ch.channelId}
            ch={ch}
            enriched={enriched}
            showExactDuration={showExactDuration}
            isRu={isRu}
            dfLocale={dfLocale}
            imageErrors={imageErrors}
            onImageError={handleImageError}
            liveStatus={liveStatuses[ch.channelId]}
          />
        );
      })}
    </div>
  );
}
