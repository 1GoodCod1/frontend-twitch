import { useState } from 'react';
import { format, formatDistanceToNow } from 'date-fns';
import { ru } from 'date-fns/locale';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { TwitchGqlFollowEdge } from '../api/public.api';

const glassCard =
  'rounded-3xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)] backdrop-blur-2xl transition-all hover:bg-[#1c1e26] hover:border-white/10 hover:-translate-y-1 duration-300';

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
      <div className="flex h-full w-full items-center justify-center bg-zinc-900">
        <span className="text-xl font-black uppercase tracking-tighter text-zinc-700">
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
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
      onError={() => setBroken(true)}
    />
  );
}

type Props = {
  isLoading: boolean;
  error?: string | null;
  edges: TwitchGqlFollowEdge[];
};

export function FollowedChannelsGrid({ isLoading, error, edges }: Props) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-64 animate-pulse rounded-3xl bg-white/[0.03] border border-white/5" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.05] p-6 text-sm text-rose-200/80 text-center">
        {error}
      </div>
    );
  }

  if (edges && edges.length > 0) {
    return (
      <ul className="grid list-none grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {edges.map((edge) => {
          const ch = edge.node;
          const avatarUrl = getTwitchAvatarUrl(ch.profileImageURL, 300);
          return (
            <li key={ch.id} className={`${glassCard} group flex flex-col overflow-hidden`}>
              {/* Avatar Container - Reduced height as requested */}
              <div className="relative aspect-[16/11] w-full shrink-0 overflow-hidden bg-black/40">
                <FollowedChannelAvatar
                  login={ch.login}
                  displayName={ch.displayName}
                  resolvedUrl={avatarUrl}
                />
                
                {ch.stream && (
                  <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-lg bg-red-600 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-xl shadow-red-900/40">
                    <span className="flex h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    LIVE
                  </div>
                )}
              </div>

              <div className="flex flex-col flex-1 p-5">
                <div className="mb-4">
                  <h4 className="truncate text-base font-bold text-white group-hover:text-twitch-purple transition-colors">
                    {ch.displayName}
                  </h4>
                  <a
                    href={`https://twitch.tv/${ch.login}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
                  >
                    twitch.tv/{ch.login}
                  </a>
                </div>

                {ch.stream ? (
                  <div className="mb-5 space-y-1.5">
                    <p className="line-clamp-1 text-xs font-medium text-zinc-300 leading-tight">
                      {ch.stream.title}
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">
                        В эфире
                      </span>
                      <span className="h-1 w-1 rounded-full bg-zinc-700" />
                      <span className="text-[10px] font-bold text-zinc-500 tabular-nums">
                        {ch.stream.viewersCount.toLocaleString('ru-RU')} зр.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mb-5">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">Сейчас не в эфире</p>
                  </div>
                )}

                {/* Follow Stats Block */}
                <div className="mt-auto space-y-3 rounded-2xl bg-black/40 border border-white/[0.03] p-4 group-hover:border-white/5 transition-colors">
                   <div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-600 mb-0.5">Отслеживает</div>
                    <div className="text-xs font-black text-cyan-400">
                      {formatDistanceToNow(new Date(edge.followedAt), { locale: ru })}
                    </div>
                   </div>
                   <div className="h-px bg-white/[0.03]" />
                   <div>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-600 mb-0.5">Подписан</div>
                    <div className="text-xs font-bold text-zinc-400">
                      {format(new Date(edge.followedAt), 'dd MMM yyyy', { locale: ru })}
                    </div>
                   </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className={`${glassCard} py-20 text-center`}>
      <div className="opacity-40">
        <p className="text-sm">Пока нет отслеживаемых каналов.</p>
      </div>
    </div>
  );
}
