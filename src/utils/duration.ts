export interface DurationParts {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  /** Готовые подписи для отображения, только ненулевые + минуты */
  segments: Array<{ value: number; label: string }>;
}

export interface DurationLabels {
  y: string;
  mo: string;
  d: string;
  h: string;
  min: string;
}

const EN_DURATION_LABELS: DurationLabels = { y: 'y', mo: 'mo', d: 'd', h: 'h', min: 'min' };

function getDurationParts(fromDate: Date | string, labels: DurationLabels): DurationParts {
  const from = typeof fromDate === 'string' ? new Date(fromDate) : fromDate;
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - from.getTime());
  const totalMinutes = Math.floor(diffMs / (1000 * 60));
  const minutes = totalMinutes % 60;
  const totalHours = Math.floor(totalMinutes / 60);
  const hours = totalHours % 24;
  const totalDays = Math.floor(totalHours / 24);
  const days = totalDays % 30;
  const totalMonths = Math.floor(totalDays / 30);
  const months = totalMonths % 12;
  const years = Math.floor(totalMonths / 12);

  const segments: Array<{ value: number; label: string }> = [];
  if (years > 0) segments.push({ value: years, label: labels.y });
  if (months > 0) segments.push({ value: months, label: labels.mo });
  if (days > 0) segments.push({ value: days, label: labels.d });
  if (hours > 0) segments.push({ value: hours, label: labels.h });
  segments.push({ value: minutes, label: labels.min });

  return { years, months, days, hours, minutes, segments };
}

/**
 * Форматирует длительность от даты в прошлом до сейчас: годы, месяцы, дни, часы, минуты.
 * Компактный вид: "2 г 10 мес 5 д 3 ч 17 мин".
 */
export function formatDurationToMinutes(fromDate: Date | string, labels = EN_DURATION_LABELS): string {
  const { segments } = getDurationParts(fromDate, labels);
  return segments.map((s) => `${s.value} ${s.label}`).join(' ');
}

/** Возвращает части длительности для визуального отображения (сегменты, блоки). */
export function getDurationSegments(
  fromDate: Date | string,
  labels: DurationLabels = EN_DURATION_LABELS,
): DurationParts['segments'] {
  return getDurationParts(fromDate, labels).segments;
}
