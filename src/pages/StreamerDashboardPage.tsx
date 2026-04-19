import { useState, useEffect } from 'react';
import Chat from '../components/Chat';
import WinnerInfoModal from '../components/WinnerInfoModal';
import {
  StreamerStatusCard,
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

  useEffect(() => {
    if (!d.pageReady || overlayFadingOut) return;
    setOverlayFadingOut(true);
    const t = setTimeout(() => setShowLoadingOverlay(false), OVERLAY_FADE_MS);
    return () => clearTimeout(t);
  }, [d.pageReady, overlayFadingOut]);

  const streamerDisplayName =
    d.authUser?.displayName ||
    d.authUser?.twitchChannelName ||
    d.streamerFromGiveaway?.twitchChannelName ||
    'Стример';

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-gradient-to-br from-panel via-panel to-accent/5 p-4 overflow-hidden relative">
      {/* Оверлей плавно исчезает (opacity 0), затем убирается из DOM */}
      {showLoadingOverlay && (
        <div
          className={`absolute inset-0 z-10 flex items-center justify-center bg-gradient-to-br from-panel/95 via-panel/90 to-accent/10 backdrop-blur-[2px] ease-out ${
            overlayFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          style={{ transition: `opacity ${OVERLAY_FADE_MS}ms` }}
          aria-hidden
        >
          <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-2 border-accent/40 border-t-accent rounded-full animate-spin" />
            <span className="text-sm text-zinc-500">Загрузка...</span>
          </div>
        </div>
      )}
      <div
        className="grid grid-cols-12 grid-rows-[minmax(0,1fr)] gap-4 flex-1 min-h-0 max-w-[1920px] mx-auto w-full"
        style={{
          opacity: d.pageReady ? 1 : 0,
          transition: `opacity ${CONTENT_FADE_MS}ms ease-out ${CONTENT_FADE_DELAY_MS}ms`,
        }}
      >
        {/* Левая колонка: статус стрима + параметры */}
        <div
          className={`col-span-3 flex flex-col gap-4 min-h-0 overflow-y-auto ${d.pageReady ? 'animate-page-in animate-page-in-delay-1' : ''}`}
        >
          <StreamerStatusCard
            streamerChannelId={d.streamerChannelId ?? null}
            streamerAvatarUrl={d.streamerAvatarUrl ?? null}
            streamerLive={d.streamerLive}
            streamerDisplayName={streamerDisplayName}
          />
          <GiveawayParamsForm
            formData={d.formData}
            setFormData={d.setFormData}
            activeGiveawaysCount={d.activeGiveaways.length}
            onHandleCreate={d.handleCreate}
          />
        </div>

        {/* Центр: активные розыгрыши, под ними в один ряд — история розыгрышей и история победителей */}
        <div
          className={`col-span-4 flex flex-col gap-4 min-h-0 overflow-y-auto ${d.pageReady ? 'animate-page-in animate-page-in-delay-2' : ''}`}
        >
          <ActiveGiveawaysSection
            activeGiveaways={d.activeGiveaways}
            getParticipantCount={d.getParticipantCount}
            getTimerRemaining={d.getTimerRemaining}
            hasWinnerForGiveaway={d.hasWinnerForGiveaway}
            isExtending={d.isExtending}
            isEnding={d.isEnding}
            canCreateAnother={d.canCreateAnother}
            onSelectWinner={d.requestSelectWinner}
            onExtend={d.handleExtend}
            onEndGiveaway={d.handleEndGiveaway}
            onCreateAnother={() => d.handleCreate({ preventDefault: () => {} } as React.FormEvent)}
          />
          <div className="grid grid-cols-2 gap-4 flex-1 min-h-0 content-stretch mt-6">
            <GiveawayHistorySection endedGiveaways={d.endedGiveaways} />
            <WinnersHistoryPanel
              winnersLoading={d.winnersLoading}
              recentWinners={d.recentWinners}
              endedWinners={d.endedWinners}
              onSelectWinner={d.openWinnerInfo}
            />
          </div>
        </div>

        {/* Правая панель: чат Twitch (для выбранного активного розыгрыша) */}
        <div
          className={`col-span-5 flex flex-col min-h-0 overflow-y-auto ${d.pageReady ? 'animate-page-in animate-page-in-delay-3' : ''}`}
        >
          {d.activeGiveaways.length > 0 || d.isRestarting || d.giveawayWinner ? (
            <Chat
              unifiedChat
              isActive={d.activeGiveaways.some((g) => g.status === 'ACTIVE') || d.isRestarting}
              entryMode={d.entryMode}
              keyword={d.keyword}
              isRestarting={d.isRestarting}
            />
          ) : (
            <div className="relative overflow-hidden h-full rounded-xl border border-emerald-800/50 bg-gradient-to-br from-emerald-500/5 via-panel-elevated to-panel-elevated flex items-center justify-center p-8">
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
              <p className="relative text-zinc-500 text-sm text-center">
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
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="relative max-w-md w-full rounded-2xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 via-panel-elevated to-panel-elevated p-6 shadow-2xl">
            <h3 className="text-lg font-semibold text-amber-400/90 mb-2">Выбрать победителя сейчас?</h3>
            <p className="text-sm text-zinc-300 mb-6">
              Розыгрыш запущен с таймером. Вы уверены, что хотите выбрать победителя до истечения времени? Таймер будет прерван, розыгрыш завершится.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={d.dismissSelectWinnerConfirm}
                className="px-4 py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={d.handleConfirmSelectWinner}
                className="px-4 py-2.5 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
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
          onCheckBot={d.handleCheckBot}
          onReroll={d.handleReroll}
          onAddNote={d.addNote}
        />
      )}
    </div>
  );
};

export default StreamerDashboardPage;
