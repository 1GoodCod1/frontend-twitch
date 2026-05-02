import { useState, useEffect, type SyntheticEvent } from 'react';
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

const OVERLAY_FADE_MS = 400;
const CONTENT_FADE_DELAY_MS = 100;
const CONTENT_FADE_MS = 500;

const StreamerDashboardPage = () => {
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
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-[clamp(0.75rem,0.4rem+1vw,1.25rem)]">
      {showLoadingOverlay && (
        <div
          className={`absolute inset-0 z-10 flex items-center justify-center bg-[#101118]/90 backdrop-blur-sm ease-out ${
            overlayFadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
          style={{ transition: `opacity ${OVERLAY_FADE_MS}ms` }}
          aria-hidden
        >
          <div className="flex flex-col items-center gap-3">
            <div className="relative h-11 w-11 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple shadow-[0_0_24px_rgba(145,70,255,0.35)]" />
            <span className="text-sm text-zinc-500">Загрузка...</span>
          </div>
        </div>
      )}
      <div
        className="mx-auto grid min-h-0 min-w-0 w-full max-w-[1920px] flex-1 grid-cols-1 content-start gap-[clamp(0.75rem,0.4rem+1vw,1.25rem)] overflow-y-auto xl:h-full xl:grid-cols-12 xl:grid-rows-1 xl:content-stretch xl:overflow-hidden"
        style={{
          opacity: d.pageReady ? 1 : 0,
          transition: `opacity ${CONTENT_FADE_MS}ms ease-out ${CONTENT_FADE_DELAY_MS}ms`,
        }}
      >
        {/* Левая колонка: параметры; ниже xl — стек, чтобы при зуме/узком окне не сжимались три колонки */}
        <div
          className={`col-span-full flex min-h-0 min-w-0 max-h-[min(72vh,42rem)] flex-col overflow-hidden xl:col-span-3 xl:max-h-none xl:h-full ${d.pageReady ? 'animate-page-in animate-page-in-delay-1' : ''}`}
        >
          <GiveawayParamsForm
            formData={d.formData}
            setFormData={d.setFormData}
            activeGiveawaysCount={d.activeGiveaways.length}
            onHandleCreate={d.handleCreate}
          />
        </div>

        {/* Центр: активные и история; в стеке — мин. высота и скролл, на xl+ — одна строка грида */}
        <div
          className={`col-span-full flex min-h-[22rem] min-w-0 flex-col gap-4 overflow-y-auto xl:col-span-4 xl:min-h-0 xl:h-full ${d.pageReady ? 'animate-page-in animate-page-in-delay-2' : ''}`}
        >
            <ActiveGiveawaysSection
              activeGiveaways={d.activeGiveaways}
              getParticipantCount={d.getParticipantCount}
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
              onCreateAnother={() => d.handleCreate({ preventDefault: () => {} } as SyntheticEvent)}
            />
          <div className="mt-6 flex min-h-0 flex-1 flex-col gap-3">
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

        {/* Правая панель: чат; в стеке — min-height, на xl+ — высота строки грида */}
        <div
          className={`col-span-full flex w-full min-w-0 min-h-[min(50vh,28rem)] flex-col overflow-hidden xl:col-span-5 xl:min-h-0 xl:h-full ${d.pageReady ? 'animate-page-in animate-page-in-delay-3' : ''}`}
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
            <div className="relative flex h-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.1] bg-zinc-800/45 p-8 shadow-[0_24px_56px_-20px_rgba(0,0,0,0.4)] ring-1 ring-white/[0.06] backdrop-blur-2xl">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(45,212,191,0.1),transparent_55%)]" />
              <p className="relative max-w-sm text-center text-sm leading-relaxed text-zinc-500">
                {d.hasActiveGiveaway
                  ? 'Чат отображается при активном розыгрыше'
                  : 'Запустите розыгрыш слева, чтобы видеть чат'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Подтверждение досрочного выбора победителя (розыгрыш с таймером) */}
      {d.showSelectWinnerConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/55 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-md rounded-2xl border border-white/[0.12] bg-zinc-800/85 p-6 shadow-[0_28px_64px_-20px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.08] backdrop-blur-2xl">
            <h3 className="mb-2 text-lg font-semibold text-amber-300/95">Выбрать победителя сейчас?</h3>
            <p className="mb-6 text-sm leading-relaxed text-zinc-400">
              Розыгрыш запущен с таймером. Вы уверены, что хотите выбрать победителя до истечения времени? Таймер будет прерван, розыгрыш завершится.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={d.dismissSelectWinnerConfirm}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={d.handleConfirmSelectWinner}
                className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
              >
                Выбрать победителя
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Информативная модалка из истории победителей */}
      {d.showWinnerInfoModal && d.infoModalWinner && (
        <WinnerInfoModal winner={d.infoModalWinner} onClose={d.closeWinnerInfo} />
      )}

      {/* Модалка победителя (реролл, ответ, заметки) */}
      {/* Floating-кнопка управления блок-листом стримера */}
      <button
        type="button"
        onClick={() => setShowBlocklistModal(true)}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/[0.08] px-4 py-2 text-xs font-medium text-rose-200 shadow-[0_8px_32px_-8px_rgba(244,63,94,0.4)] backdrop-blur-md transition-colors hover:border-rose-500/45 hover:bg-rose-500/15 hover:text-rose-100"
        aria-label="Открыть блок-лист"
      >
        <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636" />
        </svg>
        Блок-лист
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
