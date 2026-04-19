import type { StreamerLiveState } from '../../types/streamer-dashboard';
import { glassPanelEmeraldAccent, sectionTitleEmerald } from './dashboardUi';

interface StreamerStatusCardProps {
  streamerChannelId: string | null;
  streamerAvatarUrl: string | null;
  streamerLive: StreamerLiveState | null;
  streamerDisplayName: string;
}

export default function StreamerStatusCard({
  streamerChannelId,
  streamerAvatarUrl,
  streamerLive,
  streamerDisplayName,
}: StreamerStatusCardProps) {
  if (!streamerChannelId) return null;

  return (
    <section className={`${glassPanelEmeraldAccent} relative shrink-0 overflow-hidden p-4`}>
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-emerald-400/10 blur-2xl" />
      <h2 className={`${sectionTitleEmerald} mb-2`}>Стример</h2>
      <div className="relative flex items-center gap-3">
        <div className="relative shrink-0">
          {streamerAvatarUrl ? (
            <img
              src={streamerAvatarUrl}
              alt={streamerDisplayName}
              className="h-10 w-10 rounded-full object-cover ring-2 ring-emerald-500/30"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-lg text-zinc-500 ring-2 ring-emerald-500/30">
              ?
            </div>
          )}
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-zinc-900 ${streamerLive?.live ? 'animate-pulse bg-emerald-500' : 'bg-zinc-500'}`}
            title={streamerLive?.live ? 'Онлайн' : 'Офлайн'}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-sm font-medium ${streamerLive?.live ? 'text-emerald-400' : 'text-zinc-500'}`}>
              {streamerLive?.live ? 'Онлайн' : streamerLive === null ? '…' : 'Офлайн'}
            </span>
            {streamerLive?.live && streamerLive.viewerCount !== undefined && (
              <span className="text-xs text-zinc-500">· {streamerLive.viewerCount} зрителей</span>
            )}
          </div>
          {streamerLive?.live && streamerLive.gameName && (
            <p className="text-xs text-zinc-500 mt-0.5 truncate" title={streamerLive.gameName}>
              {streamerLive.gameName}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
