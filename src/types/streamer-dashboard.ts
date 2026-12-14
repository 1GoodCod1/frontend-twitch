import type { LuckMode } from '../utils/luckBalance';
import type { CreateGiveawayDto, GiveawayRulesDto } from '../api/giveaways.api';
import { GiveawayType } from '../api/giveaways.api';

export type EntryMode = 'any_message' | 'keyword' | 'channel_points';

/** Данные формы создания/редактирования розыгрыша на дашборде стримера */
export interface GiveawayFormData extends Omit<CreateGiveawayDto, 'settings' | 'rules'> {
  title: string;
  description?: string;
  duration?: number;
  type: GiveawayType;
  entryMode: EntryMode;
  keyword: string;
  /** ID кастомной награды баллами канала (режим channel_points) */
  channelPointsRewardId: string;
  winnerCount: number;
  /** Баланс удачи: мягкая замена кулдауну */
  luckBalance?: LuckMode;
  rules?: GiveawayRulesDto;
}

/** Состояние стрима (онлайн/офлайн) с Twitch API */
export interface StreamerLiveState {
  live: boolean;
  title?: string;
  viewerCount?: number;
  gameName?: string;
}

export const DEFAULT_GIVEAWAY_FORM_DATA: GiveawayFormData = {
  title: '',
  description: '',
  duration: undefined as number | undefined,
  type: GiveawayType.CHAT,
  entryMode: 'keyword',
  keyword: '+',
  channelPointsRewardId: '',
  winnerCount: 1,
  luckBalance: 'standard',
  rules: {},
};
