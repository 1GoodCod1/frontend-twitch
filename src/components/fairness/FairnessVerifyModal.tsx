import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { FairnessCertificateView } from './FairnessCertificateView';
import { glassPanel } from '../streamer-dashboard/dashboardUi';

export interface FairnessVerifyModalProps {
  giveawayId: string | null;
  viewerTwitchId?: string | null;
  onClose: () => void;
}

export const FairnessVerifyModal: React.FC<FairnessVerifyModalProps> = ({
  giveawayId,
  viewerTwitchId,
  onClose,
}) => {
  useEffect(() => {
    if (!giveawayId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [giveawayId, onClose]);

  if (!giveawayId) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-5 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Сертификат честности розыгрыша"
    >
      <div
        className={`vl-rise relative flex max-h-[93vh] w-full max-w-5xl flex-col overflow-hidden ${glassPanel} shadow-[0_32px_90px_-16px_rgba(0,0,0,0.95)]`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 border-b border-line/70 bg-veil/60 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            <span className="font-num text-xs font-semibold uppercase tracking-wider text-mist">
              Сертификат честности
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to={`/fairness/${encodeURIComponent(giveawayId)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-veil/60 px-2.5 py-1 text-xs font-medium text-peach transition-colors hover:border-kick/50 hover:bg-kick-soft hover:text-mist"
            >
              <span>Открыть страницу</span>
              <span aria-hidden>↗</span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-line bg-veil/60 p-1.5 text-haze transition-colors hover:border-kick/50 hover:bg-kick-soft hover:text-mist"
              aria-label="Закрыть"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </header>

        <div className="vl-scroll flex-1 overflow-y-auto p-4 sm:p-6">
          <FairnessCertificateView
            giveawayId={giveawayId}
            viewerTwitchId={viewerTwitchId}
            compactHeader
          />
        </div>
      </div>
    </div>,
    document.body,
  );
};
