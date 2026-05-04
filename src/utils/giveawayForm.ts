import type { CreateGiveawayDto } from '../api/giveaways.api';
import type { GiveawayFormData } from '../types/streamer-dashboard';

/** Проверяет, заданы ли какие-либо правила участия */
export function hasRules(formData: GiveawayFormData): boolean {
  const r = formData.rules;
  if (!r) return false;
  return (
    r.followWithinDays != null ||
    r.accountAgeDaysMin != null ||
    r.subOnly === true ||
    r.excludeVip === true ||
    r.excludeMod === true ||
    r.messagesMin != null
  );
}

/** Собирает DTO для создания розыгрыша из данных формы */
export function buildCreateGiveawayDto(formData: GiveawayFormData, defaultTitle?: string): CreateGiveawayDto {
  const rulesPayload = hasRules(formData) ? formData.rules : undefined;
  // Кламп на всякий случай — UI и так ограничивает 1..3, но оставляем guard.
  const winnersCount = Math.min(3, Math.max(1, formData.winnerCount || 1));
  return {
    title: formData.title || defaultTitle || `Giveaway ${new Date().toLocaleDateString('en-US')}`,
    description: formData.description || undefined,
    duration: formData.duration ?? 0,
    type: formData.type,
    winnersCount,
    settings: {
      entryMode: formData.entryMode,
      keyword: formData.entryMode === 'keyword' ? (formData.keyword || '+') : '',
      ...(formData.entryMode === 'channel_points'
        ? { channelPointsRewardId: (formData.channelPointsRewardId || '').trim() }
        : {}),
    },
    rules: rulesPayload,
  };
}
