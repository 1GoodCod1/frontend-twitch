import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import type { PublicParticipant } from '../../hooks/usePublicGiveawaySocket';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import { PublicWinnerDialog } from './PublicWinnerDialog';
import { TrophyIcon } from './PublicGiveawayIcons';
import WinnerModalTimer from '../WinnerModalTimer';

interface TournamentDrawModalProps {
  giveawayId?: string;
  participants: PublicParticipant[];
  winners: PublicGiveawayWinner[] | null;
  drawState: PublicGiveawayDrawState | null;
  busy: boolean;
  onPick: () => void;
  onClose: () => void;
}

interface Contender {
  id: string;
  username: string;
  seed: number;
}

interface Match {
  id: string;
  p1: Contender;
  p2: Contender;
  winner: Contender;
  score1: number;
  score2: number;
}

export function TournamentDrawModal({
  giveawayId,
  participants,
  winners,
  drawState,
  busy,
  onPick,
  onClose,
}: TournamentDrawModalProps) {
  const { t } = useTranslation();
  const [draftDone, setDraftDone] = useState(false);
  const [draftCount, setDraftCount] = useState(0);

  // Хранилище завершенных матчей (id матча -> true)
  const [completedMatches, setCompletedMatches] = useState<Record<string, boolean>>({});
  // Текущий играющий матч
  const [currentMatchId, setCurrentMatchId] = useState<string | null>(null);

  const isFastForward = false;
  const [isMinimized, setIsMinimized] = useState(false);
  const pickTriggered = useRef(false);

  // Официальный серверный победитель
  const primaryWinner = winners?.[0];
  const serverWinnerName = primaryWinner?.username || drawState?.winners?.[0]?.username;

  // Автоматический запрос розыгрыша на сервере при открытии
  useEffect(() => {
    if (!pickTriggered.current && !serverWinnerName && !busy) {
      pickTriggered.current = true;
      onPick();
    }
  }, [serverWinnerName, busy, onPick]);

  // 16 претендентов (или 8/4/2)
  const contenders = useMemo<Contender[]>(() => {
    const list = [...participants];
    const total = list.length;
    const targetCount = total >= 16 ? 16 : total >= 8 ? 8 : total >= 4 ? 4 : 2;

    const shuffled = list
      .map((p) => ({ p, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map((item) => item.p);

    let selectedNames: string[] = [];
    if (serverWinnerName) {
      selectedNames.push(serverWinnerName);
    }

    for (const p of shuffled) {
      if (selectedNames.length >= targetCount) break;
      if (!selectedNames.includes(p.username)) {
        selectedNames.push(p.username);
      }
    }

    while (selectedNames.length < targetCount) {
      selectedNames.push(`player_${selectedNames.length + 1}`);
    }

    selectedNames = selectedNames.sort(() => Math.random() - 0.5);

    return selectedNames.map((name, i) => ({
      id: `c-${i}-${name}`,
      username: name,
      seed: i + 1,
    }));
  }, [participants.length, serverWinnerName]);

  // Генерация турнирного дерева (CS2 Major Playoff)
  // Победитель матча ВСЕГДА получает 13 очков!
  const tournamentTree = useMemo(() => {
    if (contenders.length < 2) return null;

    const count = contenders.length;
    const targetWinner = serverWinnerName || contenders[0].username;

    const resolveWinner = (c1: Contender, c2: Contender): { winner: Contender; s1: number; s2: number } => {
      const isC1Target = c1.username.toLowerCase() === targetWinner.toLowerCase();
      const isC2Target = c2.username.toLowerCase() === targetWinner.toLowerCase();

      let c1Wins = false;
      if (isC1Target) c1Wins = true;
      else if (isC2Target) c1Wins = false;
      else c1Wins = Math.random() > 0.5;

      // В CS2 максимальный выигрышный раунд в основное время — строго 13!
      const winScore = 13;
      const loseScores = [4, 6, 7, 8, 9, 10, 11];
      const loseScore = loseScores[Math.floor(Math.random() * loseScores.length)];

      return {
        winner: c1Wins ? c1 : c2,
        s1: c1Wins ? winScore : loseScore,
        s2: c1Wins ? loseScore : winScore,
      };
    };

    // 1/8 финала: 8 матчей (4 слева, 4 справа)
    const ro16: Match[] = [];
    if (count === 16) {
      for (let i = 0; i < 8; i++) {
        const p1 = contenders[i * 2];
        const p2 = contenders[i * 2 + 1];
        const res = resolveWinner(p1, p2);
        ro16.push({
          id: `ro16-${i}`,
          p1,
          p2,
          winner: res.winner,
          score1: res.s1,
          score2: res.s2,
        });
      }
    }

    // 1/4 финала: 4 матча (2 слева, 2 справа)
    const qfPool = count === 16 ? ro16.map((m) => m.winner) : contenders.slice(0, 8);
    const qf: Match[] = [];
    for (let i = 0; i < 4; i++) {
      const p1 = qfPool[i * 2] || contenders[0];
      const p2 = qfPool[i * 2 + 1] || contenders[1];
      const res = resolveWinner(p1, p2);
      qf.push({
        id: `qf-${i}`,
        p1,
        p2,
        winner: res.winner,
        score1: res.s1,
        score2: res.s2,
      });
    }

    // 1/2 финала: 2 матча (1 слева, 1 справа)
    const sfPool = qf.map((m) => m.winner);
    const sf: Match[] = [];
    for (let i = 0; i < 2; i++) {
      const p1 = sfPool[i * 2] || contenders[0];
      const p2 = sfPool[i * 2 + 1] || contenders[1];
      const res = resolveWinner(p1, p2);
      sf.push({
        id: `sf-${i}`,
        p1,
        p2,
        winner: res.winner,
        score1: res.s1,
        score2: res.s2,
      });
    }

    // Гранд-финал: 1 матч в центре
    const finalP1 = sf[0].winner;
    const finalP2 = sf[1].winner;
    const finalRes = resolveWinner(finalP1, finalP2);
    const finalMatch: Match = {
      id: 'final-0',
      p1: finalP1,
      p2: finalP2,
      winner: finalRes.winner,
      score1: finalRes.s1,
      score2: finalRes.s2,
    };

    return {
      ro16,
      qf,
      sf,
      final: finalMatch,
      champion: finalMatch.winner,
    };
  }, [contenders, serverWinnerName]);

  // Анимация жеребьевки
  useEffect(() => {
    if (draftDone) return;
    const total = contenders.length;
    const interval = setInterval(() => {
      setDraftCount((c) => {
        if (c >= total) {
          clearInterval(interval);
          setTimeout(() => setDraftDone(true), 350);
          return c;
        }
        return c + 1;
      });
    }, 70);
    return () => clearInterval(interval);
  }, [draftDone, contenders.length]);

  // Очередь матчей для поочередного (несинхронного) воспроизведения
  const matchQueue = useMemo(() => {
    if (!tournamentTree) return [];
    const q: string[] = [];
    // 1/8 финала: чередуем левые и правые пары
    if (tournamentTree.ro16.length === 8) {
      q.push('ro16-0', 'ro16-1'); // питают QF-0 (слева вверху)
      q.push('ro16-4', 'ro16-5'); // питают QF-2 (справа вверху)
      q.push('ro16-2', 'ro16-3'); // питают QF-1 (слева внизу)
      q.push('ro16-6', 'ro16-7'); // питают QF-3 (справа внизу)
    }
    // 1/4 финала
    q.push('qf-0', 'qf-1'); // питают SF-0 (слева)
    q.push('qf-2', 'qf-3'); // питают SF-1 (справа)
    // Полуфиналы
    q.push('sf-0', 'sf-1'); // питают Гранд-финал
    // Гранд-финал
    q.push('final-0');
    return q;
  }, [tournamentTree]);

  // Пошаговый запуск матчей
  useEffect(() => {
    if (!draftDone || !matchQueue.length) return;

    // Находим первый матч из очереди, который еще не завершен
    const nextMatchId = matchQueue.find((id) => !completedMatches[id]);
    if (!nextMatchId) {
      // Все матчи сыграны!
      setCurrentMatchId(null);
      return;
    }

    setCurrentMatchId(nextMatchId);

    const matchDuration = isFastForward ? 80 : 750;
    const timer = setTimeout(() => {
      setCompletedMatches((prev) => ({ ...prev, [nextMatchId]: true }));
    }, matchDuration);

    return () => clearTimeout(timer);
  }, [draftDone, matchQueue, completedMatches, isFastForward]);



  const isTournamentFinished = completedMatches['final-0'] === true;

  const wonAtIso = drawState ? new Date(drawState.wonAt).toISOString() : null;
  const respondedAtIso = drawState?.respondedAt ? new Date(drawState.respondedAt).toISOString() : null;

  return (
    <div className="vl fixed inset-0 z-[100] flex flex-col bg-[#090b0f] select-none overflow-hidden font-sans">
      {/* Шапка — только кнопка закрытия */}
      <div className="relative z-10 flex h-10 shrink-0 items-center justify-end border-b border-mist/[0.08] bg-[#0d1017] px-4">
        <button
          type="button"
          onClick={onClose}
          className="grid h-8 w-8 place-items-center rounded-lg text-shade transition-colors hover:bg-mist/[0.08] hover:text-mist"
          aria-label={t('common.close')}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Полноэкранная сетка */}
      <div className="relative flex flex-1 min-h-0 flex-col justify-center overflow-x-auto overflow-y-hidden px-4 py-2 sm:px-6">
        {/* Жеребьёвка (Draft Phase) */}
        {!draftDone && (
          <div className="flex flex-1 flex-col items-center justify-center gap-5">
            <div className="text-center">
              <h3 className="vl-display text-2xl font-bold text-mist sm:text-3xl">
                Жеребьёвка участников
              </h3>
              <p className="mt-1 font-num text-xs text-shade uppercase tracking-widest">
                Отобрано {draftCount} из {contenders.length}
              </p>
            </div>

            <div className="grid w-full max-w-4xl grid-cols-2 gap-2.5 sm:grid-cols-4">
              {contenders.map((c, i) => {
                const isLocked = i < draftCount;
                return (
                  <div
                    key={c.id}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 transition-all duration-200 ${
                      isLocked
                        ? 'border-peach/50 bg-peach/10 shadow-[0_0_14px_-4px_rgba(59,130,246,0.35)]'
                        : 'border-mist/[0.06] bg-veil/30 opacity-30'
                    }`}
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg font-num text-xs font-bold text-dusk"
                      style={avatarStyle(c.username)}
                    >
                      {isLocked ? initialOf(c.username) : '?'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="font-num text-[10px] font-semibold text-shade">#{i + 1}</span>
                      <p className="truncate text-xs font-bold text-mist">
                        {isLocked ? c.username : '...'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Сетка турнира с соединительными линиями */}
        {draftDone && tournamentTree && (
          <div className="flex h-full w-full min-w-[960px] items-center justify-between">
            {/* ЛЕВОЕ КРЫЛО (1/8 -> Линии -> 1/4 -> Линии -> 1/2 -> Линия) */}
            <div className="flex flex-1 h-full items-center justify-between">
              {/* 1/8 финала: 4 матча */}
              {tournamentTree.ro16.length > 0 && (
                <div className="flex flex-col justify-around h-full flex-1 max-w-[190px]">
                  {tournamentTree.ro16.slice(0, 4).map((m) => (
                    <CSMatchCard
                      key={m.id}
                      match={m}
                      isCompleted={completedMatches[m.id]}
                      isCurrent={currentMatchId === m.id}
                    />
                  ))}
                </div>
              )}

              {/* Соединительные линии: 1/8 -> 1/4 (2 вилки) */}
              {tournamentTree.ro16.length > 0 && (
                <div className="flex flex-col justify-around h-full">
                  <div className="h-[46%] flex items-center">
                    <ForkConnector
                      direction="ltr"
                      topWon={completedMatches['ro16-0'] && tournamentTree.ro16[0].winner.id === tournamentTree.ro16[0].p1.id}
                      bottomWon={completedMatches['ro16-1'] && tournamentTree.ro16[1].winner.id === tournamentTree.ro16[1].p2.id}
                      isResolved={completedMatches['ro16-0'] && completedMatches['ro16-1']}
                    />
                  </div>
                  <div className="h-[46%] flex items-center">
                    <ForkConnector
                      direction="ltr"
                      topWon={completedMatches['ro16-2'] && tournamentTree.ro16[2].winner.id === tournamentTree.ro16[2].p1.id}
                      bottomWon={completedMatches['ro16-3'] && tournamentTree.ro16[3].winner.id === tournamentTree.ro16[3].p2.id}
                      isResolved={completedMatches['ro16-2'] && completedMatches['ro16-3']}
                    />
                  </div>
                </div>
              )}

              {/* 1/4 финала: 2 матча */}
              <div className="flex flex-col justify-around h-full py-6 flex-1 max-w-[190px]">
                {/* QF-0 ждет победителей ro16-0 и ro16-1 */}
                <CSMatchCard
                  match={tournamentTree.qf[0]}
                  p1Ready={completedMatches['ro16-0']}
                  p2Ready={completedMatches['ro16-1']}
                  isCompleted={completedMatches['qf-0']}
                  isCurrent={currentMatchId === 'qf-0'}
                />
                {/* QF-1 ждет победителей ro16-2 и ro16-3 */}
                <CSMatchCard
                  match={tournamentTree.qf[1]}
                  p1Ready={completedMatches['ro16-2']}
                  p2Ready={completedMatches['ro16-3']}
                  isCompleted={completedMatches['qf-1']}
                  isCurrent={currentMatchId === 'qf-1'}
                />
              </div>

              {/* Соединительные линии: 1/4 -> 1/2 (1 большая вилка) */}
              <div className="flex flex-col justify-center h-full">
                <div className="h-[75%] flex items-center">
                  <ForkConnector
                    direction="ltr"
                    topWon={completedMatches['qf-0']}
                    bottomWon={completedMatches['qf-1']}
                    isResolved={completedMatches['qf-0'] && completedMatches['qf-1']}
                  />
                </div>
              </div>

              {/* Полуфинал: 1 матч */}
              <div className="flex flex-col justify-center h-full flex-1 max-w-[190px]">
                <CSMatchCard
                  match={tournamentTree.sf[0]}
                  p1Ready={completedMatches['qf-0']}
                  p2Ready={completedMatches['qf-1']}
                  isCompleted={completedMatches['sf-0']}
                  isCurrent={currentMatchId === 'sf-0'}
                />
              </div>

              {/* Линия: 1/2 -> Финал */}
              <StraightConnector direction="ltr" isWon={completedMatches['sf-0']} />
            </div>

            {/* ЦЕНТР: КУБОК И ГРАНД-ФИНАЛ */}
            <div className="flex flex-col items-center justify-center px-4 py-2 min-w-[220px] max-w-[250px] shrink-0">
              <div className="relative mb-3">
                <span className="absolute inset-0 rounded-full bg-amber-400/25 blur-2xl animate-pulse" />
                <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-400/25 to-amber-950/40 text-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.3)]">
                  <TrophyIcon className="h-8 w-8" />
                </div>
              </div>

              <span className="mb-2 font-num text-[11px] font-black uppercase tracking-[0.25em] text-amber-400">
                GRAND FINAL
              </span>

              <div className="w-full">
                <CSMatchCard
                  match={tournamentTree.final}
                  p1Ready={completedMatches['sf-0']}
                  p2Ready={completedMatches['sf-1']}
                  isCompleted={completedMatches['final-0']}
                  isCurrent={currentMatchId === 'final-0'}
                  isGrandFinal
                />
              </div>
            </div>

            {/* ПРАВОЕ КРЫЛО (Линия <- 1/2 <- Линии <- 1/4 <- Линии <- 1/8) */}
            <div className="flex flex-1 h-full items-center justify-between">
              {/* Линия: Финал <- 1/2 */}
              <StraightConnector direction="rtl" isWon={completedMatches['sf-1']} />

              {/* Полуфинал: 1 матч */}
              <div className="flex flex-col justify-center h-full flex-1 max-w-[190px]">
                <CSMatchCard
                  match={tournamentTree.sf[1]}
                  p1Ready={completedMatches['qf-2']}
                  p2Ready={completedMatches['qf-3']}
                  isCompleted={completedMatches['sf-1']}
                  isCurrent={currentMatchId === 'sf-1'}
                />
              </div>

              {/* Соединительные линии: 1/2 <- 1/4 (1 большая вилка) */}
              <div className="flex flex-col justify-center h-full">
                <div className="h-[75%] flex items-center">
                  <ForkConnector
                    direction="rtl"
                    topWon={completedMatches['qf-2']}
                    bottomWon={completedMatches['qf-3']}
                    isResolved={completedMatches['qf-2'] && completedMatches['qf-3']}
                  />
                </div>
              </div>

              {/* 1/4 финала: 2 матча */}
              <div className="flex flex-col justify-around h-full py-6 flex-1 max-w-[190px]">
                <CSMatchCard
                  match={tournamentTree.qf[2]}
                  p1Ready={completedMatches['ro16-4']}
                  p2Ready={completedMatches['ro16-5']}
                  isCompleted={completedMatches['qf-2']}
                  isCurrent={currentMatchId === 'qf-2'}
                />
                <CSMatchCard
                  match={tournamentTree.qf[3]}
                  p1Ready={completedMatches['ro16-6']}
                  p2Ready={completedMatches['ro16-7']}
                  isCompleted={completedMatches['qf-3']}
                  isCurrent={currentMatchId === 'qf-3'}
                />
              </div>

              {/* Соединительные линии: 1/4 <- 1/8 (2 вилки) */}
              {tournamentTree.ro16.length > 0 && (
                <div className="flex flex-col justify-around h-full">
                  <div className="h-[46%] flex items-center">
                    <ForkConnector
                      direction="rtl"
                      topWon={completedMatches['ro16-4'] && tournamentTree.ro16[4].winner.id === tournamentTree.ro16[4].p1.id}
                      bottomWon={completedMatches['ro16-5'] && tournamentTree.ro16[5].winner.id === tournamentTree.ro16[5].p2.id}
                      isResolved={completedMatches['ro16-4'] && completedMatches['ro16-5']}
                    />
                  </div>
                  <div className="h-[46%] flex items-center">
                    <ForkConnector
                      direction="rtl"
                      topWon={completedMatches['ro16-6'] && tournamentTree.ro16[6].winner.id === tournamentTree.ro16[6].p1.id}
                      bottomWon={completedMatches['ro16-7'] && tournamentTree.ro16[7].winner.id === tournamentTree.ro16[7].p2.id}
                      isResolved={completedMatches['ro16-6'] && completedMatches['ro16-7']}
                    />
                  </div>
                </div>
              )}

              {/* 1/8 финала: 4 матча */}
              {tournamentTree.ro16.length > 0 && (
                <div className="flex flex-col justify-around h-full flex-1 max-w-[190px]">
                  {tournamentTree.ro16.slice(4, 8).map((m) => (
                    <CSMatchCard
                      key={m.id}
                      match={m}
                      isCompleted={completedMatches[m.id]}
                      isCurrent={currentMatchId === m.id}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Оверлей и модалка победителя (точно такой же готовый диалог, как в сетке и быстром режиме!) */}
      {isTournamentFinished && !isMinimized && (
        <div
          className="absolute inset-0 z-30 bg-black/65 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsMinimized(true)}
          title="Нажмите, чтобы посмотреть сетку"
        />
      )}

      {isTournamentFinished && !isMinimized && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-4 sm:p-6">
          <PublicWinnerDialog
            giveawayId={giveawayId}
            winners={winners}
            drawState={drawState}
            busy={busy}
            onReroll={onPick}
            onClose={onClose}
            onToggleGrid={() => setIsMinimized(true)}
          />
        </div>
      )}

      {/* Свёрнутая плашка победителя внизу экрана при клике «Смотреть сетку» */}
      {isTournamentFinished && isMinimized && primaryWinner && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div
            onClick={() => setIsMinimized(false)}
            className="pubg-pop pointer-events-auto flex cursor-pointer items-center gap-3.5 rounded-2xl border border-mist/[0.15] bg-[#14131b]/95 px-5 py-3 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.85)] backdrop-blur-xl transition-transform hover:scale-105"
          >
            <div className="relative">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-num text-base font-bold text-dusk"
                style={avatarStyle(primaryWinner.username)}
              >
                {initialOf(primaryWinner.username)}
              </span>
              <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-peach text-white text-[9px]">
                🏆
              </span>
            </div>
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-2">
                <span className="font-num text-[10px] font-semibold uppercase tracking-[0.16em] text-mint">
                  {t('publicGiveaway.winnerTitle')}
                </span>
                {drawState && (
                  <WinnerModalTimer
                    wonAt={wonAtIso}
                    responseMessage={drawState.responseMessage}
                    respondedAt={respondedAtIso}
                    active={!drawState.responseMessage && !drawState.respondedAt}
                    tone="soft"
                  />
                )}
              </div>
              <span className="block truncate text-base font-bold text-mist">
                {primaryWinner.username}
              </span>
            </div>
            <span className="shrink-0 rounded-lg bg-peach/15 px-3 py-1.5 text-xs font-semibold text-peach">
              Открыть ответ ↗
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/** Соединительная линия-вилка между раундами */
function ForkConnector({
  direction = 'ltr',
  topWon = false,
  bottomWon = false,
  isResolved = false,
}: {
  direction?: 'ltr' | 'rtl';
  topWon?: boolean;
  bottomWon?: boolean;
  isResolved?: boolean;
}) {
  const isLtr = direction === 'ltr';
  const strokeInactive = '#222736';
  const strokeActive = '#3b82f6';

  return (
    <div className="relative flex h-full w-7 sm:w-9 shrink-0 items-center justify-center">
      <svg className="h-full w-full overflow-visible" viewBox="0 0 40 100" preserveAspectRatio="none">
        {/* Верхняя ветка */}
        <path
          d={isLtr ? 'M 0 25 H 20 V 50 H 40' : 'M 40 25 H 20 V 50 H 0'}
          fill="none"
          stroke={topWon ? strokeActive : strokeInactive}
          strokeWidth={topWon ? 2.5 : 1.5}
          strokeDasharray={!isResolved && !topWon ? '4 3' : undefined}
          style={topWon ? { filter: 'drop-shadow(0 0 6px rgba(59,130,246,0.7))' } : undefined}
          className="transition-all duration-300"
        />
        {/* Нижняя ветка */}
        <path
          d={isLtr ? 'M 0 75 H 20 V 50 H 40' : 'M 40 75 H 20 V 50 H 0'}
          fill="none"
          stroke={bottomWon ? strokeActive : strokeInactive}
          strokeWidth={bottomWon ? 2.5 : 1.5}
          strokeDasharray={!isResolved && !bottomWon ? '4 3' : undefined}
          style={bottomWon ? { filter: 'drop-shadow(0 0 6px rgba(59,130,246,0.7))' } : undefined}
          className="transition-all duration-300"
        />
      </svg>
    </div>
  );
}

/** Прямая соединительная линия между полуфиналом и финалом */
function StraightConnector({
  direction = 'ltr',
  isWon = false,
}: {
  direction?: 'ltr' | 'rtl';
  isWon?: boolean;
}) {
  const strokeInactive = '#222736';
  const strokeActive = '#3b82f6';

  return (
    <div className="relative flex h-full w-5 sm:w-7 shrink-0 items-center justify-center">
      <svg className="h-full w-full overflow-visible" viewBox="0 0 30 100" preserveAspectRatio="none">
        <line
          x1={direction === 'ltr' ? '0' : '30'}
          y1="50"
          x2={direction === 'ltr' ? '30' : '0'}
          y2="50"
          stroke={isWon ? strokeActive : strokeInactive}
          strokeWidth={isWon ? 2.5 : 1.5}
          style={isWon ? { filter: 'drop-shadow(0 0 6px rgba(59,130,246,0.7))' } : undefined}
          className="transition-all duration-300"
        />
      </svg>
    </div>
  );
}

/** Карточка матча с защитой от спойлеров */
function CSMatchCard({
  match,
  p1Ready = true,
  p2Ready = true,
  isCompleted = false,
  isCurrent = false,
  isGrandFinal = false,
}: {
  match: Match;
  p1Ready?: boolean;
  p2Ready?: boolean;
  isCompleted?: boolean;
  isCurrent?: boolean;
  isGrandFinal?: boolean;
}) {
  const p1Wins = isCompleted && match.winner.id === match.p1.id;
  const p2Wins = isCompleted && match.winner.id === match.p2.id;

  return (
    <div
      className={`relative flex flex-col overflow-hidden rounded-xl border transition-all duration-300 ${
        isGrandFinal
          ? isCurrent || isCompleted
            ? 'border-amber-400/60 bg-[#141824] shadow-[0_0_24px_-2px_rgba(251,191,36,0.35)] ring-1 ring-amber-400/40'
            : 'border-line/60 bg-raised/40 opacity-70'
          : isCurrent
            ? 'border-peach bg-[#141824] shadow-[0_0_18px_-2px_rgba(59,130,246,0.45)] ring-1 ring-peach/50'
            : isCompleted
              ? 'border-line/75 bg-raised/75'
              : 'border-line/40 bg-raised/30'
      }`}
    >
      {/* Метка идущего матча */}
      {isCurrent && (
        <span className="absolute top-1 right-1.5 flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-peach opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-peach" />
        </span>
      )}

      {/* Игрок 1 */}
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 border-b border-line/40 transition-colors ${
          !p1Ready
            ? 'text-shade/40'
            : p1Wins
              ? 'bg-peach/15 font-bold text-white'
              : isCompleted
                ? 'opacity-35 text-shade'
                : 'text-mist'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`grid h-5 w-5 shrink-0 place-items-center rounded font-num text-[10px] font-bold ${
              !p1Ready ? 'bg-line/40 text-shade' : 'text-dusk'
            }`}
            style={!p1Ready ? undefined : avatarStyle(match.p1.username)}
          >
            {!p1Ready ? '?' : initialOf(match.p1.username)}
          </span>
          <span className="truncate text-xs">
            {!p1Ready ? 'TBD' : match.p1.username}
          </span>
        </div>
        {isCompleted && p1Ready && (
          <span className={`font-num text-xs tabular-nums ${p1Wins ? 'text-peach font-bold' : 'text-shade'}`}>
            {match.score1}
          </span>
        )}
      </div>

      {/* Игрок 2 */}
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 transition-colors ${
          !p2Ready
            ? 'text-shade/40'
            : p2Wins
              ? 'bg-peach/15 font-bold text-white'
              : isCompleted
                ? 'opacity-35 text-shade'
                : 'text-mist'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`grid h-5 w-5 shrink-0 place-items-center rounded font-num text-[10px] font-bold ${
              !p2Ready ? 'bg-line/40 text-shade' : 'text-dusk'
            }`}
            style={!p2Ready ? undefined : avatarStyle(match.p2.username)}
          >
            {!p2Ready ? '?' : initialOf(match.p2.username)}
          </span>
          <span className="truncate text-xs">
            {!p2Ready ? 'TBD' : match.p2.username}
          </span>
        </div>
        {isCompleted && p2Ready && (
          <span className={`font-num text-xs tabular-nums ${p2Wins ? 'text-peach font-bold' : 'text-shade'}`}>
            {match.score2}
          </span>
        )}
      </div>
    </div>
  );
}
