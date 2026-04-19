import type { CreateGiveawayDto, GiveawayRulesDto } from '../api/giveaways.api';
import { GiveawayType } from '../api/giveaways.api';

export type EntryMode = 'any_message' | 'keyword';

/** Данные формы создания/редактирования розыгрыша на дашборде стримера */
export interface GiveawayFormData extends Omit<CreateGiveawayDto, 'settings' | 'rules'> {
  title: string;
  description?: string;
  duration?: number;
  type: GiveawayType;
  entryMode: EntryMode;
  keyword: string;
  winnerCount: number;
  battlesMode: boolean;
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
  winnerCount: 1,
  battlesMode: false,
  rules: {},
};
