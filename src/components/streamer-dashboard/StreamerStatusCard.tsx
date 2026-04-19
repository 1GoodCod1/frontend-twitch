import type { StreamerLiveState } from '../../types/streamer-dashboard';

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
    <section className="relative overflow-hidden rounded-xl border border-emerald-800/50 bg-gradient-to-br from-emerald-500/10 via-panel-elevated to-panel-elevated p-4 shrink-0">
      <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
      <h2 className="text-xs font-semibold text-emerald-400/90 mb-2 uppercase tracking-wider">Стример</h2>
      <div className="relative flex items-center gap-3">
        <div className="relative shrink-0">
          {streamerAvatarUrl ? (
            <img
              src={streamerAvatarUrl}
              alt={streamerDisplayName}
              className="h-10 w-10 rounded-full object-cover ring-2 ring-emerald-800/50"
            />
          ) : (
            <div className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center ring-2 ring-emerald-800/50 text-zinc-500 text-lg">
              ?
            </div>
          )}
          <span
            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-panel-elevated ${streamerLive?.live ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`}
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
