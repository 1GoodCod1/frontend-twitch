import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

export function useViewerAuthErrorToast() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const ve = searchParams.get('viewer_error');
    if (!ve) return;
    const detail = searchParams.get('detail');
    const hint = searchParams.get('hint');
    const raw = (hint ?? detail)?.trim();
    let msg =
      raw ||
      (ve === 'invite_required'
        ? t('public.viewerInviteRequired')
        : t('public.viewerLoginFailed'));
    try {
      if (raw) msg = decodeURIComponent(raw);
    } catch {
      /* keep msg */
    }
    toast.error(msg, { duration: 8500 });
    const next = new URLSearchParams(searchParams);
    next.delete('viewer_error');
    next.delete('detail');
    next.delete('hint');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, t]);
}
