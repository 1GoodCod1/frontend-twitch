import { useState, useEffect, useRef, useCallback, useContext } from 'react';
import { createPortal } from 'react-dom';
import { DashboardNavSlotContext } from '../components/DashboardNavSlot';
import { DashboardLayout, useDashLayout } from '../components/streamer-dashboard/DashboardLayout';
import { DashViewContext, useDashView } from '../components/streamer-dashboard/dashView';
import { DashViewPanel } from '../components/streamer-dashboard/DashViewPanel';
import WinnerInfoModal from '../components/WinnerInfoModal';
import { ConfirmDialog } from '../components/streamer-dashboard/ConfirmDialog';
import { StreamerGridModal } from '../components/streamer-dashboard/StreamerGridModal';
import {
  GiveawayParamsForm,
  ActiveGiveawaysSection,
  WinnerModal,
} from '../components/streamer-dashboard';
import { WinnersPayoutRail } from '../components/streamer-dashboard/WinnersPayoutRail';
import { hudSound } from '../utils/hudSound';
import { PlinkoModal } from '../components/plinko/PlinkoModal';
import { WatchtimeScopeBanner } from '../components/streamer-dashboard/WatchtimeStatusNote';
import { CaseRouletteModal } from '../components/case/CaseRouletteModal';
import { LottoModal } from '../components/lotto/LottoModal';
import { useAuthStore } from '../store/authStore';
import { TicketDrawModal, loadLatestTicketRoll, type TicketRoll } from '../components/ticket/TicketDrawModal';
import { useWinnersStore } from '../store/winnersStore';
import type { Winner } from '../api/winners.api';
import { api } from '../api/axios';
import Chat from '../components/Chat';
import { useStreamerDashboard } from '../hooks/useStreamerDashboard';
import { useTranslation } from 'react-i18next';
import type { BlockId } from '../components/streamer-dashboard/DashboardLayout';

const BLOCK_TITLES: Record<BlockId, string> = {
  giveaways: 'Розыгрыш (A)',
  giveaway2: 'Второй розыгрыш (B)',
  create: 'Новый розыгрыш',
  chat: 'Чат Twitch',
  winners: 'Победители и выводы',
};

type PickMethod = 'instant' | 'grid' | 'plinko' | 'case' | 'ticket' | 'lotto';
const LAST_METHOD_KEY = 'strogo-last-pick-method';

function loadLastMethods(): Record<string, PickMethod> {
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_METHOD_KEY) || '{}') as unknown;
    return raw && typeof raw === 'object' ? (raw as Record<string, PickMethod>) : {};
  } catch {
    return {};
  }
}

/** Пустое место блока в режиме настройки — чтобы его было видно и можно было переставить */
function BlockPlaceholder({ text }: { text: string }) {
  return (
    // Сверху место под шапку перетаскивания (она лежит поверх блока)
    <div className="grid min-h-[120px] place-items-center rounded-[18px] px-4 pb-5 pt-[58px] text-center text-[13px] font-medium text-shade">
      {text}
    </div>
  );
}

const OVERLAY_FADE_MS = 400;
const CONTENT_FADE_DELAY_MS = 100;
const CONTENT_FADE_MS = 500;

const StreamerDashboardPage = () => {
  const { t } = useTranslation();
  const d = useStreamerDashboard();
  const authUser = useAuthStore((s) => s.user);
  const [showLoadingOverlay, setShowLoadingOverlay] = useState(true);
  const navSlot = useContext(DashboardNavSlotContext);
  const [editLayout, setEditLayout] = useState(false);
  /** Список «что показывать» — поверх страницы, чтобы не сжимать блоки */
  const [viewPanelOpen, setViewPanelOpen] = useState(true);
  const editBarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!editLayout || !viewPanelOpen) return;
    const onDown = (e: MouseEvent) => {
      if (editBarRef.current && !editBarRef.current.contains(e.target as Node)) setViewPanelOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [editLayout, viewPanelOpen]);
  const { layout, setLayout, reset: resetLayout, isDefault: layoutIsDefault } = useDashLayout(`stv-dash-layout:${authUser?.id ?? 'me'}`);
  const dashView = useDashView(`stv-dash-view:${authUser?.id ?? 'me'}`);
  /** Второй розыгрыш в своём блоке, если блок не спрятан; иначе — вместе с первым */
  const ownSlotB = !layout.hidden.some((h) => h.id === 'giveaway2');
  useEffect(() => {
    if (!editLayout) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setEditLayout(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editLayout]);
  const [overlayFadingOut, setOverlayFadingOut] = useState(false);
  const [pickStyleById, setPickStyleById] = useState<Record<string, 'instant' | 'grid'>>({});
  const [grid, setGrid] = useState<{ id: string; count: number } | null>(null);
  const [gridPick, setGridPick] = useState<number | null>(null);
  const [gridBusy, setGridBusy] = useState(false);
  const [gridNonce, setGridNonce] = useState(0);
  const gridResult = useRef<'idle' | 'pending' | 'ok' | 'fail'>('idle');
  const gridScanDone = useRef(false);
  /** Plinko: розыгрыш и победитель, который был до броска (новый — тот, что придёт после) */
  const [plinko, setPlinko] = useState<{ id: string; prevWinnerId: string | null; kind: 'plinko' | 'case' | 'lotto' } | null>(null);
  const [ticket, setTicket] = useState<{ id: string } | null>(null);
  const [ticketRolls, setTicketRolls] = useState<TicketRoll[] | null>(null);
  /** Каким способом выбирали в последний раз — реролл открывает его же */
  const [lastMethod, setLastMethod] = useState<Record<string, PickMethod>>(loadLastMethods);
  const rememberMethod = (id: string, method: PickMethod) =>
    setLastMethod((prev) => {
      const next = { ...prev, [id]: method };
      try {
        localStorage.setItem(LAST_METHOD_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  const plinkoOpenRef = useRef(false);
  plinkoOpenRef.current = plinko !== null;
  const plinkoId = plinko?.id;
  const loadPlinkoNames = useCallback(async (): Promise<string[]> => {
    if (!plinkoId) return [];
    const res = await api.get(`/participants/giveaway/${plinkoId}`, { params: { eligible: true } });
    const rows = Array.isArray(res.data) ? (res.data as { twitchUsername?: string }[]) : [];
    return rows.map((r) => r.twitchUsername ?? '');
  }, [plinkoId]);

  useEffect(() => {
    if (!d.pageReady || overlayFadingOut) return;
    setOverlayFadingOut(true);
    const t = setTimeout(() => setShowLoadingOverlay(false), OVERLAY_FADE_MS);
    return () => clearTimeout(t);
  }, [d.pageReady, overlayFadingOut]);

  // Звук победы, когда появляется новый победитель
  const freshWinnerId = d.showWinnerModal ? d.giveawayWinner?.id : undefined;
  useEffect(() => {
    // В Plinko звук победы играет, когда шарик падает в ячейку
    if (freshWinnerId && !plinkoOpenRef.current) hudSound.win();
  }, [freshWinnerId]);

  const finishGrid = () => {
    setGrid(null);
    setGridPick(null);
    setGridBusy(false);
    gridResult.current = 'idle';
    gridScanDone.current = false;
  };

  const beginGridDraw = (giveawayId: string) => {
    setGridPick(0);
    gridResult.current = 'pending';
    gridScanDone.current = false;
    setGridBusy(true);
    void d
      .selectWinner(giveawayId, { quiet: true })
      .then((ok) => {
        gridResult.current = ok ? 'ok' : 'fail';
        if (!ok) {
          setGridPick(null);
          setGridNonce((n) => n + 1);
          setGridBusy(false);
          gridResult.current = 'idle';
          return;
        }
        if (gridScanDone.current) finishGrid();
      })
      .catch(() => {
        setGridPick(null);
        setGridNonce((n) => n + 1);
        setGridBusy(false);
        gridResult.current = 'idle';
      });
  };

  /**
   * Реролл: сервер только снимает победителя, а нового стример выбирает сам
   * тем же способом, что и в прошлый раз — окно открывается, но ничего не запускает.
   */
  const rerollSameWay = async (winnerId: string, reason: NonNullable<Winner['rerollReason']>) => {
    const w = d.giveawayWinner;
    const gid = w?.giveawayId;
    const method = gid ? lastMethod[gid] : undefined;
    const ok = await d.handleReroll(winnerId, reason, { pick: false });
    if (!ok || !gid) return;
    d.setShowWinnerModal(false);
    if (method === 'grid') {
      setGridPick(null);
      setGrid({ id: gid, count: Math.max(1, d.getParticipantLobby(gid).joined) });
    } else if (method === 'plinko' || method === 'case' || method === 'lotto') {
      setPlinko({ id: gid, prevWinnerId: w?.id ?? null, kind: method });
    } else if (method === 'ticket') {
      setTicketRolls(null);
      setTicket({ id: gid });
    }
    // «Сразу» (или способ неизвестен): окно закрыто, стример жмёт «Выбрать» сам
  };

  const renderGiveaways = (slots: number[]) => (
    <ActiveGiveawaysSection
      slots={slots}
      pair={dashView.view.pair}
      activeGiveaways={d.activeGiveaways}
      getParticipantLobby={d.getParticipantLobby}
      getTimerRemaining={d.getTimerRemaining}
      getWonCount={d.getWonCount}
      getWonWinners={d.getWonWinners}
      hiddenStatsWinnerId={d.showWinnerModal ? d.giveawayWinner?.id ?? null : null}
      selectingGiveawayId={d.selectingGiveawayId}
      extendingGiveawayId={d.extendingGiveawayId}
      endingGiveawayId={d.endingGiveawayId}
      deletingGiveawayId={d.deletingGiveawayId}
      onSelectWinner={(id) => {
        rememberMethod(id, 'instant');
        d.requestSelectWinner(id);
      }}
      pickStyleById={pickStyleById}
      onPickStyle={(id, style) => setPickStyleById((prev) => ({ ...prev, [id]: style }))}
      onOpenGrid={(id, count) => {
        rememberMethod(id, 'grid');
        setGridPick(null);
        setGrid({ id, count: Math.max(1, count) });
      }}
      onOpenPlinko={(id) => {
        const current = d.giveawayWinner?.giveawayId === id ? d.giveawayWinner.id : null;
        rememberMethod(id, 'plinko');
        setPlinko({ id, prevWinnerId: current, kind: 'plinko' });
      }}
      onOpenCase={(id) => {
        const current = d.giveawayWinner?.giveawayId === id ? d.giveawayWinner.id : null;
        rememberMethod(id, 'case');
        setPlinko({ id, prevWinnerId: current, kind: 'case' });
      }}
      onOpenLotto={(id) => {
        rememberMethod(id, 'lotto');
        const current = d.giveawayWinner?.giveawayId === id ? d.giveawayWinner.id : null;
        setPlinko({ id, prevWinnerId: current, kind: 'lotto' });
      }}
      onOpenTicket={(id) => {
        rememberMethod(id, 'ticket');
        setTicketRolls(null);
        setTicket({ id });
      }}
      onExtend={d.handleExtend}
      onEndGiveaway={d.handleEndGiveaway}
    />
  );

  return (
    <div className="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden text-haze">
      {showLoadingOverlay && (
        <div
          className={`absolute inset-0 z-50 flex items-center justify-center bg-[var(--hud-bg-solid)] ease-out ${
            overlayFadingOut ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
          style={{ transition: `opacity ${OVERLAY_FADE_MS}ms` }}
          aria-hidden
        >
          <div className="flex w-56 flex-col items-center gap-4">
            <span className="hud-title text-2xl">{t('streamerDashboard.loading')}</span>
            <div className="hud-stripes h-2 w-full opacity-80" />
          </div>
        </div>
      )}

      <div
        className="vl-scroll relative z-10 mx-auto flex min-h-0 w-full max-w-[1760px] flex-1 flex-col overflow-y-auto px-3 py-3 xl:overflow-hidden"
        style={{
          opacity: d.pageReady ? 1 : 0,
          transition: `opacity ${CONTENT_FADE_MS}ms ease-out ${CONTENT_FADE_DELAY_MS}ms`,
        }}
      >
        <div className="mb-3 empty:hidden">
          <WatchtimeScopeBanner />
        </div>
        {navSlot &&
          createPortal(
            <button
              type="button"
              onClick={() => {
                setEditLayout((v) => !v);
                setViewPanelOpen(true);
              }}
              aria-pressed={editLayout}
              title="Настроить вид панели: что показывать, где стоят блоки, размер"
              className={`inline-flex h-9 items-center gap-2 rounded-[10px] px-3 text-[13px] font-bold transition-colors ${
                editLayout ? 'bg-[var(--color-kick)] text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-3)] text-haze hover:text-mist'
              }`}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="3" width="7" height="18" rx="2" />
                <rect x="14" y="3" width="7" height="8" rx="2" />
                <rect x="14" y="15" width="7" height="6" rx="2" />
              </svg>
              {editLayout ? 'Готово' : 'Вид'}
            </button>,
            navSlot,
          )}
        {editLayout && (
          <div ref={editBarRef} className="relative z-40 mb-3">
            <div className="flex flex-wrap items-center gap-2 rounded-[16px] bg-[rgba(var(--stv-accent-rgb),0.1)] px-4 py-2.5">
              <span className="text-[13px] font-bold text-mist">Настройка вида</span>
              <button
                type="button"
                onClick={() => setViewPanelOpen((v) => !v)}
                aria-expanded={viewPanelOpen}
                className={`inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[12px] font-bold transition-colors ${
                  viewPanelOpen ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-3)] text-mist hover:bg-white/[0.1]'
                }`}
              >
                Что показывать
                <span className={`transition-transform ${viewPanelOpen ? 'rotate-180' : ''}`}>▾</span>
              </button>
              <span className="hidden text-[12px] text-haze lg:inline">
                {viewPanelOpen ? 'Отметьте, что видно на панели' : 'Перетаскивайте блоки за шапку, тяните границы между ними'}
              </span>
              <span className="flex-1" />
              {(!layoutIsDefault || !dashView.isDefault) && (
                <button
                  type="button"
                  onClick={() => {
                    resetLayout();
                    dashView.reset();
                  }}
                  className="admin-btn h-8 px-3 text-[12px]"
                >
                  Сбросить всё
                </button>
              )}
              <button type="button" onClick={() => setEditLayout(false)} className="hud-btn h-8 px-4 text-[12px]">
                Готово
              </button>
            </div>
            {viewPanelOpen && (
              <div className="vl-scroll absolute inset-x-0 top-full mt-2 max-h-[calc(100vh-170px)] overflow-y-auto rounded-[16px] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]">
            <DashViewPanel
              layout={layout}
              setLayout={setLayout}
              titles={BLOCK_TITLES}
              view={dashView.view}
              toggle={dashView.toggle}
              setCompact={dashView.setCompact}
              setPair={dashView.setPair}
              canDrag={typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches}
            />
              </div>
            )}
          </div>
        )}
        <DashViewContext.Provider value={dashView.view}>
        <DashboardLayout
          layout={layout}
          setLayout={setLayout}
          editing={editLayout}
          blocks={{
            giveaways: {
              title: BLOCK_TITLES.giveaways,
              empty: d.activeGiveaways.length === 0,
              placeholder: <BlockPlaceholder text="Здесь будет идущий розыгрыш" />,
              node: renderGiveaways(ownSlotB ? [0] : [0, 1]),
            },
            giveaway2: {
              title: BLOCK_TITLES.giveaway2,
              // Спрятан — B рисует блок A, здесь не монтируем второй раз (иначе звуки и таймер задвоятся)
              empty: !ownSlotB || d.activeGiveaways.length < 2,
              placeholder: <BlockPlaceholder text="Второй розыгрыш появится здесь, когда запустите его" />,
              node: ownSlotB && d.activeGiveaways.length > 1 ? renderGiveaways([1]) : null,
            },
            create: {
              title: BLOCK_TITLES.create,
              node: (
                  <GiveawayParamsForm
                    formData={d.formData}
                    setFormData={d.setFormData}
                    activeGiveawaysCount={d.activeGiveaways.length}
                    onHandleCreate={d.handleCreate}
                  />
              ),
            },
            chat: {
              title: BLOCK_TITLES.chat,
              mobileMin: 416,
              minHeight: 320,
              node: (
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <Chat
                    unifiedChat
                    isActive={d.hasActiveGiveaway}
                    isRestarting={d.isRestarting}
                    entryMode={d.entryMode}
                    keyword={d.keyword}
                    cooldownHours={
                      d.activeGiveaways.find((g) => g.rules?.cooldownHours)?.rules?.cooldownHours ?? d.formData.rules?.cooldownHours ?? null
                    }
                    cooldownWinners={d.endedWinners.map((w) => ({ username: w.twitchUsername, wonAt: w.wonAt }))}
                    slotOf={(id) => {
                      if (d.activeGiveaways.length < 2) return '';
                      const i = d.activeGiveaways.findIndex((g) => g.id === id);
                      return i === 0 ? 'A' : i === 1 ? 'B' : '';
                    }}
                  />
                </div>
              ),
            },
            winners: {
              title: BLOCK_TITLES.winners,
              mobileMin: 512,
              minHeight: 320,
              node: (
                <div className="flex min-h-0 min-w-0 flex-1 flex-col">
                  <WinnersPayoutRail
                    winners={d.endedWinners}
                    loading={d.winnersLoading}
                    onOpenWinner={d.openWinnerInfo}
                  />
                </div>
              ),
            },
          }}
        />
        </DashViewContext.Provider>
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4">
          <div className="hud-panel w-full max-w-md bg-[var(--hud-bg-solid)] p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)]">
            <div className="flex items-center gap-3">
              <span className="hud-stripes h-5 w-8" aria-hidden />
              <span className="hud-title text-xl">{t('streamerDashboard.selectNowTitle')}</span>
            </div>
            <p className="mt-5 text-sm leading-relaxed text-haze">{t('streamerDashboard.selectNowBody')}</p>
            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  d.dismissSelectWinnerConfirm();
                  setGridPick(null);
                  gridResult.current = 'idle';
                  gridScanDone.current = false;
                }}
                className="hud-btn hud-btn-ghost h-11 px-5 text-[15px]"
              >
                {t('streamerDashboard.selectNowCancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (grid) {
                    const id = grid.id;
                    d.dismissSelectWinnerConfirm();
                    beginGridDraw(id);
                    return;
                  }
                  void d.handleConfirmSelectWinner();
                }}
                className="hud-btn h-11 px-6 text-[15px]"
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

      {plinko && (() => {
        const g = d.activeGiveaways.find((x) => x.id === plinko.id);
        const w = d.giveawayWinner;
        const fresh = w && w.giveawayId === plinko.id && w.id !== plinko.prevWinnerId ? w.twitchUsername : null;
        const timerRunning = !!g?.endedAt && new Date(g.endedAt).getTime() > Date.now();
        return (
          plinko.kind === 'lotto' ? (
            <LottoModal
              title={g?.title}
              giveawayId={plinko.id}
              channel={g?.streamer?.twitchChannelName || authUser?.twitchChannelName || authUser?.twitchUsername}
              winnerNicks={fresh ? [fresh] : null}
              loadNames={loadPlinkoNames}
              total={d.getParticipantLobby(plinko.id).eligible || d.getParticipantLobby(plinko.id).joined}
              timerRunning={timerRunning}
              doneLabel={t('hud.plinkoOpen')}
              onDrop={() => d.selectWinner(plinko.id, { quiet: true })}
              onDone={() => setPlinko(null)}
              onClose={() => setPlinko(null)}
            />
          ) : plinko.kind === 'case' ? (
            <CaseRouletteModal
              title={g?.title}
              giveawayId={plinko.id}
              winnerNicks={fresh ? [fresh] : null}
              loadNames={loadPlinkoNames}
              total={d.getParticipantLobby(plinko.id).eligible || d.getParticipantLobby(plinko.id).joined}
              timerRunning={timerRunning}
              doneLabel={t('hud.plinkoOpen')}
              onDrop={() => d.selectWinner(plinko.id, { quiet: true })}
              onDone={() => setPlinko(null)}
              onClose={() => setPlinko(null)}
            />
          ) : (
          <PlinkoModal
            title={g?.title}
            winnerNicks={fresh ? [fresh] : null}
            loadNames={loadPlinkoNames}
            total={d.getParticipantLobby(plinko.id).joined}
            timerRunning={timerRunning}
            doneLabel={t('hud.plinkoOpen')}
            onDrop={() => d.selectWinner(plinko.id, { quiet: true })}
            onDone={() => setPlinko(null)}
            onClose={() => setPlinko(null)}
          />
          )
        );
      })()}

      {ticket && (() => {
        const g = d.activeGiveaways.find((x) => x.id === ticket.id);
        const lobby = d.getParticipantLobby(ticket.id);
        const timerRunning = !!g?.endedAt && new Date(g.endedAt).getTime() > Date.now();
        return (
          <TicketDrawModal
            title={g?.title}
            rolls={ticketRolls}
            totalHint={Math.max(1, lobby.eligible || lobby.joined)}
            timerRunning={timerRunning}
            doneLabel={t('hud.plinkoOpen')}
            onDrop={async () => {
              const startedAt = Date.now();
              const ok = await d.selectWinner(ticket.id, { quiet: true });
              if (!ok) return false;
              const name = useWinnersStore.getState().giveawayWinner?.twitchUsername ?? '';
              const roll = await loadLatestTicketRoll(ticket.id, name, startedAt);
              if (roll) setTicketRolls([roll]);
              else {
                setTicketRolls([{
                  winningTicket: 0,
                  totalTickets: Math.max(1, lobby.eligible || lobby.joined),
                  winnerUsername: name,
                }]);
              }
              return true;
            }}
            onDone={() => {
              setTicket(null);
              setTicketRolls(null);
            }}
            onClose={() => {
              setTicket(null);
              setTicketRolls(null);
            }}
          />
        );
      })()}

      {grid && (
        <StreamerGridModal
          key={gridNonce}
          giveawayId={grid.id}
          count={grid.count}
          picked={gridPick}
          busy={gridBusy}
          onClose={() => {
            if (gridBusy) return;
            setGrid(null);
            setGridPick(null);
          }}
          onPick={() => {
            if (gridBusy) return;
            const current = d.activeGiveaways.find((g) => g.id === grid.id);
            const timerRunning = !!current?.endedAt && new Date(current.endedAt).getTime() > Date.now();
            if (timerRunning) {
              d.promptEarlySelect(grid.id);
              return;
            }
            beginGridDraw(grid.id);
          }}
          onScanDone={() => {
            gridScanDone.current = true;
            if (gridResult.current === 'ok') finishGrid();
          }}
        />
      )}

      {d.showWinnerModal && d.giveawayWinner && plinko === null && ticket === null && gridPick === null && (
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
          onReroll={(id, reason) => void rerollSameWay(id, reason)}
          onBlock={d.handleBlock}
          onAddNote={d.addNote}
          priorWin={d.getPriorWin(d.giveawayWinner)}
        />
      )}
    </div>
  );
};

export default StreamerDashboardPage;
