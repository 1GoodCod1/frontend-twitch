import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { streamerBlocksApi, type StreamerBlockedUser } from '../../api/streamerBlocks.api';
import { glassNested, glassPanel } from './dashboardUi';

interface BlockedUsersModalProps {
  open: boolean;
  onClose: () => void;
}

export default function BlockedUsersModal({ open, onClose }: BlockedUsersModalProps) {
  const [blocked, setBlocked] = useState<StreamerBlockedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [unblocking, setUnblocking] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    streamerBlocksApi
      .list()
      .then(setBlocked)
      .catch(() => toast.error('Не удалось загрузить блок-лист'))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const filtered = search.trim()
    ? blocked.filter((b) => b.twitchUsername.toLowerCase().includes(search.trim().toLowerCase()))
    : blocked;

  const handleUnblock = async (b: StreamerBlockedUser) => {
    if (!window.confirm(`Снять блокировку с ${b.twitchUsername}? Он снова сможет участвовать в розыгрышах.`)) {
      return;
    }
    setUnblocking(b.twitchUserId);
    try {
      await streamerBlocksApi.unblock(b.twitchUserId);
      setBlocked((prev) => prev.filter((x) => x.twitchUserId !== b.twitchUserId));
      toast.success(`${b.twitchUsername} разблокирован`);
    } catch {
      toast.error('Не удалось снять блокировку');
    } finally {
      setUnblocking(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`${glassPanel} relative max-h-[85vh] w-full max-w-xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-rose-500/70" />

        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">Управление</p>
            <h3 className="text-base font-semibold text-rose-300">Блок-лист</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.08] hover:text-white"
          >
            Закрыть
          </button>
        </div>

        <div className="px-6 py-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по нику…"
            className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-rose-500/40 focus:outline-none"
          />
        </div>

        <div className="max-h-[55vh] overflow-y-auto px-6 pb-6">
          {loading ? (
            <p className="py-8 text-center text-sm text-zinc-500">Загрузка…</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              {blocked.length === 0 ? 'Блок-лист пуст. Никто не заблокирован.' : 'Никого не нашли.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {filtered.map((b) => (
                <li key={b.twitchUserId} className={`${glassNested} flex items-start justify-between gap-3 px-3 py-2.5`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{b.twitchUsername}</p>
                    {b.reason && <p className="mt-0.5 truncate text-xs text-zinc-500">{b.reason}</p>}
                    <p className="mt-0.5 text-[10px] text-zinc-600">
                      {format(new Date(b.blockedAt), 'd MMMM yyyy, HH:mm', { locale: ru })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnblock(b)}
                    disabled={unblocking === b.twitchUserId}
                    className="shrink-0 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-3 py-1.5 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-500/45 hover:bg-emerald-500/15 hover:text-emerald-100 disabled:opacity-50"
                  >
                    {unblocking === b.twitchUserId ? '…' : 'Разблокировать'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
