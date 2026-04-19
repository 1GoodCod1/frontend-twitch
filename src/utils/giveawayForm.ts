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
  return {
    title: formData.title || defaultTitle || `Розыгрыш ${new Date().toLocaleDateString()}`,
    description: formData.description || undefined,
    duration: formData.duration ?? 0,
    type: formData.type,
    settings: {
      entryMode: formData.entryMode,
      keyword: formData.entryMode === 'keyword' ? (formData.keyword || '+') : '',
      winnerCount: formData.winnerCount || 1,
      ...(formData.entryMode === 'channel_points'
        ? { channelPointsRewardId: (formData.channelPointsRewardId || '').trim() }
        : {}),
    },
    rules: rulesPayload,
  };
}
