import { useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { ViewerFollowsResponse } from '../api/viewerAuth.api';
import { getTwitchAvatarUrl } from '../utils/avatar';

const glassCard =
  'rounded-2xl border border-white/[0.08] bg-zinc-900/50 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)] ring-1 ring-white/[0.04] backdrop-blur-xl';

export function FollowedChannelAvatar({
  login,
  displayName,
  resolvedUrl,
}: {
  login: string;
  displayName: string;
  resolvedUrl: string | undefined;
}) {
  const [broken, setBroken] = useState(false);
  if (!resolvedUrl || broken) {
    const initials =
      (login.trim().slice(0, 2) || displayName.trim().slice(0, 2) || '?').replace(/^@/, '') || '?';
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-950">
        <span className="text-lg font-semibold uppercase tracking-tight text-zinc-400">
          {initials.toUpperCase()}
        </span>
      </div>
    );
  }
  return (
    <img
      src={resolvedUrl}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      className="h-full w-full object-cover"
      onError={() => setBroken(true)}
    />
  );
}

type Props = {
  isLoading: boolean;
  followsState: ViewerFollowsResponse | null;
};

export function FollowedChannelsGrid({ isLoading, followsState }: Props) {
  if (isLoading) {
    return (
      <div className={`${glassCard} flex h-36 items-center justify-center`}>
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple" />
      </div>
    );
  }

  if (followsState?.needsFollowScopeConsent) {
    return (
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.08] p-4 text-sm leading-relaxed text-amber-100/95">
        <p className="font-medium">{followsState.hint}</p>
        <p className="mt-2 text-xs text-amber-200/80">
          Убедитесь, что в консоли разработчика Twitch у приложения в OAuth-redirect для зрителя включён
          scope <strong>user:read:follows</strong>, затем выйдите и войдите снова.
        </p>
      </div>
    );
  }

  if (followsState?.hint) {
    return (
      <div className="rounded-xl border border-rose-500/20 bg-rose-500/[0.07] p-4 text-sm text-rose-100/90">
        {followsState.hint}
      </div>
    );
  }

  if (followsState && followsState.follows.length > 0) {
    return (
      <ul className="grid list-none grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {followsState.follows.map((ch) => {
          const avatarUrl = getTwitchAvatarUrl(ch.profileImageUrl, 300);
          return (
            <li
              key={ch.broadcasterId}
              className={`${glassCard} flex flex-col overflow-hidden shadow-[0_16px_40px_-24px_rgba(0,0,0,0.45)]`}
            >
              <div className="relative aspect-square w-full shrink-0 overflow-hidden border-b border-white/[0.07] bg-zinc-950/40">
                <FollowedChannelAvatar
                  login={ch.broadcasterLogin}
                  displayName={ch.broadcasterName}
                  resolvedUrl={avatarUrl}
                />
                {ch.live ? (
                  <span className="absolute right-2 top-2 rounded-md bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow shadow-black/50">
                    Live
                  </span>
                ) : null}
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
                <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-white">{ch.broadcasterName}</p>
                <a
                  href={`https://twitch.tv/${ch.broadcasterLogin}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-[11px] text-twitch-purple hover:underline"
                >
                  twitch.tv/{ch.broadcasterLogin}
                </a>

                {ch.live ? (
                  <div className="space-y-1">
                    {ch.live.title ? (
                      <p className="line-clamp-2 text-[11px] leading-snug text-zinc-300">{ch.live.title}</p>
                    ) : null}
                    <p className="text-[11px] font-medium text-emerald-300">
                      В эфире ·{' '}
                      <span className="tabular-nums">{ch.live.viewerCount.toLocaleString('ru-RU')}</span> зрителей
                    </p>
                    {ch.live.gameName ? (
                      <p className="truncate text-[10px] text-zinc-500">{ch.live.gameName}</p>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500">Сейчас не в эфире</p>
                )}

                {typeof ch.followerTotal === 'number' && (
                  <p className="border-t border-white/[0.06] pt-2 text-[11px] text-zinc-400">
                    Отслеживают:{' '}
                    <span className="font-medium tabular-nums text-zinc-200">
                      {ch.followerTotal.toLocaleString('ru-RU')}
                    </span>
                  </p>
                )}

                <p className="mt-auto text-[10px] tabular-nums text-zinc-600">
                  С {format(new Date(ch.followedAt), 'dd MMM yyyy', { locale: ru })}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  if (followsState) {
    return (
      <div className={`${glassCard} py-10 text-center text-sm text-zinc-400`}>
        Пока нет отслеживаемых каналов (или Twitch вернул пустой список).
      </div>
    );
  }

  return (
    <div className={`${glassCard} py-10 text-center text-sm text-zinc-400`}>
      Не удалось загрузить список каналов.
    </div>
  );
}
