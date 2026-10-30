import { useState, useEffect, useContext, type SubmitEvent } from 'react';
import { createPortal } from 'react-dom';
import Chat from '../components/Chat';
import WinnerInfoModal from '../components/WinnerInfoModal';
import BlockedUsersModal from '../components/streamer-dashboard/BlockedUsersModal';
import { ConfirmDialog } from '../components/streamer-dashboard/ConfirmDialog';
import { btnLaunch, btnQuiet } from '../components/streamer-dashboard/dashboardUi';
import { StreamerGridModal } from '../components/streamer-dashboard/StreamerGridModal';
import {
  GiveawayParamsForm,
  ActiveGiveawaysSection,
  WinnersHistoryPanel,
  WinnerModal,
} from '../components/streamer-dashboard';
import { DashboardNavSlotContext } from '../components/DashboardNavSlot';
import { useStreamerDashboard } from '../hooks/useStreamerDashboard';
import { useTranslation } from 'react-i18next';

const OVERLAY_FADE_MS = 400;
const CONTENT_FADE_DELAY_MS = 100;
const CONTENT_FADE_MS = 500;

const StreamerDashboardPage = () => {
  const { t } = useTranslation();
  const d = useStreamerDashboard();
  const navSlot = useContext(DashboardNavSlotContext);
  const [showLoadingOverlay, setShowLoadingOverlay] = useState(true);
  const [overlayFadingOut, setOverlayFadingOut] = useState(false);
  const [showBlocklistModal, setShowBlocklistModal] = useState(false);
  const [pickStyleById, setPickStyleById] = useState<Record<string, 'instant' | 'grid'>>({});
  const [grid, setGrid] = useState<{ id: string; count: number } | null>(null);
  const [gridPick, setGridPick] = useState<number | null>(null);
  const [gridBusy, setGridBusy] = useState(false);
  const [gridNonce, setGridNonce] = useState(0);

  useEffect(() => {
    if (!d.pageReady || overlayFadingOut) return;
    setOverlayFadingOut(true);
    const t = setTimeout(() => setShowLoadingOverlay(false), OVERLAY_FADE_MS);
    return () => clearTimeout(t);
  }, [d.pageReady, overlayFadingOut]);

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-[clamp(0.75rem,0.4rem+1vw,1.25rem)] text-haze">
      {showLoadingOverlay && (
        <div
          className={`absolute inset-0 z-50 flex items-center justify-center bg-dusk ease-out ${
            overlayFadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
          style={{ transition: `opacity ${OVERLAY_FADE_MS}ms` }}
          aria-hidden
        >
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
            <span className="font-num text-[11px] uppercase tracking-[0.18em] text-shade">{t('streamerDashboard.loading')}</span>
          </div>
        </div>
      )}

      <div
        className="relative z-10 mx-auto grid min-h-0 min-w-0 w-full max-w-[1920px] flex-1 grid-cols-1 content-start gap-[clamp(0.75rem,0.4rem+1vw,1.25rem)] overflow-y-auto xl:h-full xl:grid-cols-12 xl:grid-rows-1 xl:content-stretch xl:overflow-hidden"
        style={{
          opacity: d.pageReady ? 1 : 0,
          transition: `opacity ${CONTENT_FADE_MS}ms ease-out ${CONTENT_FADE_DELAY_MS}ms`,
        }}
      >
        {/* Левая колонка: параметры */}
        <div
          className={`col-span-full flex min-h-0 min-w-0 flex-col overflow-hidden xl:col-span-3 xl:h-full ${d.pageReady ? 'animate-page-in animate-page-in-delay-1' : ''}`}
        >
          <GiveawayParamsForm
            formData={d.formData}
            setFormData={d.setFormData}
            activeGiveawaysCount={d.activeGiveaways.length}
            onHandleCreate={d.handleCreate}
          />
        </div>

        {/* Центр целиком под активные розыгрыши */}
        <div
          className={`col-span-full flex min-h-[28rem] min-w-0 flex-col xl:col-span-5 xl:h-full xl:min-h-0 ${d.pageReady ? 'animate-page-in animate-page-in-delay-2' : ''}`}
        >
          <ActiveGiveawaysSection
            activeGiveaways={d.activeGiveaways}
            getParticipantLobby={d.getParticipantLobby}
            getTimerRemaining={d.getTimerRemaining}
            getWonCount={d.getWonCount}
            getWonWinners={d.getWonWinners}
            hiddenStatsWinnerId={d.showWinnerModal ? d.giveawayWinner?.id ?? null : null}
            isExtending={d.isExtending}
            isEnding={d.isEnding}
            deletingGiveawayId={d.deletingGiveawayId}
            canCreateAnother={d.canCreateAnother}
            onSelectWinner={d.requestSelectWinner}
            pickStyleById={pickStyleById}
            onPickStyle={(id, style) => setPickStyleById((prev) => ({ ...prev, [id]: style }))}
            onOpenGrid={(id, count) => {
              setGridPick(null);
              setGrid({ id, count: Math.max(1, count) });
            }}
            onExtend={d.handleExtend}
            onEndGiveaway={d.handleEndGiveaway}
            onCreateAnother={() => d.handleCreate({ preventDefault: () => {} } as SubmitEvent<HTMLFormElement>)}
          />
        </div>

        {/* Правая панель: чат */}
        <div
          className={`col-span-full flex w-full min-w-0 min-h-[min(50vh,28rem)] flex-col overflow-hidden xl:col-span-4 xl:min-h-0 xl:h-full ${d.pageReady ? 'animate-page-in animate-page-in-delay-3' : ''}`}
        >
          {d.activeGiveaways.length > 0 || d.isRestarting || (d.showWinnerModal && !!d.giveawayWinner) ? (
            <Chat
              unifiedChat
              isActive={d.activeGiveaways.some((g) => g.status === 'ACTIVE') || d.isRestarting}
              entryMode={d.entryMode}
              keyword={d.keyword}
              isRestarting={d.isRestarting}
            />
          ) : (
            <div className="flex h-full items-center justify-center rounded-3xl border border-dashed border-mist/10 bg-plum/40 p-12">
              <div className="flex flex-col items-center gap-6">
                <span className="grid h-16 w-16 place-items-center rounded-full bg-lilac/12 text-lilac">
                  <svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                </span>
                <p className="max-w-[220px] text-center text-sm leading-relaxed text-shade">
                  {t('streamerDashboard.chatHint')}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {d.deletePrompt && (
        <ConfirmDialog
          message={d.deletePrompt.message}
          confirmLabel={t('common.confirm')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void d.handleDeleteGiveaway(d.deletePrompt!.id)}
          onCancel={d.dismissDeleteGiveaway}
        />
      )}

      {/* Подтверждение досрочного выбора победителя */}
      {d.showSelectWinnerConfirm && (
        <div className="vl fixed inset-0 z-[100] flex items-center justify-center bg-dusk/92 p-4">
          <div className="w-full max-w-md rounded-[2rem] border border-mist/[0.08] bg-plum p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)]">
            <span className="inline-flex rounded-full bg-peach/12 px-3.5 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-peach">
              {t('streamerDashboard.selectNowTitle')}
            </span>
            <p className="mt-5 text-sm leading-relaxed text-haze">{t('streamerDashboard.selectNowBody')}</p>
            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  d.dismissSelectWinnerConfirm();
                  setGridPick(null);
                }}
                className={`${btnQuiet} px-5 py-2.5`}
              >
                {t('streamerDashboard.selectNowCancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    if (grid) setGridBusy(true);
                    try {
                      const ok = await d.handleConfirmSelectWinner();
                      if (ok) {
                        setGrid(null);
                        setGridPick(null);
                      } else {
                        setGridPick(null);
                        setGridNonce((n) => n + 1);
                      }
                    } finally {
                      setGridBusy(false);
                    }
                  })();
                }}
                className={`${btnLaunch} w-auto px-6 py-2.5`}
              >
                {t('streamerDashboard.selectNowConfirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Информативная модалка из истории победителей */}
      {d.showWinnerInfoModal && d.infoModalWinner && (
        <WinnerInfoModal winner={d.infoModalWinner} onClose={d.closeWinnerInfo} />
      )}

      {navSlot &&
        createPortal(
          <>
            <WinnersHistoryPanel
              winnersLoading={d.winnersLoading}
              recentWinners={d.recentWinners}
              endedWinners={d.endedWinners}
              onSelectWinner={d.openWinnerInfo}
            />
            <button
              type="button"
              onClick={() => setShowBlocklistModal(true)}
              className="inline-flex shrink-0 items-center rounded-full px-2.5 py-1.5 text-sm text-rose/90 transition-colors hover:bg-rose/10 hover:text-rose"
            >
              {t('streamerDashboard.blocklist')}
            </button>
          </>,
          navSlot,
        )}

      <BlockedUsersModal open={showBlocklistModal} onClose={() => setShowBlocklistModal(false)} />

      {grid && (
        <StreamerGridModal
          key={gridNonce}
          count={grid.count}
          picked={gridPick}
          busy={gridBusy}
          onClose={() => {
            if (gridBusy) return;
            setGrid(null);
            setGridPick(null);
          }}
          onPick={(index) => {
            if (gridBusy) return;
            setGridPick(index);
            const current = d.activeGiveaways.find((g) => g.id === grid.id);
            const timerRunning = !!current?.endedAt && new Date(current.endedAt).getTime() > Date.now();
            if (timerRunning) {
              d.requestSelectWinner(grid.id);
              return;
            }
            setGridBusy(true);
            void d.selectWinner(grid.id).then((ok) => {
              if (ok) {
                setGrid(null);
                setGridPick(null);
              } else {
                setGridPick(null);
                setGridNonce((n) => n + 1);
              }
            }).finally(() => setGridBusy(false));
          }}
        />
      )}

      {d.showWinnerModal && d.giveawayWinner && (
        <WinnerModal
          winner={d.giveawayWinner}
          showModal={d.showWinnerModal}
          onClose={() => d.setShowWinnerModal(false)}
          winnerStats={d.winnerStats}
          statsForWinnerId={d.statsForWinnerId}
          winnerNotes={d.winnerNotes}
          newNoteText={d.newNoteText}
          setNewNoteText={d.setNewNoteText}
          notesLoading={d.notesLoading}
          wonCount={d.getWonCount(d.giveawayWinner.giveawayId)}
          winnersCount={d.getWinnersCount(d.giveawayWinner.giveawayId)}
          onReroll={d.handleReroll}
          onBlock={d.handleBlock}
          onAddNote={d.addNote}
          priorWin={d.getPriorWin(d.giveawayWinner)}
        />
      )}
    </div>
  );
};

export default StreamerDashboardPage;
