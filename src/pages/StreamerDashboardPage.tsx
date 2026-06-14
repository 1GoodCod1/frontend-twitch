import { useState, useEffect, type SubmitEvent } from 'react';
import Chat from '../components/Chat';
import WinnerInfoModal from '../components/WinnerInfoModal';
import BlockedUsersModal from '../components/streamer-dashboard/BlockedUsersModal';
import {
  GiveawayParamsForm,
  ActiveGiveawaysSection,
  GiveawayHistorySection,
  WinnersHistoryPanel,
  WinnerModal,
} from '../components/streamer-dashboard';
import { useStreamerDashboard } from '../hooks/useStreamerDashboard';
import { useTranslation } from 'react-i18next';

const OVERLAY_FADE_MS = 400;
const CONTENT_FADE_DELAY_MS = 100;
const CONTENT_FADE_MS = 500;

const StreamerDashboardPage = () => {
  const { t } = useTranslation();
  const d = useStreamerDashboard();
  const [showLoadingOverlay, setShowLoadingOverlay] = useState(true);
  const [overlayFadingOut, setOverlayFadingOut] = useState(false);
  const [showBlocklistModal, setShowBlocklistModal] = useState(false);

  useEffect(() => {
    if (!d.pageReady || overlayFadingOut) return;
    setOverlayFadingOut(true);
    const t = setTimeout(() => setShowLoadingOverlay(false), OVERLAY_FADE_MS);
    return () => clearTimeout(t);
  }, [d.pageReady, overlayFadingOut]);

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#0a0b10] p-[clamp(0.75rem,0.4rem+1vw,1.25rem)] text-zinc-400">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(124,58,237,0.08),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_100%_100%,rgba(45,212,191,0.02),transparent_60%)]" />
        <div 
          className="absolute inset-0 opacity-[0.02]" 
          style={{ backgroundImage: 'url("https://www.transparenttextures.com/patterns/carbon-fibre.png")' }}
        />
      </div>

      {showLoadingOverlay && (
        <div
          className={`absolute inset-0 z-50 flex items-center justify-center bg-[#0a0b10] backdrop-blur-sm ease-out ${
            overlayFadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
          style={{ transition: `opacity ${OVERLAY_FADE_MS}ms` }}
          aria-hidden
        >
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple shadow-[0_0_32px_rgba(145,70,255,0.4)]" />
            <span className="text-xs font-bold uppercase tracking-widest text-zinc-600">{t('streamerDashboard.loading')}</span>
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

        {/* Центр: активные и история */}
        <div
          className={`col-span-full flex min-h-[22rem] min-w-0 flex-col gap-4 overflow-y-auto xl:col-span-5 xl:min-h-0 xl:h-full ${d.pageReady ? 'animate-page-in animate-page-in-delay-2' : ''}`}
        >
          <ActiveGiveawaysSection
            activeGiveaways={d.activeGiveaways}
            getParticipantLobby={d.getParticipantLobby}
            getTimerRemaining={d.getTimerRemaining}
            getWonCount={d.getWonCount}
            isExtending={d.isExtending}
            isEnding={d.isEnding}
            deletingGiveawayId={d.deletingGiveawayId}
            canCreateAnother={d.canCreateAnother}
            onSelectWinner={d.requestSelectWinner}
            onExtend={d.handleExtend}
            onEndGiveaway={d.handleEndGiveaway}
            onDeleteGiveaway={d.handleDeleteGiveaway}
            onCreateAnother={() => d.handleCreate({ preventDefault: () => {} } as SubmitEvent<HTMLFormElement>)}
          />
          <div className="mt-2 flex min-h-0 flex-1 flex-col gap-4">
            <GiveawayHistorySection endedGiveaways={d.endedGiveaways} />
            <div className="flex min-h-0 flex-1 flex-col">
              <WinnersHistoryPanel
                winnersLoading={d.winnersLoading}
                recentWinners={d.recentWinners}
                endedWinners={d.endedWinners}
                onSelectWinner={d.openWinnerInfo}
              />
            </div>
          </div>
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
            <div className="relative flex h-full items-center justify-center overflow-hidden rounded-[2rem] border border-white/[0.05] bg-[#16171d]/40 p-12 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(145,70,255,0.05),transparent_70%)]" />
              <div className="relative flex flex-col items-center gap-6 opacity-30">
                <div className="rounded-3xl bg-white/[0.02] p-8 border border-white/5">
                   <svg className="h-12 w-12 text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                </div>
                <p className="max-w-[200px] text-center text-sm font-medium leading-relaxed text-zinc-400">
                  {t('streamerDashboard.chatHint')}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Подтверждение досрочного выбора победителя */}
      {d.showSelectWinnerConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0a0b10]/80 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-3xl border border-white/[0.1] bg-[#16171d] p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,1)] ring-1 ring-white/[0.05]">
            <h3 className="mb-2 text-xl font-black text-amber-400 uppercase tracking-tight">{t('streamerDashboard.selectNowTitle')}</h3>
            <p className="mb-8 text-sm leading-relaxed text-zinc-500">
              {t('streamerDashboard.selectNowBody')}
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={d.dismissSelectWinnerConfirm}
                className="rounded-xl px-5 py-2.5 text-sm font-bold text-zinc-500 transition-colors hover:text-white"
              >
                {t('streamerDashboard.selectNowCancel')}
              </button>
              <button
                type="button"
                onClick={d.handleConfirmSelectWinner}
                className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-black uppercase tracking-wider text-white shadow-lg shadow-emerald-900/20 transition-all hover:bg-emerald-500 active:scale-95"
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

      {/* Кнопка блок-листа */}
      <button
        type="button"
        onClick={() => setShowBlocklistModal(true)}
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/[0.05] px-5 py-2.5 text-xs font-bold uppercase tracking-widest text-rose-400 shadow-xl shadow-rose-950/20 backdrop-blur-md transition-all hover:bg-rose-500/10 hover:border-rose-500/40 active:scale-95"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636" />
        </svg>
        {t('streamerDashboard.blocklist')}
      </button>

      <BlockedUsersModal open={showBlocklistModal} onClose={() => setShowBlocklistModal(false)} />

      {d.showWinnerModal && d.giveawayWinner && (
        <WinnerModal
          winner={d.giveawayWinner}
          showModal={d.showWinnerModal}
          onClose={() => d.setShowWinnerModal(false)}
          winnerStats={d.winnerStats}
          statsForWinnerId={d.statsForWinnerId}
          analyzingBot={d.analyzingBot}
          winnerNotes={d.winnerNotes}
          newNoteText={d.newNoteText}
          setNewNoteText={d.setNewNoteText}
          notesLoading={d.notesLoading}
          wonCount={d.getWonCount(d.giveawayWinner.giveawayId)}
          winnersCount={d.getWinnersCount(d.giveawayWinner.giveawayId)}
          onCheckBot={d.handleCheckBot}
          onReroll={d.handleReroll}
          onBlock={d.handleBlock}
          onAddNote={d.addNote}
          onEndGiveaway={d.handleEnd}
          isEnding={d.isEnding}
        />
      )}
    </div>
  );
};

export default StreamerDashboardPage;
