import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useViewerAuthStore } from '../../store/viewerAuthStore';
import { TradeUrlModal } from './TradeUrl';

/** Флаг ставит /viewer/callback: зритель только что вошёл через Twitch */
export const ASK_TRADE_AFTER_LOGIN = 'askTradeUrl';

/**
 * Сразу после входа зрителя просим ссылку на обмен Steam, если её ещё нет.
 * На странице раздачи окно своё (там после сохранения сразу участие), поэтому здесь его пропускаем.
 */
export function TradeUrlAfterLogin() {
  const { pathname } = useLocation();
  const viewer = useViewerAuthStore((s) => s.viewer);
  const checked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchMe = useViewerAuthStore((s) => s.fetchMe);
  const [pending, setPending] = useState(() => {
    try {
      return sessionStorage.getItem(ASK_TRADE_AFTER_LOGIN) === '1';
    } catch {
      return false;
    }
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!pending) return;
    if (pathname.startsWith('/drop/')) {
      setPending(false);
      return;
    }
    if (!checked) {
      void fetchMe();
      return;
    }
    try {
      sessionStorage.removeItem(ASK_TRADE_AFTER_LOGIN);
    } catch {
      /* ignore */
    }
    setPending(false);
    if (viewer && !viewer.steamTrade) setOpen(true);
  }, [pending, pathname, checked, viewer, fetchMe]);

  if (!open) return null;
  return (
    <TradeUrlModal
      onClose={() => setOpen(false)}
      onSaved={async () => {
        setOpen(false);
        toast.success('Ссылка сохранена');
        await fetchMe();
      }}
    />
  );
}
