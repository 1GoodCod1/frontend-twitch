export type PublicGiveawayEntryStatus = 'active' | 'ended';

export interface ActivePublicGiveaway {
  id: string;
  ownerToken: string;
  keyword: string;
  anyMessage: boolean;
  channelLogin: string;
  winnersCount: number;
  endsAt?: number;
  /** ms epoch старта — для таймера «сколько идёт» (счёт вверх с 00:00). */
  createdAt?: number;
  status?: PublicGiveawayEntryStatus;
}

export type EntryMode = 'keyword' | 'any';
