import { useEffect, useState } from 'react';
import { channelBotApi, type WatchtimeStatus } from '../../api/channelBot.api';

/**
 * Считается ли watchtime на канале. Время начисляется зрителям в чате, пока стример в эфире;
 * для списка чата нужен доступ moderator:read:chatters — у старых входов его нет, нужно перезайти.
 */
export function useWatchtimeStatus() {
  const [status, setStatus] = useState<WatchtimeStatus | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => void channelBotApi.watchtime().then((s) => alive && setStatus(s)).catch(() => {});
    load();
    const id = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  return status;
}

const TEXT: Record<WatchtimeStatus, { tone: string; text: string }> = {
  ok: { tone: 'text-mint', text: 'Идёт подсчёт: зрители в чате получают время, пока вы в эфире.' },
  offline: { tone: 'text-shade', text: 'Вы не в эфире — время зрителям не идёт.' },
  noscope: { tone: 'text-amber-300', text: 'Время не считается: нужен доступ к списку зрителей чата.' },
  error: { tone: 'text-rose', text: 'Twitch не отдал список чата — попробуем через минуту.' },
  unknown: { tone: 'text-shade', text: 'Проверим при следующем эфире.' },
};

export function WatchtimeStatusNote({ status }: { status: WatchtimeStatus | null }) {
  if (!status) return null;
  const s = TEXT[status];
  return (
    <p className={`text-[12px] ${s.tone}`}>
      {s.text}
      {status === 'noscope' && (
        <>
          {' '}
          <a href="/auth/twitch" className="font-semibold text-peach hover:underline">
            Перезайти через Twitch
          </a>
        </>
      )}
    </p>
  );
}

/** Баннер на панели, только когда watchtime не может считаться из-за доступа */
export function WatchtimeScopeBanner() {
  const status = useWatchtimeStatus();
  if (status !== 'noscope') return null;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-[16px] bg-amber-400/10 px-4 py-3">
      <span className="min-w-0 flex-1 text-[13px] text-amber-200">
        Время зрителей на стриме не считается: Twitch просит заново разрешить доступ к списку зрителей чата.
      </span>
      <a href="/auth/twitch" className="hud-btn h-9 px-4 text-[13px]">
        Перезайти через Twitch
      </a>
    </div>
  );
}
