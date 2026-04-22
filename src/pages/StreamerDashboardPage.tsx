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
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden p-4">
      {showLoadingOverlay && (
        <div
          className={`absolute inset-0 z-10 flex items-center justify-center bg-[#08080c]/85 backdrop-blur-[2px] ease-out ${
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
        className="mx-auto grid h-full min-h-0 w-full max-w-[1920px] grid-cols-12 grid-rows-[minmax(0,1fr)] gap-4 flex-1"
        style={{
          opacity: d.pageReady ? 1 : 0,
          transition: `opacity ${CONTENT_FADE_MS}ms ease-out ${CONTENT_FADE_DELAY_MS}ms`,
        }}
      >
        {/* Левая колонка: статус стрима + параметры */}
        <div
          className={`col-span-3 flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto ${d.pageReady ? 'animate-page-in animate-page-in-delay-1' : ''}`}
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
          className={`col-span-4 flex min-h-0 min-w-0 flex-col gap-4 overflow-y-auto ${d.pageReady ? 'animate-page-in animate-page-in-delay-2' : ''}`}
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

        {/* Правая панель: чат Twitch (для выбранного активного розыгрыша) */}
        <div
          className={`col-span-5 flex h-full min-h-0 min-w-0 flex-col overflow-hidden ${d.pageReady ? 'animate-page-in animate-page-in-delay-3' : ''}`}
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
            <div className="relative flex h-full items-center justify-center overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900/40 p-8 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.04] backdrop-blur-xl">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(16,185,129,0.12),transparent_55%)]" />
              <p className="relative max-w-sm text-center text-sm leading-relaxed text-zinc-400">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl border border-white/[0.1] bg-zinc-900/90 p-6 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.06] backdrop-blur-xl">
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
