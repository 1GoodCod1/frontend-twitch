import type { CreateGiveawayDto, Giveaway, GiveawayRulesDto } from '../api/giveaways.api';
import type { GiveawayFormData } from '../types/streamer-dashboard';
import { giveawayTitle } from '../utils/giveawayTitle';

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
    r.neverWonOnly === true ||
    r.messagesMin != null ||
    r.watchtimeMin != null ||
    r.cooldownHours != null
  );
}

/** Собирает DTO для создания розыгрыша из данных формы */
export function buildCreateGiveawayDto(formData: GiveawayFormData, defaultTitle?: string): CreateGiveawayDto {
  const rulesPayload = hasRules(formData) ? formData.rules : undefined;
  // Кламп на всякий случай — UI и так ограничивает 1..3, но оставляем guard.
  const winnersCount = Math.min(3, Math.max(1, formData.winnerCount || 1));
  return {
    title: (formData.title ?? '').trim() || defaultTitle || '',
    description: formData.description || undefined,
    duration: formData.duration ?? 0,
    type: formData.type,
    winnersCount,
    settings: {
      entryMode: formData.entryMode,
      keyword: formData.entryMode === 'keyword' ? (formData.keyword || '+') : '',
      luckBalance: formData.luckBalance ?? 'standard',
      ...(formData.entryMode === 'channel_points'
        ? { channelPointsRewardId: (formData.channelPointsRewardId || '').trim() }
        : {}),
    },
    rules: rulesPayload,
  };
}

/** Повтор розыгрыша берёт настройки того розыгрыша, который только что закончился, а не форму рядом. */
export function giveawayToCreateDto(giveaway: Giveaway, defaultTitle?: string): CreateGiveawayDto {
  const settings = (giveaway.settings ?? {}) as Record<string, unknown>;
  const entryMode = typeof settings.entryMode === 'string' ? settings.entryMode : 'keyword';
  const keyword = typeof settings.keyword === 'string' ? settings.keyword : '+';
  const rewardId = typeof settings.channelPointsRewardId === 'string' ? settings.channelPointsRewardId.trim() : '';
  const rules = rulesFromGiveaway(giveaway);
  return {
    // Повтор: своё название переносим, подставленное сайтом («Розыгрыш 12.12.2026») — нет
    title: giveawayTitle(giveaway.title) || defaultTitle || '',
    description: giveaway.description || undefined,
    duration: giveaway.duration ?? 0,
    type: giveaway.type,
    winnersCount: Math.min(3, Math.max(1, giveaway.winnersCount || 1)),
    settings: {
      entryMode,
      keyword: entryMode === 'keyword' ? keyword || '+' : '',
      // Старые розыгрыши без режима повторяются уже с балансом по умолчанию
      luckBalance: typeof settings.luckBalance === 'string' ? settings.luckBalance : 'standard',
      ...(entryMode === 'channel_points' && rewardId ? { channelPointsRewardId: rewardId } : {}),
    },
    ...(rules ? { rules } : {}),
  };
}

function rulesFromGiveaway(giveaway: Giveaway): GiveawayRulesDto | undefined {
  const rules = giveaway.rules;
  if (!rules) return undefined;
  const payload: GiveawayRulesDto = {};
  if (rules.accountAgeDaysMin != null) payload.accountAgeDaysMin = rules.accountAgeDaysMin;
  if (rules.followWithinDays != null) payload.followWithinDays = rules.followWithinDays;
  if (rules.subOnly) payload.subOnly = true;
  if (rules.excludeVip) payload.excludeVip = true;
  if (rules.excludeMod) payload.excludeMod = true;
  if (rules.neverWonOnly) payload.neverWonOnly = true;
  if (rules.messagesMin != null) payload.messagesMin = rules.messagesMin;
  if (rules.watchtimeMinMinutes != null) payload.watchtimeMin = rules.watchtimeMinMinutes;
  if (rules.cooldownHours != null) payload.cooldownHours = rules.cooldownHours;
  return Object.keys(payload).length > 0 ? payload : undefined;
}
