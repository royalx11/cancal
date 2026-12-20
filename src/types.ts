export interface StaffPermissions {
  addGame?: boolean;
  matches?: boolean;
  notices?: boolean;
  sliders?: boolean;
}

export interface StaffProfile {
  email?: string;
  name?: string;
  active?: boolean;
  permissions?: StaffPermissions;
}

export interface GameCategory {
  id: string;
  title: string;
  subTitle?: string;
  imageUrl?: string;
}

export type MatchStatus = 'Upcoming' | 'Ongoing' | 'Result' | 'Cancelled';

export type MatchType = 'Solo' | 'Duo' | 'Squad';
export type MatchVersion = 'TPP' | 'FPP';

export interface PlayerEntry {
  slot?: number | string;
  gameName?: string;
  username?: string;
  teamNumber?: number | string;
  position?: string;
  kills?: number;
  winning?: number;
  paid?: boolean;
  [key: string]: unknown;
}

export interface MatchRecord {
  id: string;
  categoryTitle?: string;
  categoryId?: string;
  matchTitle?: string;
  matchTime?: string;
  scheduledTimestamp?: number;
  imageUrl?: string;
  logoUrl?: string;
  ytLiveUrl?: string;
  map?: string;
  totalPrize?: number;
  winningPrize?: number;
  entryFee?: number;
  perKill?: number;
  slot?: number;
  currentPlayers?: number;
  matchType?: MatchType | string;
  version?: MatchVersion | string;
  status?: MatchStatus | string;
  prizes?: string;
  aboutMatch?: string;
  matchCode?: number;
  createdAt?: number;
  roomId?: string;
  roomPassword?: string;
  joinedUsers?: Record<string, PlayerEntry>;
  joinedPlayers?: Record<string, PlayerEntry>;
  participants?: Record<string, PlayerEntry>;
}

export interface MergedPlayer extends PlayerEntry {
  uid: string;
  kills: number;
  winning: number;
  inJoinedUsers: boolean;
  inJoinedPlayers: boolean;
}

export interface RoomDetails {
  roomId: string;
  password: string;
  cat: string;
  updatedAt: number;
}

export interface NoticeRecord {
  id: string;
  text: string;
  date: string;
}

export interface SliderRecord {
  id: string;
  imageUrl: string;
  link?: string;
}

export type NavSectionId = 'addGame' | 'matches' | 'notices' | 'sliders';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}
