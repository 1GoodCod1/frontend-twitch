import { getDurationSegments } from '../../utils/duration';
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';

interface WinnerModalStatsProps {
  winner: Winner;
  winnerStats: TwitchUserStats | null;
  statsForWinnerId: string | null;
  /** Показать блок Trust сразу при нажатии «Проверка на бота» */
  analyzingBot?: boolean;
}

const streamerName = (w: Winner) =>
  w?.streamer?.twitchChannelName ?? w?.streamer?.twitchUsername ?? 'канал';

const iconBox = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1';

function InfoTooltip({ text, trustScore }: { text?: string; trustScore?: number }) {
  let content = text;
  
  if (trustScore !== undefined) {
    if (trustScore >= 70) {
      content = "Высокий уровень доверия (70-100). У пользователя нормальная активность в чате, аккаунт не новый и нет аномально частых побед. Скорее всего, это реальный зритель.";
    } else if (trustScore >= 40) {
      content = "Средний уровень доверия (40-69). Есть подозрительные факторы: низкая активность в чате, недавняя дата регистрации или повышенная частота выигрышей. Рекомендуется ручная проверка.";
    } else {
      content = "Низкий уровень доверия (0-39)! Обнаружены серьезные признаки автоматизации или накрутки: крайне редкие сообщения, подозрительно быстрая отправка текста или аномальная удачливость.";
    }
  }

  return (
    <div className="group relative ml-1 inline-block">
      <svg className="h-3 w-3 cursor-help text-zinc-500 transition-colors hover:text-zinc-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <div className="pointer-events-none absolute bottom-full left-1/2 mb-2 w-64 -translate-x-1/2 rounded-xl bg-zinc-800 p-3 text-[11px] font-normal normal-case leading-relaxed text-zinc-200 opacity-0 shadow-2xl ring-1 ring-white/10 transition-opacity group-hover:opacity-100">
        {content}
        <div className="absolute top-full left-1/2 -ml-1 border-4 border-transparent border-t-zinc-800" />
      </div>
    </div>
  );
}

function WinnerTrustCard({ winner, analyzingBot }: { winner: Winner; analyzingBot: boolean }) {
  const show = winner.aiAnalysis?.trustScore != null || analyzingBot;
  if (!show) return null;
  return (
    <div className="relative flex min-h-[88px] flex-col rounded-xl border border-cyan-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-cyan-400/40">
      <div className="relative flex flex-1 items-start gap-3">
        <div className={`${iconBox} bg-cyan-500/20 ring-cyan-400/25`}>
          <span className="text-lg font-bold text-cyan-400">T</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-400/95">Trust</p>
            <InfoTooltip trustScore={winner.aiAnalysis?.trustScore} />
          </div>
          <p className="mt-1.5 inline-flex rounded-lg bg-cyan-500/20 px-2.5 py-1 font-mono text-sm font-semibold text-cyan-200">
            {winner.aiAnalysis?.trustScore != null ? (
              winner.aiAnalysis.trustScore
            ) : (
              <span className="animate-pulse text-cyan-400/80">…</span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function WinnerModalStats({
  winner,
  winnerStats,
  statsForWinnerId,
  analyzingBot = false,
}: WinnerModalStatsProps) {
  const isForThisWinner = statsForWinnerId === winner?.id;
  const showStats = winnerStats && isForThisWinner;
  if (!showStats) {
    const isError = isForThisWinner && winnerStats === null;
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-center rounded-2xl border border-white/[0.08] bg-black/35 p-10 backdrop-blur-sm">
          <p className="text-sm text-zinc-500">{isError ? 'Не удалось загрузить статистику' : 'Загрузка...'}</p>
        </div>
        <WinnerTrustCard winner={winner} analyzingBot={analyzingBot} />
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
            <div className="relative flex min-h-[88px] flex-col rounded-xl border border-rose-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-rose-400/40">
              <div className="relative flex flex-1 items-start gap-3">
                <div className={`${iconBox} bg-rose-500/20 ring-rose-400/25`}>
                  <svg className="h-6 w-6 text-rose-400" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-400/95">
                      Отслеживает <span className="normal-case">{name}</span>
                    </p>
                    <InfoTooltip text="Как давно этот пользователь подписан (зафоллован) на ваш канал в Twitch." />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {getDurationSegments(s.followedAt).map((seg, i) => (
                      <span
                        key={`f-${seg.label}-${i}`}
                        className="inline-flex items-baseline gap-0.5 rounded-md bg-rose-500/20 px-2 py-0.5 font-mono text-sm text-rose-200"
                      >
                        <span className="font-semibold text-rose-300">{seg.value}</span>
                        <span className="text-[11px] font-bold uppercase tracking-wide text-amber-300/95">{seg.label}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
          {s.followage != null && s.followedAt == null && (
            <div className="relative flex min-h-[88px] flex-col rounded-xl border border-rose-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-rose-400/40">
              <div className="relative flex flex-1 items-start gap-3">
                <div className={`${iconBox} bg-rose-500/20 ring-rose-400/25`}>
                  <svg className="h-6 w-6 text-rose-400" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-400/95">
                      Отслеживает <span className="normal-case">{name}</span>
                    </p>
                    <InfoTooltip text="Как давно этот пользователь подписан (зафоллован) на ваш канал в Twitch." />
                  </div>
                  <p className="mt-1.5 inline-flex rounded-lg bg-rose-500/20 px-2.5 py-1 font-mono text-sm font-semibold text-rose-200">
                    {s.followage} дн.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}
      <div className="relative flex min-h-[88px] flex-col rounded-xl border border-sky-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-sky-400/40">
        <div className="relative flex flex-1 items-start gap-3">
          <div className={`${iconBox} bg-sky-500/20 ring-sky-400/25`}>
            <svg className="h-6 w-6 text-sky-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-400/95">Аккаунт создан</p>
              <InfoTooltip text="Общий возраст аккаунта пользователя на Twitch." />
            </div>
            {s.createdAt ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {getDurationSegments(s.createdAt).map((seg, i) => (
                  <span
                    key={`${seg.label}-${i}`}
                    className="inline-flex items-baseline gap-0.5 rounded-md bg-sky-500/20 px-2 py-0.5 font-mono text-sm text-sky-200"
                  >
                    <span className="font-semibold text-sky-300">{seg.value}</span>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-amber-300/95">{seg.label}</span>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm font-semibold text-sky-200">{s.accountAgeDays} дн.</p>
            )}
          </div>
        </div>
      </div>
      <div className="relative flex min-h-[88px] flex-col rounded-xl border border-emerald-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-emerald-400/40">
        <div className="relative flex flex-1 items-start gap-3">
          <div className={`${iconBox} bg-emerald-500/20 ring-emerald-400/25`}>
            <svg className="h-6 w-6 text-emerald-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400/95">
                В чате <span className="normal-case">{name}</span>
              </p>
              <InfoTooltip text="Количество сообщений, которые этот пользователь отправил в вашем чате за всё время." />
            </div>
            <p className="mt-1.5 inline-flex rounded-lg bg-emerald-500/20 px-2.5 py-1 font-mono text-sm font-semibold text-emerald-200">
              {s.messageCount ?? 0} сообщ.
            </p>
          </div>
        </div>
      </div>
      {(s.winCount ?? s.winsHistory?.length) != null && (
        <div className="relative flex min-h-[88px] flex-col rounded-xl border border-amber-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-amber-400/40">
          <div className="relative flex flex-1 items-start gap-3">
            <div className={`${iconBox} bg-amber-500/20 ring-amber-400/25`}>
              <svg className="h-6 w-6 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-400/95">Побед</p>
                <InfoTooltip text="Общее количество побед этого пользователя в розыгрышах на нашей платформе." />
              </div>
              <p className="mt-1.5 inline-flex rounded-lg bg-amber-500/20 px-2.5 py-1 font-mono text-sm font-semibold text-amber-200">
                {s.winCount ?? s.winsHistory?.length ?? 0}
              </p>
            </div>
          </div>
        </div>
      )}
      {s.participationCount != null && (
        <div className="relative flex min-h-[88px] flex-col rounded-xl border border-violet-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-violet-400/40">
          <div className="relative flex flex-1 items-start gap-3">
            <div className={`${iconBox} bg-violet-500/20 ring-violet-400/25`}>
              <svg className="h-6 w-6 text-violet-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-400/95">Участий</p>
                <InfoTooltip text="Сколько раз этот пользователь принимал участие в розыгрышах (нажимал кнопку участия)." />
              </div>
              <p className="mt-1.5 inline-flex rounded-lg bg-violet-500/20 px-2.5 py-1 font-mono text-sm font-semibold text-violet-200">
                {s.participationCount}
              </p>
            </div>
          </div>
        </div>
      )}
      <WinnerTrustCard winner={winner} analyzingBot={analyzingBot} />
      
      {/* Карточка Ролей (Бейджи) */}
      {s.badges && s.badges.length > 0 && (
        <div className="col-span-2 relative flex flex-col rounded-xl border border-violet-500/25 bg-black/35 p-4 backdrop-blur-sm transition-colors hover:border-violet-400/40">
          <div className="relative flex items-center gap-3">
            <div className={`${iconBox} bg-violet-500/20 ring-violet-400/25`}>
              <svg className="h-6 w-6 text-violet-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" />
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-violet-400/95 text-left">Роли в канале</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {s.badges.map((badge, idx) => (
                  <div key={`${badge.setID}-${badge.version}-${idx}`} className="flex items-center gap-2 rounded-lg bg-violet-500/10 px-2.5 py-1.5 ring-1 ring-violet-500/20">
                    <img src={badge.imageURL} alt={badge.title} className="h-5 w-5" />
                    <span className="text-sm font-medium text-violet-200">{badge.title}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
