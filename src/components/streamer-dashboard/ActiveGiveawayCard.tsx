import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GiveawayType, type Giveaway } from '../../api/giveaways.api';
import { formatRuleValue } from '../../utils/ruleUnits';
import { formatParticipantCount } from '../../utils/participantCountUi';
import { hudSound } from '../../utils/hudSound';
import { getGiveawayAccent } from './giveawayAccent';
import { WinnerStatsPrompt, type StatsWinner } from './WinnerStatsPrompt';
import { WinnerChatDrawer } from './WinnerChatDrawer';
import { RadarDrawer } from '../radar/RadarDrawer';
import { radarApi } from '../../api/radar.api';
import { GiveawaySiteStrip } from '../sites/GiveawaySiteStrip';
import { useDashViewFlags, type PickMethodId } from './dashView';

interface ActiveGiveawayCardProps {
  giveaway: Giveaway;
  /** Все, кто зашёл в розыгрыш (Redis SET / БД) */
  participantJoined: number;
  /** Пул для жеребьёвки после правил */
  participantEligible: number;
  /** Писали, но не прошли правила / в чёрном списке; null — сервер ещё не прислал */
  participantRejected?: number | null;
  timerRemaining: string;
  wonCount: number;
  isSelecting?: boolean;
  isExtending: boolean;
  isEnding: boolean;
  isDeleting: boolean;
  onSelectWinner: () => void;
  pickStyle: 'instant' | 'grid';
  onPickStyle: (style: 'instant' | 'grid') => void;
  onOpenGrid: () => void;
  onOpenPlinko: () => void;
  onOpenCase: () => void;
  onOpenTicket: () => void;
  onOpenLotto: () => void;
  onExtend: (minutes: number) => void;
  onEnd: () => void;
  wonWinners: StatsWinner[];
  hiddenStatsWinnerId: string | null;
  /** Метка слота, когда розыгрышей два: A / B */
  slotLabel?: string;
}

function resolveWinnersCount(g: Giveaway): number {
  if (typeof g.winnersCount === 'number' && g.winnersCount > 0) return g.winnersCount;
  const fromSettings = g.settings?.winnerCount;
  if (typeof fromSettings === 'number' && fromSettings > 0) return Math.min(3, fromSettings);
  return 1;
}

/** «4:32» / «1:02:03» → секунды */
function toSeconds(value: string): number | null {
  if (!value) return null;
  const parts = value.split(':').map((p) => parseInt(p, 10));
  if (parts.some((p) => !Number.isFinite(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

const BoltGlyph = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
  </svg>
);

/** Рулетка: горизонтальная лента с указателем по центру */
const CaseGlyph = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M11 2h2v4.2l-1 1.3-1-1.3V2zM2 8h5v8H2V8zm6.5 0h7v8h-7V8zM17 8h5v8h-5V8zm-5 8.5 1 1.3V22h-2v-4.2l1-1.3z" />
  </svg>
);

const TicketGlyph = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path fillRule="evenodd" d="M4 7h16v3.2a1.7 1.7 0 0 0 0 3.4V17H4v-3.4a1.7 1.7 0 0 0 0-3.4V7zm6 1.2h1.2v1.4H10V8.2zm0 2.6h1.2v1.4H10v-1.4zm0 2.6h1.2V15H10v-1.6z" />
  </svg>
);

const LottoGlyph = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 5V2" />
    <circle cx="9.5" cy="15" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="14.5" cy="15.5" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="12" cy="11" r="1.6" fill="currentColor" stroke="none" />
  </svg>
);

const PlinkoGlyph = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <circle cx="12" cy="4" r="2.2" />
    <circle cx="7" cy="10" r="1.6" />
    <circle cx="17" cy="10" r="1.6" />
    <circle cx="4" cy="16" r="1.6" />
    <circle cx="12" cy="16" r="1.6" />
    <circle cx="20" cy="16" r="1.6" />
    <path d="M2 20h20v2H2z" />
  </svg>
);

const GridGlyph = () => (
  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z" />
  </svg>
);

export default function ActiveGiveawayCard({
  giveaway,
  participantJoined,
  participantEligible,
  participantRejected = null,
  timerRemaining,
  wonCount,
  isSelecting = false,
  isExtending,
  isEnding,
  isDeleting,
  onSelectWinner,
  onPickStyle,
  onOpenGrid,
  onOpenPlinko,
  onOpenCase,
  onOpenTicket,
  onOpenLotto,
  onExtend,
  onEnd,
  wonWinners,
  hiddenStatsWinnerId,
  slotLabel,
}: ActiveGiveawayCardProps) {
  const { t, i18n } = useTranslation();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [chatWinner, setChatWinner] = useState<StatsWinner | null>(null);
  const [radarOpen, setRadarOpen] = useState(false);
  /** Шаг выбора способа: сначала одна кнопка, потом «Быстро» / «Сетка». */
  const [choosing, setChoosing] = useState(false);
  const confirmTimer = useRef<number | null>(null);
  const countLocale = i18n.language.startsWith('ru') ? 'ru' : 'en';
  const accent = getGiveawayAccent(giveaway.id);
  /** Что стример оставил видимым во вкладке «Вид» */
  const { compact, part, pick } = useDashViewFlags();

  const settings = giveaway.settings;
  const mode = (settings?.entryMode as string) || 'keyword';
  const entryLabel =
    mode === 'channel_points'
      ? t('activeGiveawayCard.channelPoints')
      : mode === 'any_message'
        ? t('activeGiveawayCard.anyMessage')
        : t('activeGiveawayCard.keywordPrefix');
  const keyword = mode === 'keyword' ? ((settings?.keyword as string) ?? '+') : null;

  const winnersCount = resolveWinnersCount(giveaway);

  const r = giveaway.rules;
  type RuleChip = { key: string; label: string; value?: string; icon: string };
  const ruleChips: RuleChip[] = [
    r?.accountAgeDaysMin ? { key: 'acc', label: t('hud.rAccount'), value: `≥ ${formatRuleValue('accountAgeDaysMin', r.accountAgeDaysMin, t)}`, icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9a7 7 0 0114 0' } : null,
    r?.followWithinDays ? { key: 'fol', label: t('hud.rFollow'), value: formatRuleValue('followWithinDays', r.followWithinDays, t), icon: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z' } : null,
    r?.messagesMin ? { key: 'msg', label: t('hud.rMessages'), value: `≥ ${r.messagesMin}`, icon: 'M4 5h16v10H9l-5 4V5z' } : null,
    r?.watchtimeMinMinutes ? { key: 'wt', label: 'Watchtime', value: `≥ ${formatRuleValue('watchtimeMin', r.watchtimeMinMinutes, t)}`, icon: 'M12 7v5l3 2M12 21a9 9 0 100-18 9 9 0 000 18z' } : null,
    r?.cooldownHours ? { key: 'cd', label: t('hud.rCooldown'), value: formatRuleValue('cooldownHours', r.cooldownHours, t), icon: 'M6 4h12M6 20h12M8 4c0 5 8 5 8 8s-8 3-8 8M16 4c0 5-8 5-8 8' } : null,
    r?.subOnly ? { key: 'sub', label: t('giveawayForm.subOnly'), icon: 'M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.3 6.6 19.3l1.3-6L3.3 9.2l6.1-.6z' } : null,
    r?.excludeVip ? { key: 'vip', label: t('hud.chipNoVip'), icon: 'M5 5l14 14M7 4h10l3 5-8 11L4 9z' } : null,
    r?.neverWonOnly ? { key: 'nw', label: t('hud.chipNeverWon'), icon: 'M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.3 6.6 19.3l1.3-6L3.3 9.2l6.1-.6zM4 20L20 4' } : null,
    r?.excludeMod ? { key: 'mod', label: t('hud.chipNoMod'), icon: 'M5 5l14 14M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z' } : null,
    giveaway.type === GiveawayType.FM ? { key: 'fm', label: t('hud.chipFm'), icon: 'M5 4h14v4H5zM5 12h9' } : null,
  ].filter((x): x is RuleChip => !!x);
  const hasDuration = (giveaway.duration ?? 0) > 0;
  const endedAt = giveaway.endedAt ? new Date(giveaway.endedAt).getTime() : 0;
  const hasTimerNotExpired = hasDuration && endedAt > Date.now();
  const seconds = hasDuration ? toSeconds(timerRemaining) : null;
  const urgent = seconds != null && seconds > 0 && seconds <= 10;
  const actionDisabled = isEnding || isDeleting || isSelecting;

  // Новый участник — тихий «пинг», не чаще раза в 450 мс
  const prevJoined = useRef(participantJoined);
  const lastPing = useRef(0);
  useEffect(() => {
    if (participantJoined > prevJoined.current) {
      const now = Date.now();
      if (now - lastPing.current > 450) {
        lastPing.current = now;
        hudSound.join();
      }
    }
    prevJoined.current = participantJoined;
  }, [participantJoined]);

  // Тик последних 10 секунд
  const lastTick = useRef<number | null>(null);
  useEffect(() => {
    if (seconds == null || seconds <= 0 || seconds > 10 || lastTick.current === seconds) return;
    lastTick.current = seconds;
    hudSound.tick(seconds <= 3);
  }, [seconds]);

  useEffect(
    () => () => {
      if (confirmTimer.current) window.clearTimeout(confirmTimer.current);
    },
    [],
  );

  // Выбрали победителя — сворачиваем выбор способа обратно в одну кнопку
  useEffect(() => {
    setChoosing(false);
  }, [wonCount]);

  const pickTitle =
    winnersCount === 1
      ? t('hud.pickNow')
      : t('hud.pickProgress', { current: Math.min(wonCount + 1, winnersCount), total: winnersCount });

  const handleEnd = () => {
    if (!confirmEnd) {
      setConfirmEnd(true);
      hudSound.click();
      confirmTimer.current = window.setTimeout(() => setConfirmEnd(false), 3000);
      return;
    }
    if (confirmTimer.current) window.clearTimeout(confirmTimer.current);
    setConfirmEnd(false);
    hudSound.deny();
    onEnd();
  };

  const totalSeconds = hasDuration ? Math.max(1, (giveaway.duration ?? 0) * 60) : 0;
  const progress = seconds != null && totalSeconds > 0 ? Math.max(0, Math.min(1, seconds / totalSeconds)) : null;
  // Главное число — кто в розыгрыше (прошёл правила или ещё проверяется); не прошедшие — отдельно
  const inPool = Math.min(participantJoined, Math.max(0, participantEligible));
  // Не прошли проверку: сервер считает тех, кто писал, но не прошёл правила / в чёрном списке
  // (их не регистрируют). Плюс снятые с пула после входа (joined − в пуле).
  const notPassed = (participantRejected ?? 0) + Math.max(0, participantJoined - inPool);
  const seen = inPool + notPassed;
  const countLabel = formatParticipantCount(inPool, countLocale);

  const pickFast = () => {
    setChoosing(false);
    onPickStyle('instant');
    onSelectWinner();
  };
  const pickGrid = () => {
    setChoosing(false);
    onPickStyle('grid');
    hudSound.click();
    onOpenGrid();
  };
  const openWith = (open: () => void) => () => {
    setChoosing(false);
    hudSound.click();
    open();
  };
  const methods: { id: PickMethodId; label: string; icon: React.ReactNode; run: () => void; needsPeople: boolean }[] = [
    { id: 'fast', label: t('hud.pickFast'), icon: <BoltGlyph />, run: pickFast, needsPeople: false },
    { id: 'grid', label: t('hud.pickGrid'), icon: <GridGlyph />, run: pickGrid, needsPeople: true },
    { id: 'plinko', label: 'Plinko', icon: <PlinkoGlyph />, run: openWith(onOpenPlinko), needsPeople: true },
    { id: 'case', label: t('hud.pickCase'), icon: <CaseGlyph />, run: openWith(onOpenCase), needsPeople: true },
    { id: 'ticket', label: t('hud.pickTicket'), icon: <TicketGlyph />, run: openWith(onOpenTicket), needsPeople: true },
    { id: 'lotto', label: t('hud.pickLotto'), icon: <LottoGlyph />, run: openWith(onOpenLotto), needsPeople: true },
  ].filter((m) => pick(m.id as PickMethodId)) as { id: PickMethodId; label: string; icon: React.ReactNode; run: () => void; needsPeople: boolean }[];
  // Остался один способ — главная кнопка сразу запускает его, без лишнего шага
  const single = methods.length === 1 ? methods[0] : null;
  const showFooter =
    part('counters') || (part('passBar') && seen > 0) || (part('winnerChips') && wonWinners.length > 0);

  return (
    <article className="hud-panel flex min-w-0 flex-col overflow-hidden">
      {/* Шапка: LIVE, режим входа, таймер */}
      <div className="flex shrink-0 items-center gap-2 px-4 pb-2.5 pt-3">
        <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[9px] bg-[var(--hud-live)] px-2.5 text-[12px] font-extrabold uppercase text-white">
          <span className="hud-live-dot h-1.5 w-1.5 rounded-full bg-white" aria-hidden />
          {t('hud.live')}
        </span>
        {slotLabel && (
          <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[9px] bg-[var(--hud-bg-3)] px-2.5 text-[12px] font-bold text-mist">
            <span className="h-2 w-2 rounded-full" style={{ background: accent.hex }} aria-hidden />
            {slotLabel}
          </span>
        )}
        <span className="min-w-0 truncate text-[12.5px] font-semibold text-haze">{entryLabel}</span>
        {keyword && (
          <span className="inline-flex h-7 max-w-[40%] shrink-0 items-center truncate rounded-[9px] bg-[rgba(var(--stv-accent-rgb),0.14)] px-2.5 font-mono text-[13px] font-bold text-peach">
            {keyword}
          </span>
        )}
        {hasDuration && (
          <span className={`ml-auto shrink-0 font-num text-[20px] font-extrabold tabular-nums ${urgent ? 'text-[var(--hud-live)]' : 'text-mist'}`} title={t('hud.timeLeft')}>
            {timerRemaining || '0:00'}
          </span>
        )}
      </div>

      {progress != null && part('timerBar') && (
        <div className="mx-4 h-1 shrink-0 overflow-hidden rounded-full bg-[var(--hud-bg-3)]">
          <div
            className="h-full rounded-full transition-[width] duration-1000 ease-linear"
            style={{ width: `${progress * 100}%`, background: urgent ? 'var(--hud-live)' : 'var(--color-kick)' }}
          />
        </div>
      )}

      {/* Правила — одной строкой */}
      {part('rules') && (
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 border-y border-[var(--hud-line)] px-4 py-2">
        <span className="mr-1 text-[12px] font-bold text-mist">{t('hud.rulesActive')}</span>
        {ruleChips.length === 0 && <span className="text-[12px] text-shade">{t('hud.rulesNone')}</span>}
        {ruleChips.map((c) => (
          <span
            key={c.key}
            className="inline-flex h-7 items-center gap-1.5 rounded-[9px] bg-[rgba(var(--stv-accent-rgb),0.12)] px-2 text-[12px]"
          >
            <svg className="h-3.5 w-3.5 text-peach" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d={c.icon} />
            </svg>
            <span className="font-semibold text-haze">{c.label}</span>
            {c.value && <span className="font-bold text-mist">{c.value}</span>}
          </span>
        ))}
      </div>
      )}

      {part('site') && <GiveawaySiteStrip giveawayId={giveaway.id} title={giveaway.title} />}

      {part('statsPrompt') && (
        <div className="px-4 pt-3 empty:hidden">
          <WinnerStatsPrompt winners={wonWinners} hiddenWinnerId={hiddenStatsWinnerId} giveawayId={giveaway.id} />
        </div>
      )}

      {/* Действия */}
      <div className={`flex flex-col ${compact ? 'gap-2 px-3 py-3' : 'gap-2.5 p-4'}`}>
        {!choosing ? (
          <button
            type="button"
            disabled={actionDisabled || (!!single && single.needsPeople && participantJoined < 1)}
            onClick={() => {
              if (single) {
                single.run();
                return;
              }
              setChoosing(true);
              hudSound.click();
            }}
            className={`hud-btn w-full ${compact ? 'h-11 text-[16px]' : 'h-14 text-[20px]'}`}
          >
            {isSelecting ? (
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <>
                {single ? single.icon : <BoltGlyph />}
                {pickTitle}
              </>
            )}
          </button>
        ) : (
          <div className="hud-in flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="hud-label">{t('hud.pickHow')}</span>
              <button
                type="button"
                onClick={() => {
                  setChoosing(false);
                  hudSound.click();
                }}
                className="hud-label transition-colors hover:text-mist"
              >
                {t('hud.cancel')} ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {methods.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={actionDisabled || (m.needsPeople && participantJoined < 1)}
                  onClick={m.run}
                  className={`hud-btn ${i === 0 ? '' : 'hud-btn-ghost'} min-w-0 px-2 ${compact ? 'h-10 text-[14px]' : 'h-12 text-[15px]'} ${
                    methods.length % 2 === 1 && i === methods.length - 1 ? 'col-span-2' : ''
                  }`}
                >
                  {m.icon}
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {hasTimerNotExpired && part('extend') && (
            <>
              <span className="hud-label mr-1">{t('hud.extend')}</span>
              {[5, 10, 15, 30].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  disabled={isExtending || actionDisabled}
                  onClick={() => {
                    hudSound.click();
                    onExtend(mins);
                  }}
                  className="hud-chip h-8 px-2.5 font-mono text-[12px] disabled:opacity-30"
                >
                  +{mins}
                </button>
              ))}
            </>
          )}
          {part('tools') && (
          <>
          <Link to={`/fairness/${giveaway.id}`} className="hud-chip inline-flex h-8 items-center px-2.5 font-mono text-[12px]">
            {t('hud.fairness')}
          </Link>
          <button
            type="button"
            onClick={() => setRadarOpen(true)}
            className="hud-chip inline-flex h-8 items-center gap-1.5 px-2.5 text-[12px]"
            title="Радар твинков: свежие аккаунты, общий Steam, похожие ники"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6z" />
            </svg>
            Радар
          </button>
          </>
          )}
          <button
            type="button"
            onClick={handleEnd}
            disabled={actionDisabled || isExtending}
            className={`hud-btn ml-auto h-8 px-4 text-[13px] ${confirmEnd ? '' : 'hud-btn-danger'}`}
            style={confirmEnd ? { background: 'var(--color-rose)', color: '#fff' } : undefined}
          >
            {isEnding ? t('winnerModal.ending') : confirmEnd ? t('hud.endSure') : t('hud.end')}
          </button>
        </div>
      </div>
      {/* Счётчик: кто в розыгрыше и кто не прошёл проверку правил — внизу карточки */}
      {showFooter && (
      <div className={`border-t border-[var(--hud-line)] ${compact ? 'px-3 pb-3 pt-2.5' : 'px-4 pb-4 pt-3'}`}>
        {part('counters') && (
        <div className="grid grid-cols-2 gap-2">
          <div className={`rounded-xl bg-[var(--hud-bg-3)] ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
            <div className="flex items-center gap-2 text-[12px] font-semibold text-haze">
              <span className="h-2 w-2 rounded-full bg-[var(--hud-win)] shadow-[0_0_8px_rgba(var(--hud-win-rgb),0.8)]" aria-hidden />
              {t('hud.inPool')}
            </div>
            <div key={inPool} className={`hud-num hud-bump mt-1.5 truncate leading-none text-mist ${compact ? 'text-[1.7rem]' : 'text-[2.4rem]'}`}>
              {countLabel}
            </div>
          </div>
          <div className={`rounded-xl bg-[var(--hud-bg-3)] ${compact ? 'px-3 py-2' : 'px-4 py-3'}`}>
            <div className="flex items-center gap-2 text-[12px] font-semibold text-haze">
              <svg className={`h-3.5 w-3.5 ${notPassed > 0 ? 'text-rose' : 'text-shade'}`} fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6zm-2.5 6.5 5 5m0-5-5 5" />
              </svg>
              {t('hud.notPassedTitle')}
            </div>
            <div key={notPassed} className={`hud-num hud-bump mt-1.5 truncate leading-none ${compact ? 'text-[1.7rem]' : 'text-[2.4rem]'} ${notPassed > 0 ? 'text-rose' : 'text-shade'}`}>
              {formatParticipantCount(notPassed, countLocale)}
            </div>
          </div>
        </div>
        )}
        {seen > 0 && part('passBar') && (
          <div className="mt-2.5 flex h-1.5 overflow-hidden rounded-full bg-[var(--hud-bg-3)]" title={t('hud.passRate', { p: Math.round((inPool / seen) * 100) })}>
            <div className="h-full bg-[var(--hud-win)] transition-[width] duration-500" style={{ width: `${(inPool / seen) * 100}%` }} />
            <div className="h-full bg-rose transition-[width] duration-500" style={{ width: `${(notPassed / seen) * 100}%` }} />
          </div>
        )}
        {wonWinners.length > 0 && part('winnerChips') && (
          <div className="mt-2.5 flex min-w-0 flex-wrap gap-1">
            {wonWinners.map((w) => (
              <button
                type="button"
                key={w.id}
                onClick={() => setChatWinner(w)}
                title="История сообщений"
                className="inline-flex max-w-full items-center gap-1.5 truncate rounded-lg bg-[rgba(var(--hud-win-rgb),0.14)] px-2 py-0.5 text-[12px] font-semibold text-mist transition-colors hover:bg-[rgba(var(--hud-win-rgb),0.26)]"
              >
                {w.nick}
                <svg className="h-3 w-3 shrink-0 text-haze" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M8 10h8M8 14h5M21 12a9 9 0 01-13.4 7.86L3 21l1.2-4.2A9 9 0 1121 12z" />
                </svg>
              </button>
            ))}
          </div>
        )}
      </div>
      )}
      {chatWinner && (
        <WinnerChatDrawer winner={{ id: chatWinner.id, twitchUsername: chatWinner.nick }} onClose={() => setChatWinner(null)} />
      )}
      {radarOpen && (
        <RadarDrawer
          title={giveaway.title}
          load={() => radarApi.giveaway(giveaway.id)}
          exclude={(uids, block) => radarApi.excludeGiveaway(giveaway.id, uids, block)}
          closedHint="Розыгрыш завершён — только просмотр."
          onClose={() => setRadarOpen(false)}
        />
      )}
    </article>
  );
}
