export type TournamentStatus = 'upcoming' | 'ongoing' | 'completed' | 'result' | 'cancelled';
export type TournamentMode = 'Solo' | 'Duo' | 'Squad';
export type SlotType = 'disabled' | 'individual' | 'team';
export type LeaderboardMetric = 'totalEarnings' | 'winningCash' | 'wonMatches' | 'totalMatches';

export interface AdminConfig {
  setupComplete: boolean;
  adminUid: string;
  email: string;
  createdAt?: number;
}

export interface GameItem {
  id: string;
  name: string;
  imageUrl: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface PromotionItem {
  id: string;
  imageUrl: string;
  link?: string | null;
  createdAt?: number;
  updatedAt?: number;
}

export interface RegisteredPlayerEntry {
  uid?: string;
  username: string;
  gameUid: string;
  joinedAt: number;
  teammateUsername?: string;
  teammateGameUid?: string;
  teammates?: Array<{ username: string; gameUid: string }>;
  slots?: Array<string | number>;
}

export interface TournamentItem {
  id: string;
  gameId: string;
  name: string;
  matchCode?: string;
  startTime: number;
  status: TournamentStatus;
  entryFee: number;
  prizePool: number;
  perKillPrize: number;
  maxPlayers: number;
  bannerUrl?: string | null;
  mode: TournamentMode;
  tags: string[];
  description: string;
  roomId?: string | null;
  roomPassword?: string | null;
  showIdPass: boolean;
  slotConfig: {
    type: SlotType;
    slotsPerEntry: number;
    totalSlots: number;
  };
  registeredPlayers?: Record<string, RegisteredPlayerEntry>;
  winningsCredited?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface UserNotificationItem {
  id?: string;
  title: string;
  message: string;
  imageUrl?: string | null;
  timestamp: number;
}

export interface UserItem {
  uid: string;
  email: string;
  displayName: string;
  username?: string;
  phoneNumber?: string;
  balance: number;
  winningCash: number;
  bonusCash: number;
  status: 'active' | 'blocked';
  createdAt?: number;
  lastLogin?: number;
  referralCode?: string;
  referredBy?: string;
  referralEarnings?: number;
  totalEarnings?: number;
  totalMatches?: number;
  wonMatches?: number;
  gameUid?: string;
  leaderboardRank?: number | null;
  leaderboardDisplayEarnings?: number | null;
  accountVerified?: boolean;
  isAdmin?: boolean;
  fcmToken?: string;
  fcmTokens?: string[] | Record<string, unknown>;
  matchHistory?: Record<string, {
    tournamentName: string;
    rank: number;
    kills: number;
    earnings: number;
    date: number;
  }>;
  notifications?: Record<string, UserNotificationItem>;
}

export interface StaffItem {
  uid: string;
  email: string;
  name: string;
  status: 'active' | 'blocked';
  createdAt?: number;
  addedBy?: string;
}

export interface WithdrawalItem {
  id: string;
  userId: string;
  amount: number;
  status: 'pending' | 'completed' | 'rejected';
  method?: string;
  methodDetails?: {
    methodName?: string;
    accountInfo?: string;
  };
  requestTimestamp: number;
  processedAt?: number;
  processedBy?: string;
  adminNote?: string;
  rejectReason?: string;
}

export interface VerificationRequestItem {
  uid: string;
  userName?: string;
  email?: string;
  freeFireName: string;
  freeFireUid: string;
  freeFireLevel?: string;
  screenshotUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: number;
  processedAt?: number;
  adminNote?: string;
}

export interface UserBankItem {
  uid: string;
  method: string;
  accountHolder: string;
  accountId?: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  createdAt?: number;
  updatedAt?: number;
  updatedBy?: string;
}

export interface TransactionItem {
  id: string;
  uid: string;
  type: string;
  amount: number;
  description: string;
  status?: string;
  timestamp: number;
  balanceAfter?: number;
  adminUid?: string;
  withdrawalId?: string;
  tournamentId?: string;
  details?: Record<string, unknown>;
}

export interface ReferralItem {
  id: string;
  referrerUid: string;
  referrerEmail?: string;
  referredUid: string;
  referredEmail?: string;
  status: 'pending' | 'credited';
  timestamp: number;
  creditedAt?: number;
  bonusAmount?: number;
}

export interface PromoCodeItem {
  code: string;
  validFrom: number;
  validUntil: number;
  maxClaims: number;
  rewardMode: 'fixed' | 'random' | 'tiered';
  fixedAmount: number;
  randomMin: number;
  randomMax: number;
  tierRewards: number[];
  defaultTierAmount: number;
  eligibility: 'all' | 'meta';
  depositRequired: boolean;
  requiresTelegram: boolean;
  requiresWhatsapp: boolean;
  active: boolean;
  claimCount: number;
  createdAt?: number;
  updatedAt?: number;
  createdBy?: string;
}

export interface PushStats {
  targetedTokens: number;
  sentCount: number;
  failedCount: number;
  topicSent?: boolean;
  sentAt?: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  imageUrl?: string | null;
  timestamp: number;
  pushStats?: PushStats;
}

export interface DepositItem {
  id: string;
  userId: string;
  amount: number;
  status: string;
  timestamp: number;
}

export type ThemeVars = Record<
  | 'primary-bg'
  | 'secondary-bg'
  | 'card-bg'
  | 'text-primary'
  | 'text-secondary'
  | 'accent-color'
  | 'primary-button-bg'
  | 'border-color'
  | 'success-color'
  | 'danger-color'
  | 'warning-color'
  | 'info-color',
  string
>;

export interface SocialLinkItem {
  enabled: boolean;
  label: string;
  url: string;
}

export type SocialLinksMap = Record<
  'telegram' | 'youtube' | 'facebook' | 'instagram' | 'whatsapp' | 'other',
  SocialLinkItem
>;

export interface AppSettings {
  appName: string;
  logoUrl: string;
  signupBonus: number;
  minWithdraw: number;
  referralBonus: number;
  supportContact: string;
  zapKey: string;
  referralWebsiteUrl: string;
  vBadgeMonthlyPrice: number;
  metaVerifyMonthlyPrice: number;
  defaultTournamentSlots: number;
  policyPrivacy: string;
  policyTerms: string;
  policyRefund: string;
  policyFairPlay: string;
  socialCommunityLabel: string;
  socialLinks: SocialLinksMap;
  autoLeaderboard?: {
    enabled: boolean;
    metric: LeaderboardMetric;
    updatedAt?: number;
  };
  leaderboard?: {
    showAllUsers: boolean;
    updatedAt?: number;
  };
  auth?: {
    googleEnabled: boolean;
    emailVerification: boolean;
    updatedAt?: number;
  };
  theme?: ThemeVars | null;
  lastUpdated?: number;
}

export interface ArenaDatabaseSnapshot {
  games: Record<string, Omit<GameItem, 'id'>>;
  promotions: Record<string, Omit<PromotionItem, 'id'>>;
  tournaments: Record<string, Omit<TournamentItem, 'id'>>;
  users: Record<string, Omit<UserItem, 'uid'>>;
  staff: Record<string, Omit<StaffItem, 'uid'>>;
  withdrawals: Record<string, Omit<WithdrawalItem, 'id'>>;
  verificationRequests: Record<string, Omit<VerificationRequestItem, 'uid'>>;
  userBanks: Record<string, Omit<UserBankItem, 'uid'>>;
  transactions: Record<string, Record<string, Omit<TransactionItem, 'id' | 'uid'>>>;
  pendingReferrals: Record<string, Omit<ReferralItem, 'id'>>;
  promoCodes: Record<string, PromoCodeItem>;
  notifications: Record<string, Omit<NotificationItem, 'id'>>;
  deposits: Record<string, Omit<DepositItem, 'id'>>;
  usedMatchCodes?: Record<string, { code: string; tournamentId?: string; createdAt: number }>;
  settings: Partial<AppSettings>;
}
