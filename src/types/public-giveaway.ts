export type PublicGiveawayEntryStatus = 'active' | 'ended';

export interface ActivePublicGiveaway {
  id: string;
  ownerToken: string;
  keyword: string;
  anyMessage: boolean;
  channelLogin: string;
  winnersCount: number;
  endsAt?: number;
  status?: PublicGiveawayEntryStatus;
}

export type EntryMode = 'keyword' | 'any';
