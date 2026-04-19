import { getDurationSegments } from '../../utils/duration';
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';

interface WinnerModalStatsProps {
  winner: Winner;
  winnerStats: TwitchUserStats | null;
  statsForWinnerId: string | null;
}

const streamerName = (w: Winner) =>
  w?.streamer?.twitchChannelName ?? w?.streamer?.twitchUsername ?? 'канал';

export default function WinnerModalStats({ winner, winnerStats, statsForWinnerId }: WinnerModalStatsProps) {
  const isForThisWinner = statsForWinnerId === winner?.id;
  const showStats = winnerStats && isForThisWinner;
  if (!showStats) {
    const isError = isForThisWinner && winnerStats === null;
    return (
      <div className="relative overflow-hidden rounded-xl border border-panel-border bg-gradient-to-br from-zinc-500/5 via-panel to-panel p-8 flex items-center justify-center">
        <div className="absolute top-0 right-0 w-24 h-24 bg-zinc-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <p className="relative text-zinc-500 text-sm">{isError ? 'Не удалось загрузить статистику' : 'Загрузка...'}</p>
      </div>
    );
  }

  const s = winnerStats;
  const name = streamerName(winner);

  return (
    <div className="grid grid-cols-2 gap-3">
      {(s.followedAt != null || s.followage != null) && (
        <>
          {s.followedAt != null && (
            <div className="relative overflow-hidden rounded-xl border border-rose-500/30 bg-gradient-to-br from-rose-500/10 via-panel to-panel p-4 hover:border-rose-400/40 transition-colors min-h-[88px] flex flex-col">
              <div className="absolute top-0 right-0 w-20 h-20 bg-rose-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="relative flex items-start gap-3 flex-1">
                <div className="w-11 h-11 rounded-xl bg-rose-500/25 flex items-center justify-center shrink-0 ring-1 ring-rose-400/20">
                  <svg className="w-6 h-6 text-rose-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-wider text-rose-400/90 font-semibold">Отслеживает <span className="normal-case">{name}</span></p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {getDurationSegments(s.followedAt).map((seg, i) => (
                      <span key={`f-${seg.label}-${i}`} className="inline-flex items-baseline gap-0.5 px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-200 font-mono text-sm">
                        <span className="font-semibold text-rose-300">{seg.value}</span>
                        <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wide">{seg.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
          {s.followage != null && s.followedAt == null && (
            <div className="relative overflow-hidden rounded-xl border border-rose-500/30 bg-gradient-to-br from-rose-500/10 via-panel to-panel p-4 hover:border-rose-400/40 transition-colors min-h-[88px] flex flex-col">
              <div className="absolute top-0 right-0 w-20 h-20 bg-rose-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <div className="relative flex items-start gap-3 flex-1">
                <div className="w-11 h-11 rounded-xl bg-rose-500/25 flex items-center justify-center shrink-0 ring-1 ring-rose-400/20">
                  <svg className="w-6 h-6 text-rose-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-wider text-rose-400/90 font-semibold">Отслеживает <span className="normal-case">{name}</span></p>
                  <p className="mt-1.5 inline-flex px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-200 font-mono text-sm font-semibold">{s.followage} дн.</p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
      <div className="relative overflow-hidden rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 via-panel to-panel p-4 hover:border-sky-400/40 transition-colors min-h-[88px] flex flex-col">
        <div className="absolute top-0 right-0 w-20 h-20 bg-sky-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="relative flex items-start gap-3 flex-1">
          <div className="w-11 h-11 rounded-xl bg-sky-500/25 flex items-center justify-center shrink-0 ring-1 ring-sky-400/20">
            <svg className="w-6 h-6 text-sky-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-wider text-sky-400/90 font-semibold">Аккаунт создан</p>
            {s.createdAt ? (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {getDurationSegments(s.createdAt).map((seg, i) => (
                      <span key={`${seg.label}-${i}`} className="inline-flex items-baseline gap-0.5 px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-200 font-mono text-sm">
                        <span className="font-semibold text-sky-300">{seg.value}</span>
                        <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wide">{seg.label}</span>
                      </span>
                    ))}
                  </div>
            ) : (
              <p className="text-sm font-semibold text-sky-200 mt-1">{s.accountAgeDays} дн.</p>
            )}
          </div>
        </div>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 via-panel to-panel p-4 hover:border-emerald-400/40 transition-colors min-h-[88px] flex flex-col">
        <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="relative flex items-start gap-3 flex-1">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/25 flex items-center justify-center shrink-0 ring-1 ring-emerald-400/20">
            <svg className="w-6 h-6 text-emerald-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-wider text-emerald-400/90 font-semibold">В чате <span className="normal-case">{name}</span></p>
            <p className="mt-1.5 inline-flex px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 font-mono text-sm font-semibold">{s.messageCount ?? 0} сообщ.</p>
          </div>
        </div>
      </div>
      {(s.winCount ?? s.winsHistory?.length) != null && (
        <div className="relative overflow-hidden rounded-xl border border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-panel to-panel p-4 hover:border-amber-400/40 transition-colors min-h-[88px] flex flex-col">
          <div className="absolute top-0 right-0 w-20 h-20 bg-amber-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="relative flex items-start gap-3 flex-1">
            <div className="w-11 h-11 rounded-xl bg-amber-500/25 flex items-center justify-center shrink-0 ring-1 ring-amber-400/20">
              <svg className="w-6 h-6 text-amber-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-amber-400/90 font-semibold">Побед</p>
              <p className="mt-1.5 inline-flex px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 font-mono text-sm font-semibold">{s.winCount ?? s.winsHistory?.length ?? 0}</p>
            </div>
          </div>
        </div>
      )}
      {s.participationCount != null && (
        <div className="relative overflow-hidden rounded-xl border border-violet-500/30 bg-gradient-to-br from-violet-500/10 via-panel to-panel p-4 hover:border-violet-400/40 transition-colors min-h-[88px] flex flex-col">
          <div className="absolute top-0 right-0 w-20 h-20 bg-violet-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="relative flex items-start gap-3 flex-1">
            <div className="w-11 h-11 rounded-xl bg-violet-500/25 flex items-center justify-center shrink-0 ring-1 ring-violet-400/20">
              <svg className="w-6 h-6 text-violet-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-violet-400/90 font-semibold">Участий</p>
              <p className="mt-1.5 inline-flex px-2.5 py-1 rounded-lg bg-violet-500/20 text-violet-200 font-mono text-sm font-semibold">{s.participationCount}</p>
            </div>
          </div>
        </div>
      )}
      {winner.aiAnalysis?.trustScore != null && (
        <div className="relative overflow-hidden rounded-xl border border-cyan-500/30 bg-gradient-to-br from-cyan-500/10 via-panel to-panel p-4 hover:border-cyan-400/40 transition-colors min-h-[88px] flex flex-col">
          <div className="absolute top-0 right-0 w-20 h-20 bg-cyan-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="relative flex items-start gap-3 flex-1">
            <div className="w-11 h-11 rounded-xl bg-cyan-500/25 flex items-center justify-center shrink-0 ring-1 ring-cyan-400/20">
              <span className="text-cyan-400 font-bold text-lg">T</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-cyan-400/90 font-semibold">Trust</p>
              <p className="mt-1.5 inline-flex px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-200 font-mono text-sm font-semibold">{winner.aiAnalysis!.trustScore}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
