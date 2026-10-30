import type { FollowedChannel } from '../api/public.api';

export type FollowTier = 'legend' | 'veteran' | 'regular' | 'recent' | 'fresh';

export interface FollowDurationInfo {
  totalSeconds: number;
  totalDays: number;
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  exactFormatted: string; // e.g. "9 мес. 14 дн. 8 ч."
  compactFormatted: string; // e.g. "284 дня"
  tier: FollowTier;
  tierLabel: string;
  tierEmoji: string;
  tierColor: string;
}

export interface EnrichedFollowedChannel extends FollowedChannel {
  duration: FollowDurationInfo;
  previousChannelName?: string;
  gapSeconds?: number;
  gapFormatted?: string;
  isRapidFollow?: boolean; // <= 120s from previous follow
  isInstantFollow?: boolean; // <= 60s from previous follow
  clusterSize?: number; // part of a burst of N follows in short window
}

export type GapPattern = 'instant' | 'rapid' | 'normal' | 'long' | 'huge';

/** Пауза между двумя подписками (хронологически) → визуальный паттерн в ленте. */
export function classifyFollowGap(gapSeconds: number | undefined): GapPattern | null {
  if (gapSeconds === undefined) return null;
  if (gapSeconds <= 60) return 'instant';
  if (gapSeconds <= 180) return 'rapid';
  if (gapSeconds <= 86400 * 14) return 'normal';
  if (gapSeconds <= 86400 * 120) return 'long';
  return 'huge';
}

export interface FollowAnomalyStats {
  /** Подписка ≤ 1 мин после предыдущей */
  simultaneousCount: number;
  /** Пауза 1–2 мин (быстрая серия, без «мгновенной») */
  rapidOnlyCount: number;
  /** События «пачки»: 3+ канала подряд с паузой ≤ 2 мин */
  massSubscribeEvents: number;
  /** Макс. каналов подряд в одной пачке */
  largestBurstSize: number;
  /** Пауза 14–120 дней */
  longPauseCount: number;
  /** Пауза > 120 дней */
  hugePauseCount: number;
  /** Пауза сильно выше среднего (> max(30 дн., 3× среднее)) */
  outlierPauseCount: number;
}

export type PatternInsightTone = 'calm' | 'default' | 'attention';

export interface PatternInsightSection {
  id: string;
  title: string;
  body: string;
  tone: PatternInsightTone;
}

export interface PatternReport {
  sections: PatternInsightSection[];
}

export interface FollowsAnalytics {
  totalFollows: number;
  gapCount: number;
  rapidFollowsCount: number;
  instantFollowsCount: number;
  rapidPercentage: number;
  averageGapDays: number;
  minGapDays: number;
  maxGapDays: number;
  anomalies: FollowAnomalyStats;
  patternReport: PatternReport;
}

const TWO_MIN = 180;
const ONE_MIN = 60;
const LONG_GAP = 86400 * 14;
const HUGE_GAP = 86400 * 120;

function formatChannelList(names: string[], isRu: boolean): string {
  const uniq = [...new Set(names)];
  if (uniq.length <= 4) return uniq.join(', ');
  const head = uniq.slice(0, 3).join(', ');
  return isRu ? `${head} и ещё ${uniq.length - 3}` : `${head} and ${uniq.length - 3} more`;
}

function burstGroupsChronological(chrono: EnrichedFollowedChannel[]): EnrichedFollowedChannel[][] {
  if (chrono.length < 2) return [];
  const groups: EnrichedFollowedChannel[][] = [[chrono[0]]];
  for (let i = 1; i < chrono.length; i++) {
    const gap = chrono[i].gapSeconds;
    if (gap !== undefined && gap <= TWO_MIN) {
      groups[groups.length - 1].push(chrono[i]);
    } else {
      groups.push([chrono[i]]);
    }
  }
  return groups.filter((g) => g.length >= 2);
}

/** Короткие заметки для стримера: конкретные каналы и паузы, без «статистического языка». */
function buildPatternReport(
  chronological: EnrichedFollowedChannel[],
  averageGapDays: number,
  anomalies: FollowAnomalyStats,
  isRu: boolean
): PatternReport {
  const totalFollows = chronological.length;
  const gapCount = Math.max(0, totalFollows - 1);

  if (gapCount === 0) {
    return {
      sections: [
        {
          id: 'notes',
          title: isRu ? 'Замечания' : 'Notes',
          body: isRu ? 'Один канал в списке — сравнивать паузы не с чем.' : 'Only one channel — nothing to compare.',
          tone: 'calm',
        },
      ],
    };
  }

  const notes: string[] = [];
  const seenNote = new Set<string>();

  const pushNote = (line: string) => {
    if (seenNote.has(line)) return;
    seenNote.add(line);
    notes.push(line);
  };

  for (const group of burstGroupsChronological(chronological)) {
    const names = group.map((c) => c.channelName);
    const gaps = group.slice(1).map((c) => c.gapSeconds ?? 0);
    const allInstant = gaps.every((g) => g <= ONE_MIN);
    const list = formatChannelList(names, isRu);

    if (group.length >= 3) {
      pushNote(
        isRu
          ? `На каналы ${list} — аномалия: ${group.length} канала подряд, почти без паузы — похоже на «пачку».`
          : `Channels ${list} — anomaly: ${group.length} in a row, almost no pause between them (likely a batch).`
      );
    } else if (allInstant) {
      pushNote(
        isRu
          ? `На каналы ${list} — аномалия: подписан почти в одно время.`
          : `Channels ${list} — anomaly: followed almost at the same moment.`
      );
    } else {
      const gapLabel = formatTimeGap(gaps[0] ?? 0, isRu);
      pushNote(
        isRu
          ? `Каналы ${list} — быстро подряд (пауза ${gapLabel}).`
          : `Channels ${list} — back-to-back (gap ${gapLabel}).`
      );
    }
    if (notes.length >= 4) break;
  }

  const outlierThreshold = Math.max(86400 * 30, averageGapDays * 86400 * 3);
  const longEdges = chronological
    .filter((c) => c.gapSeconds !== undefined && c.previousChannelName)
    .sort((a, b) => (b.gapSeconds ?? 0) - (a.gapSeconds ?? 0));

  let longAdded = 0;
  for (const edge of longEdges) {
    if (longAdded >= 3 || notes.length >= 6) break;
    const gap = edge.gapSeconds!;
    const prev = edge.previousChannelName!;
    const curr = edge.channelName;
    const gapLabel = edge.gapFormatted ?? formatTimeGap(gap, isRu);

    if (gap > HUGE_GAP) {
      pushNote(
        isRu
          ? `Между «${prev}» и «${curr}» — очень большая пауза: ${gapLabel}.`
          : `Between “${prev}” and “${curr}” — very long gap: ${gapLabel}.`
      );
      longAdded++;
    } else if (gap > LONG_GAP) {
      pushNote(
        isRu
          ? `Между «${prev}» и «${curr}» — длинная пауза: ${gapLabel}.`
          : `Between “${prev}” and “${curr}” — long gap: ${gapLabel}.`
      );
      longAdded++;
    } else if (gap > outlierThreshold && longAdded < 2) {
      const avgLabel = isRu
        ? `${averageGapDays} дн.`
        : `${averageGapDays} days`;
      pushNote(
        isRu
          ? `Между «${prev}» и «${curr}» — пауза ${gapLabel}, заметно длиннее, чем обычно (в среднем около ${avgLabel}).`
          : `Between “${prev}” and “${curr}” — gap ${gapLabel}, much longer than usual (on average about ${avgLabel}).`
      );
      longAdded++;
    }
  }

  const sections: PatternInsightSection[] = [];

  if (notes.length === 0) {
    sections.push({
      id: 'notes',
      title: isRu ? 'Замечания' : 'Notes',
      body: isRu
        ? `Ярких аномалий по названиям каналов нет: между подписками в среднем около ${averageGapDays} дн., «пачек» и экстремальных разрывов не видно.`
        : `No standout anomalies by channel name; on average about ${averageGapDays} days between follows, no obvious bursts or extreme gaps.`,
      tone: 'calm',
    });
  } else {
    sections.push({
      id: 'notes',
      title: isRu ? 'На что обратить внимание' : 'What stands out',
      body: notes.join('\n'),
      tone:
        anomalies.massSubscribeEvents > 0 || anomalies.simultaneousCount >= 2
          ? 'attention'
          : 'default',
    });
  }

  return { sections };
}

function computeAnomaliesFromGaps(gaps: number[], averageGapDays: number): FollowAnomalyStats {
  const avgSeconds = averageGapDays * 86400;
  const outlierThreshold = Math.max(86400 * 30, avgSeconds * 3);

  let simultaneousCount = 0;
  let rapidOnlyCount = 0;
  let longPauseCount = 0;
  let hugePauseCount = 0;
  let outlierPauseCount = 0;
  let massSubscribeEvents = 0;
  let largestBurstSize = 1;
  let burstLen = 1;

  for (const gap of gaps) {
    if (gap <= ONE_MIN) simultaneousCount++;
    else if (gap <= TWO_MIN) rapidOnlyCount++;

    if (gap > LONG_GAP && gap <= HUGE_GAP) longPauseCount++;
    if (gap > HUGE_GAP) hugePauseCount++;
    if (gap > outlierThreshold) outlierPauseCount++;

    if (gap <= TWO_MIN) {
      burstLen++;
    } else {
      if (burstLen >= 3) massSubscribeEvents++;
      largestBurstSize = Math.max(largestBurstSize, burstLen);
      burstLen = 1;
    }
  }

  if (burstLen >= 3) massSubscribeEvents++;
  largestBurstSize = Math.max(largestBurstSize, burstLen);

  return {
    simultaneousCount,
    rapidOnlyCount,
    massSubscribeEvents,
    largestBurstSize,
    longPauseCount,
    hugePauseCount,
    outlierPauseCount,
  };
}

/**
 * Рассчитывает точный возраст подписки (лет, месяцев, дней, часов, минут)
 */
export function getDetailedFollowDuration(followedAt: string | Date, isRu = true): FollowDurationInfo {
  const followDate = typeof followedAt === 'string' ? new Date(followedAt) : followedAt;
  const now = new Date();

  const diffMs = Math.max(0, now.getTime() - followDate.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const totalDays = Math.floor(totalSeconds / 86400);

  // Вычисляем календарную разницу
  let years = now.getFullYear() - followDate.getFullYear();
  let months = now.getMonth() - followDate.getMonth();
  let days = now.getDate() - followDate.getDate();
  let hours = now.getHours() - followDate.getHours();
  let minutes = now.getMinutes() - followDate.getMinutes();

  if (minutes < 0) {
    hours -= 1;
    minutes += 60;
  }
  if (hours < 0) {
    days -= 1;
    hours += 24;
  }
  if (days < 0) {
    months -= 1;
    const prevMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  years = Math.max(0, years);
  months = Math.max(0, months);
  days = Math.max(0, days);
  hours = Math.max(0, hours);
  minutes = Math.max(0, minutes);

  // Форматирование точной строки
  const parts: string[] = [];
  if (years > 0) parts.push(isRu ? `${years} г.` : `${years}y`);
  if (months > 0) parts.push(isRu ? `${months} мес.` : `${months}m`);
  if (days > 0 || parts.length === 0) parts.push(isRu ? `${days} дн.` : `${days}d`);
  if (years === 0 && hours > 0) parts.push(isRu ? `${hours} ч.` : `${hours}h`);
  if (years === 0 && months === 0 && minutes > 0) parts.push(isRu ? `${minutes} мин.` : `${minutes}m`);

  const exactFormatted = parts.slice(0, 3).join(' ');
  const compactFormatted =
    totalDays >= 365
      ? isRu ? `${(totalDays / 365).toFixed(1)} г.` : `${(totalDays / 365).toFixed(1)}y`
      : totalDays > 0
      ? isRu ? `${totalDays} дн.` : `${totalDays}d`
      : isRu ? `${hours} ч. ${minutes} м.` : `${hours}h ${minutes}m`;

  // Определение ранга верности
  let tier: FollowTier = 'fresh';
  let tierLabel = isRu ? 'Свежий' : 'Fresh';
  let tierEmoji = '';
  let tierColor = 'text-shade bg-raised/80 border-line/60';

  if (totalDays >= 730) {
    tier = 'legend';
    tierLabel = isRu ? 'Легенда' : 'Legend';
    tierEmoji = '';
    tierColor = 'text-peach bg-kick-soft border-peach/40';
  } else if (totalDays >= 365) {
    tier = 'veteran';
    tierLabel = isRu ? 'Ветеран' : 'Veteran';
    tierEmoji = '';
    tierColor = 'text-mist bg-veil/80 border-line/70';
  } else if (totalDays >= 90) {
    tier = 'regular';
    tierLabel = isRu ? 'Постоянный' : 'Regular';
    tierEmoji = '';
    tierColor = 'text-mint bg-kick-soft border-mint/30';
  } else if (totalDays >= 7) {
    tier = 'recent';
    tierLabel = isRu ? 'Недавний' : 'Recent';
    tierEmoji = '';
    tierColor = 'text-peach bg-kick-soft border-peach/30';
  }

  return {
    totalSeconds,
    totalDays,
    years,
    months,
    days,
    hours,
    minutes,
    exactFormatted,
    compactFormatted,
    tier,
    tierLabel,
    tierEmoji,
    tierColor,
  };
}

/**
 * Форматирует разницу времени между подписками
 */
export function formatTimeGap(gapSeconds: number, isRu = true): string {
  if (gapSeconds < 60) {
    return isRu ? `${gapSeconds} сек.` : `${gapSeconds}s`;
  }
  const minutes = Math.floor(gapSeconds / 60);
  if (minutes < 60) {
    const sec = gapSeconds % 60;
    return sec > 0
      ? isRu ? `${minutes} мин. ${sec} с.` : `${minutes}m ${sec}s`
      : isRu ? `${minutes} мин.` : `${minutes}m`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const min = minutes % 60;
    return isRu ? `${hours} ч. ${min} м.` : `${hours}h ${min}m`;
  }
  const days = Math.floor(hours / 24);
  if (days < 60) {
    return isRu ? `${days} дн.` : `${days}d`;
  }

  const years = Math.floor(days / 365);
  const remDays = days % 365;
  const months = Math.floor(remDays / 30);
  const restDays = remDays % 30;
  const parts: string[] = [];
  if (years > 0) parts.push(isRu ? `${years} г.` : `${years}y`);
  if (months > 0) parts.push(isRu ? `${months} мес.` : `${months}m`);
  if (years === 0 && restDays > 0) parts.push(isRu ? `${restDays} дн.` : `${restDays}d`);
  if (parts.length === 0) parts.push(isRu ? `${days} дн.` : `${days}d`);
  return parts.join(' ');
}

/**
 * Анализирует список подписок, вычисляет паузы между ними и находит паттерны
 */
export function analyzeAndEnrichFollows(channels: FollowedChannel[], isRu = true): {
  enriched: EnrichedFollowedChannel[];
  analytics: FollowsAnalytics;
} {
  if (!channels || channels.length === 0) {
    return {
      enriched: [],
      analytics: {
        totalFollows: 0,
        gapCount: 0,
        rapidFollowsCount: 0,
        instantFollowsCount: 0,
        rapidPercentage: 0,
        averageGapDays: 0,
        minGapDays: 0,
        maxGapDays: 0,
        anomalies: {
          simultaneousCount: 0,
          rapidOnlyCount: 0,
          massSubscribeEvents: 0,
          largestBurstSize: 0,
          longPauseCount: 0,
          hugePauseCount: 0,
          outlierPauseCount: 0,
        },
        patternReport: { sections: [] },
      },
    };
  }

  // 1. Сортируем хронологически (по дате подписки от старых к новым) для точного расчета дельт
  const sortedChronological = [...channels].sort(
    (a, b) => new Date(a.followedAt).getTime() - new Date(b.followedAt).getTime()
  );

  let rapidCount = 0;
  let instantCount = 0;
  let totalGapSeconds = 0;
  let gapsCount = 0;

  const enrichedMap = new Map<string, EnrichedFollowedChannel>();
  const gapList: number[] = [];
  let burstLen = 1;

  for (let i = 0; i < sortedChronological.length; i++) {
    const current = sortedChronological[i];
    const duration = getDetailedFollowDuration(current.followedAt, isRu);

    let gapSeconds: number | undefined;
    let gapFormatted: string | undefined;
    let isRapidFollow = false;
    let isInstantFollow = false;
    let previousChannelName: string | undefined;

    if (i > 0) {
      const prev = sortedChronological[i - 1];
      previousChannelName = prev.channelName;
      const currentMs = new Date(current.followedAt).getTime();
      const prevMs = new Date(prev.followedAt).getTime();
      gapSeconds = Math.max(0, Math.floor((currentMs - prevMs) / 1000));
      gapFormatted = formatTimeGap(gapSeconds, isRu);

      if (gapSeconds <= 60) {
        isInstantFollow = true;
        instantCount++;
        rapidCount++;
      } else if (gapSeconds <= 180) {
        isRapidFollow = true;
        rapidCount++;
      }

      totalGapSeconds += gapSeconds;
      gapsCount++;
      gapList.push(gapSeconds);

      if (gapSeconds <= TWO_MIN) burstLen++;
      else burstLen = 1;
    } else {
      burstLen = 1;
    }

    const item: EnrichedFollowedChannel = {
      ...current,
      duration,
      previousChannelName,
      gapSeconds,
      gapFormatted,
      isRapidFollow: isRapidFollow || isInstantFollow,
      isInstantFollow,
      clusterSize: burstLen > 1 ? burstLen : undefined,
    };

    enrichedMap.set(current.channelId, item);
  }

  // Возвращаем в исходном порядке каналов
  const enriched = channels.map((c) => enrichedMap.get(c.channelId)!);

  const averageGapDays = gapsCount > 0 ? parseFloat((totalGapSeconds / gapsCount / 86400).toFixed(1)) : 0;
  const rapidPercentage = gapsCount > 0 ? Math.round((rapidCount / gapsCount) * 100) : 0;
  const minGapSeconds = gapList.length > 0 ? Math.min(...gapList) : 0;
  const maxGapSeconds = gapList.length > 0 ? Math.max(...gapList) : 0;
  const minGapDays =
    gapList.length > 0 ? parseFloat((minGapSeconds / 86400).toFixed(2)) : 0;
  const maxGapDays =
    gapList.length > 0 ? parseFloat((maxGapSeconds / 86400).toFixed(1)) : 0;
  const anomalies = computeAnomaliesFromGaps(gapList, averageGapDays);
  const chronologicalEnriched = sortedChronological.map((c) => enrichedMap.get(c.channelId)!);
  const patternReport = buildPatternReport(chronologicalEnriched, averageGapDays, anomalies, isRu);

  return {
    enriched,
    analytics: {
      totalFollows: channels.length,
      gapCount: gapsCount,
      rapidFollowsCount: rapidCount,
      instantFollowsCount: instantCount,
      rapidPercentage,
      averageGapDays,
      minGapDays,
      maxGapDays,
      anomalies,
      patternReport,
    },
  };
}
