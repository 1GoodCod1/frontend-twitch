import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { streamerBlocksApi, type StreamerBlockedUser } from '../../api/streamerBlocks.api';
import { ConfirmDialog } from './ConfirmDialog';
import { glassNested, glassPanel } from './dashboardUi';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';

interface BlockedUsersModalProps {
  open: boolean;
  onClose: () => void;
}

export default function BlockedUsersModal({ open, onClose }: BlockedUsersModalProps) {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const [blocked, setBlocked] = useState<StreamerBlockedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [unblocking, setUnblocking] = useState<string | null>(null);
  const [pendingUnblock, setPendingUnblock] = useState<StreamerBlockedUser | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    streamerBlocksApi
      .list()
      .then(setBlocked)
      .catch(() => toast.error(t('blockedUsers.loadError')))
      .finally(() => setLoading(false));
  }, [open, t]);

  if (!open) return null;

  const askUnblock = (b: StreamerBlockedUser) => setPendingUnblock(b);

  const filtered = search.trim()
    ? blocked.filter((b) => b.twitchUsername.toLowerCase().includes(search.trim().toLowerCase()))
    : blocked;

  const handleUnblock = async (b: StreamerBlockedUser) => {
    setPendingUnblock(null);
    setUnblocking(b.twitchUserId);
    try {
      await streamerBlocksApi.unblock(b.twitchUserId);
      setBlocked((prev) => prev.filter((x) => x.twitchUserId !== b.twitchUserId));
      toast.success(t('blockedUsers.unblocked', { user: b.twitchUsername }));
    } catch {
      toast.error(t('blockedUsers.unblockError'));
    } finally {
      setUnblocking(null);
    }
  };

  return createPortal(
    <>
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        className={`${glassPanel} relative max-h-[85vh] w-full max-w-xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-rose/70 rounded-full" />

        <div className="flex items-center justify-between gap-3 border-b border-mist/[0.08] px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-haze">{t('blockedUsers.manage')}</p>
            <h3 className="text-base font-semibold text-rose">{t('blockedUsers.title')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-mist/10 bg-mist/[0.04] px-3 py-1.5 text-sm font-medium text-mist transition-colors hover:border-mist/15 hover:bg-mist/[0.08] hover:text-mist"
          >
            {t('common.close')}
          </button>
        </div>

        <div className="px-6 py-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('blockedUsers.searchPlaceholder')}
            className="w-full rounded-lg border border-mist/10 bg-veil/60 px-3 py-2 text-sm text-mist placeholder:text-shade focus:border-rose/40 focus:outline-none"
          />
        </div>

        <div className="max-h-[55vh] overflow-y-auto px-6 pb-6">
          {loading ? (
            <p className="py-8 text-center text-sm text-shade">{t('blockedUsers.listLoading')}</p>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-shade">
              {blocked.length === 0 ? t('blockedUsers.empty') : t('blockedUsers.noResults')}
            </p>
          ) : (
            <ul className="space-y-2">
              {filtered.map((b) => (
                <li key={b.twitchUserId} className={`${glassNested} flex items-start justify-between gap-3 px-3 py-2.5`}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-mist">{b.twitchUsername}</p>
                    {b.reason && <p className="mt-0.5 truncate text-xs text-shade">{b.reason}</p>}
                    <p className="mt-0.5 text-[10px] text-shade">
                      {format(new Date(b.blockedAt), 'd MMMM yyyy, HH:mm', { locale: dfLocale })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => askUnblock(b)}
                    disabled={unblocking === b.twitchUserId}
                    className="shrink-0 rounded-lg border border-mint/25 bg-mint/[0.06] px-3 py-1.5 text-xs font-medium text-mint transition-colors hover:border-mint/45 hover:bg-mint/15 hover:text-mint disabled:opacity-50"
                  >
                    {unblocking === b.twitchUserId ? t('blockedUsers.unblocking') : t('blockedUsers.unblock')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
    {pendingUnblock && (
      <ConfirmDialog
        message={t('blockedUsers.confirmUnblock', { user: pendingUnblock.twitchUsername })}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void handleUnblock(pendingUnblock)}
        onCancel={() => setPendingUnblock(null)}
      />
    )}
    </>,
    document.body,
  );
}
