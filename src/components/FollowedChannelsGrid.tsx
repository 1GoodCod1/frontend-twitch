import { format, formatDistanceToNow } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { FollowedChannel } from '../api/public.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';

const glassCard =
  'rounded-3xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)] backdrop-blur-2xl transition-all hover:bg-[#1c1e26] hover:border-white/10 hover:-translate-y-1 duration-300';

type Props = {
  isLoading: boolean;
  error?: string | null;
  edges: FollowedChannel[];
};

export function FollowedChannelsGrid({ isLoading, error, edges }: Props) {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-40 animate-pulse rounded-3xl bg-white/[0.03] border border-white/5" />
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
      <ul className="grid list-none grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {edges.map((ch) => (
          <li key={ch.channelId} className={`${glassCard} group flex flex-col overflow-hidden p-5`}>
            <div className="mb-3 flex items-center gap-3 min-w-0">
              {ch.avatarUrl ? (
                <img
                  src={ch.avatarUrl}
                  alt={ch.channelName}
                  className="h-10 w-10 shrink-0 rounded-full object-cover border border-white/10 group-hover:border-twitch-purple/30 transition-colors"
                />
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-800 border border-white/10 text-sm font-black uppercase text-zinc-500 group-hover:border-twitch-purple/30 transition-colors">
                  {(ch.channelLogin.slice(0, 2) || '?').toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h4 className="truncate text-sm font-bold text-white group-hover:text-twitch-purple transition-colors">
                  {ch.channelName}
                </h4>
                <a
                  href={`https://twitch.tv/${ch.channelLogin}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="truncate text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
                >
                  twitch.tv/{ch.channelLogin}
                </a>
              </div>
            </div>

            <div className="mt-auto space-y-2 rounded-2xl bg-black/40 border border-white/[0.03] p-3 group-hover:border-white/5 transition-colors">
              <div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-600 mb-0.5">
                  {t('followerGrid.followsSince')}
                </div>
                <div className="text-xs font-black text-cyan-400">
                  {formatDistanceToNow(new Date(ch.followedAt), { locale: dfLocale })}
                </div>
              </div>
              <div className="h-px bg-white/[0.03]" />
              <div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-600 mb-0.5">
                  {t('followerGrid.since')}
                </div>
                <div className="text-xs font-bold text-zinc-400">
                  {format(new Date(ch.followedAt), 'dd MMM yyyy', { locale: dfLocale })}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={`${glassCard} py-20 text-center`}>
      <div className="opacity-40">
        <p className="text-sm">{t('followerGrid.empty')}</p>
      </div>
    </div>
  );
}
