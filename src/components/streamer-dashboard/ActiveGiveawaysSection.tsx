import type { Giveaway } from '../../api/giveaways.api';
import ActiveGiveawayCard from './ActiveGiveawayCard';

interface ActiveGiveawaysSectionProps {
  activeGiveaways: Giveaway[];
  getParticipantLobby: (giveawayId: string) => { joined: number; eligible: number; rejected: number | null };
  getTimerRemaining: (giveawayId: string) => string;
  getWonCount: (giveawayId: string) => number;
  getWonWinners: (giveawayId: string) => { id: string; nick: string }[];
  hiddenStatsWinnerId: string | null;
  selectingGiveawayId?: string | null;
  extendingGiveawayId: string | null;
  endingGiveawayId: string | null;
  deletingGiveawayId: string | null;
  onSelectWinner: (giveawayId: string) => void;
  pickStyleById: Record<string, 'instant' | 'grid'>;
  onPickStyle: (giveawayId: string, style: 'instant' | 'grid') => void;
  onOpenGrid: (giveawayId: string, count: number) => void;
  onOpenPlinko: (giveawayId: string) => void;
  onOpenCase: (giveawayId: string) => void;
  onOpenTicket: (giveawayId: string) => void;
  onOpenLotto: (giveawayId: string) => void;
  onExtend: (giveawayId: string, minutes: number) => void;
  onEndGiveaway: (giveawayId: string) => void;
  /** Какие слоты рисовать (0 — A, 1 — B); по умолчанию все */
  slots?: number[];
  /** Два розыгрыша в одном блоке: друг под другом или рядом */
  pair?: 'stack' | 'side';
}

/** Активные розыгрыши: табло на каждый слот. Пустое состояние рисует страница (статус-бар). */
export default function ActiveGiveawaysSection({
  activeGiveaways,
  getParticipantLobby,
  getTimerRemaining,
  getWonCount,
  getWonWinners,
  hiddenStatsWinnerId,
  selectingGiveawayId,
  extendingGiveawayId,
  endingGiveawayId,
  deletingGiveawayId,
  onSelectWinner,
  pickStyleById,
  onPickStyle,
  onOpenGrid,
  onOpenPlinko,
  onOpenCase,
  onOpenTicket,
  onOpenLotto,
  onExtend,
  onEndGiveaway,
  slots,
  pair = 'stack',
}: ActiveGiveawaysSectionProps) {
  // Метка A/B — по месту в списке активных, даже если этот блок рисует только один слот
  const many = activeGiveaways.length > 1;
  const items = activeGiveaways.map((g, index) => ({ g, index })).filter(({ index }) => !slots || slots.includes(index));
  if (items.length === 0) return null;
  // «Рядом»: в две колонки, а если блок узкий — сами встают друг под друга
  const side = pair === 'side' && items.length > 1;

  return (
    <div
      className={`grid shrink-0 items-start gap-3 ${side ? 'grid-cols-[repeat(auto-fit,minmax(340px,1fr))]' : 'grid-cols-1'}`}
    >
      {items.map(({ g, index }) => {
        const lobby = getParticipantLobby(g.id);
        return (
          <ActiveGiveawayCard
            key={g.id}
            giveaway={g}
            slotLabel={many ? (index === 0 ? 'A' : 'B') : undefined}
            participantJoined={lobby.joined}
            participantEligible={lobby.eligible}
            participantRejected={lobby.rejected}
            timerRemaining={getTimerRemaining(g.id)}
            wonCount={getWonCount(g.id)}
            isSelecting={selectingGiveawayId === g.id}
            isExtending={extendingGiveawayId === g.id}
            isEnding={endingGiveawayId === g.id}
            isDeleting={deletingGiveawayId === g.id}
            onSelectWinner={() => onSelectWinner(g.id)}
            pickStyle={pickStyleById[g.id] ?? 'instant'}
            onPickStyle={(style) => onPickStyle(g.id, style)}
            onOpenGrid={() => onOpenGrid(g.id, lobby.joined)}
            onOpenPlinko={() => onOpenPlinko(g.id)}
            onOpenCase={() => onOpenCase(g.id)}
            onOpenTicket={() => onOpenTicket(g.id)}
            onOpenLotto={() => onOpenLotto(g.id)}
            onExtend={(mins) => onExtend(g.id, mins)}
            onEnd={() => onEndGiveaway(g.id)}
            wonWinners={getWonWinners(g.id)}
            hiddenStatsWinnerId={hiddenStatsWinnerId}
          />
        );
      })}
    </div>
  );
}
