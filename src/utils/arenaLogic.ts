import type {
  DepositItem,
  LeaderboardMetric,
  PromoCodeItem,
  ThemeVars,
  TournamentItem,
  TransactionItem,
  UserItem,
  WithdrawalItem,
} from '../types/arena';

export const DEFAULT_THEME: ThemeVars = {
  'primary-bg': '#e8ebf2',
  'secondary-bg': '#e8ebf2',
  'card-bg': '#e8ebf2',
  'text-primary': '#2d3340',
  'text-secondary': '#6b7280',
  'accent-color': '#FACC15',
  'primary-button-bg': '#3B82F6',
  'border-color': '#c2c6d2',
  'success-color': '#10B981',
  'danger-color': '#EF4444',
  'warning-color': '#F59E0B',
  'info-color': '#3B82F6',
};

export const THEME_PRESETS: Record<string, { label: string; vars: ThemeVars }> = {
  light: {
    label: 'Neo Light',
    vars: {
      'primary-bg': '#e8ebf2',
      'secondary-bg': '#e8ebf2',
      'card-bg': '#e8ebf2',
      'text-primary': '#2d3340',
      'text-secondary': '#6b7280',
      'accent-color': '#f8c015',
      'primary-button-bg': '#3b82f6',
      'border-color': '#c2c6d2',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#3b82f6',
    },
  },
  dark: {
    label: 'Neo Dark',
    vars: {
      'primary-bg': '#242832',
      'secondary-bg': '#242832',
      'card-bg': '#242832',
      'text-primary': '#edf0f7',
      'text-secondary': '#9ca3af',
      'accent-color': '#f8c015',
      'primary-button-bg': '#3b82f6',
      'border-color': '#374151',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#60a5fa',
    },
  },
  blue: {
    label: 'Ocean Blue',
    vars: {
      'primary-bg': '#dce8f7',
      'secondary-bg': '#dce8f7',
      'card-bg': '#dce8f7',
      'text-primary': '#20324d',
      'text-secondary': '#526582',
      'accent-color': '#2563eb',
      'primary-button-bg': '#2563eb',
      'border-color': '#b8cde8',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#2563eb',
    },
  },
  gaming: {
    label: 'Gaming Red',
    vars: {
      'primary-bg': '#25232b',
      'secondary-bg': '#25232b',
      'card-bg': '#25232b',
      'text-primary': '#f5f3f7',
      'text-secondary': '#a1a1aa',
      'accent-color': '#ef4444',
      'primary-button-bg': '#dc2626',
      'border-color': '#3f3b4a',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#60a5fa',
    },
  },
  emerald: {
    label: 'Emerald',
    vars: {
      'primary-bg': '#dff1e8',
      'secondary-bg': '#dff1e8',
      'card-bg': '#dff1e8',
      'text-primary': '#183a2b',
      'text-secondary': '#4b6b5c',
      'accent-color': '#10b981',
      'primary-button-bg': '#059669',
      'border-color': '#b9dac9',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#059669',
    },
  },
  purple: {
    label: 'Royal Purple',
    vars: {
      'primary-bg': '#ece5f6',
      'secondary-bg': '#ece5f6',
      'card-bg': '#ece5f6',
      'text-primary': '#392b4d',
      'text-secondary': '#6b5b82',
      'accent-color': '#8b5cf6',
      'primary-button-bg': '#6d28d9',
      'border-color': '#cec2e3',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#7c3aed',
    },
  },
  rose: {
    label: 'Rose Pink',
    vars: {
      'primary-bg': '#f6e4ea',
      'secondary-bg': '#f6e4ea',
      'card-bg': '#f6e4ea',
      'text-primary': '#4f2837',
      'text-secondary': '#7d4d60',
      'accent-color': '#ec4899',
      'primary-button-bg': '#e11d48',
      'border-color': '#dfc2cc',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#db2777',
    },
  },
  amoled: {
    label: 'AMOLED Black',
    vars: {
      'primary-bg': '#121212',
      'secondary-bg': '#121212',
      'card-bg': '#121212',
      'text-primary': '#f5f5f5',
      'text-secondary': '#a3a3a3',
      'accent-color': '#22c55e',
      'primary-button-bg': '#3b82f6',
      'border-color': '#2e2e2e',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#3b82f6',
    },
  },
  sunset: {
    label: 'Sunset Orange',
    vars: {
      'primary-bg': '#f7e8dc',
      'secondary-bg': '#f7e8dc',
      'card-bg': '#f7e8dc',
      'text-primary': '#4b2f24',
      'text-secondary': '#7a5749',
      'accent-color': '#f97316',
      'primary-button-bg': '#ea580c',
      'border-color': '#dec5b2',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#ea580c',
    },
  },
  gold: {
    label: 'Royal Gold',
    vars: {
      'primary-bg': '#eee8d8',
      'secondary-bg': '#eee8d8',
      'card-bg': '#eee8d8',
      'text-primary': '#40351e',
      'text-secondary': '#6e6043',
      'accent-color': '#d4a514',
      'primary-button-bg': '#b7791f',
      'border-color': '#d6cdb6',
      'success-color': '#10b981',
      'danger-color': '#ef4444',
      'warning-color': '#f59e0b',
      'info-color': '#b7791f',
    },
  },
};

export function formatCurrency(amount: number | null | undefined): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0.00';
  return `₹${num.toFixed(2)}`;
}

export function formatDateTime(timestamp: number | null | undefined): string {
  if (!timestamp) return 'N/A';
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || ts <= 0) return 'N/A';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function calculatePlayerPrize(
  kills: number,
  perKillPrize: number,
  extraAmount: number
): number {
  const safeKills = Number.isFinite(kills) && kills > 0 ? Math.floor(kills) : 0;
  const safePerKill = Number.isFinite(perKillPrize) && perKillPrize > 0 ? perKillPrize : 0;
  const safeExtra = Number.isFinite(extraAmount) && extraAmount > 0 ? extraAmount : 0;
  return Number((safeKills * safePerKill + safeExtra).toFixed(2));
}

export interface DashboardSummary {
  totalUsers: number;
  activeTournaments: number;
  finishedTournaments: number;
  pendingWithdrawals: number;
  completedWithdrawals: number;
  rejectedWithdrawals: number;
  totalGames: number;
  totalPromotions: number;
  totalStaff: number;
  signupSeries: Array<{ label: string; count: number; dateIso: string }>;
}

export function computeDashboardSummary(params: {
  users: UserItem[];
  tournaments: TournamentItem[];
  withdrawals: WithdrawalItem[];
  gamesCount: number;
  promotionsCount: number;
  staffCount: number;
  nowMs?: number;
}): DashboardSummary {
  const { users, tournaments, withdrawals, gamesCount, promotionsCount, staffCount, nowMs = Date.now() } = params;

  let activeTournaments = 0;
  let finishedTournaments = 0;
  for (const t of tournaments) {
    if (t.status === 'upcoming' || t.status === 'ongoing') {
      activeTournaments++;
    } else if (t.status === 'completed' || t.status === 'result' || t.status === 'cancelled') {
      finishedTournaments++;
    }
  }

  let pendingWithdrawals = 0;
  let completedWithdrawals = 0;
  let rejectedWithdrawals = 0;
  for (const w of withdrawals) {
    if (w.status === 'pending') pendingWithdrawals++;
    else if (w.status === 'completed') completedWithdrawals++;
    else if (w.status === 'rejected') rejectedWithdrawals++;
  }

  const days: Array<{ start: number; end: number; label: string; dateIso: string }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(nowMs);
    d.setDate(d.getDate() - i);
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0).getTime();
    const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
    days.push({
      start,
      end,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      dateIso: d.toISOString().slice(0, 10),
    });
  }

  const signupSeries = days.map((day) => {
    let count = 0;
    for (const u of users) {
      if (u.createdAt && u.createdAt >= day.start && u.createdAt <= day.end) {
        count++;
      }
    }
    return { label: day.label, count, dateIso: day.dateIso };
  });

  return {
    totalUsers: users.length,
    activeTournaments,
    finishedTournaments,
    pendingWithdrawals,
    completedWithdrawals,
    rejectedWithdrawals,
    totalGames: gamesCount,
    totalPromotions: promotionsCount,
    totalStaff: staffCount,
    signupSeries,
  };
}

export function computeLeaderboardRankings(
  users: UserItem[],
  metric: LeaderboardMetric
): Array<{ uid: string; rank: number; displayEarnings: number }> {
  const sorted = [...users].sort((a, b) => {
    const valA = Number(a[metric] || 0);
    const valB = Number(b[metric] || 0);
    if (valB !== valA) return valB - valA;
    return String(a.displayName || '').localeCompare(String(b.displayName || ''));
  });

  return sorted.map((u, idx) => ({
    uid: u.uid,
    rank: idx + 1,
    displayEarnings: Number(u.totalEarnings || 0),
  }));
}

export function computeUserAnalytics(params: {
  users: UserItem[];
  deposits: DepositItem[];
  tournaments: TournamentItem[];
  nowMs?: number;
}): {
  topSpenders: Array<{ uid: string; displayName: string; email: string; amount: number }>;
  mostActive: Array<{ uid: string; displayName: string; email: string; matches: number }>;
  inactiveUsers: UserItem[];
} {
  const { users, deposits, tournaments, nowMs = Date.now() } = params;
  const userMap = new Map(users.map((u) => [u.uid, u]));

  const spendMap = new Map<string, number>();
  for (const dep of deposits) {
    if (dep.status === 'completed') {
      spendMap.set(dep.userId, (spendMap.get(dep.userId) || 0) + Number(dep.amount || 0));
    }
  }
  const topSpenders = Array.from(spendMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([uid, amount]) => {
      const user = userMap.get(uid);
      return {
        uid,
        displayName: user?.displayName || uid,
        email: user?.email || '',
        amount,
      };
    });

  const activeMap = new Map<string, number>();
  for (const t of tournaments) {
    if (t.registeredPlayers) {
      for (const uid of Object.keys(t.registeredPlayers)) {
        activeMap.set(uid, (activeMap.get(uid) || 0) + 1);
      }
    }
  }
  const mostActive = Array.from(activeMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([uid, matches]) => {
      const user = userMap.get(uid);
      return {
        uid,
        displayName: user?.displayName || uid,
        email: user?.email || '',
        matches,
      };
    });

  const fifteenDaysAgo = nowMs - 15 * 24 * 60 * 60 * 1000;
  const inactiveUsers = users
    .filter((u) => !u.lastLogin || u.lastLogin < fifteenDaysAgo)
    .sort((a, b) => (a.lastLogin || 0) - (b.lastLogin || 0));

  return { topSpenders, mostActive, inactiveUsers };
}

export function filterTransactions(
  transactions: Array<TransactionItem & { userName?: string; userEmail?: string }>,
  searchTerm: string,
  typeFilter: string
) {
  const term = searchTerm.toLowerCase().trim();
  return transactions.filter((t) => {
    const hay = `${t.id} ${t.uid} ${t.userName || ''} ${t.userEmail || ''} ${t.type || ''} ${t.description || ''}`.toLowerCase();
    const type = String(t.type || '').toLowerCase();
    const matchType =
      typeFilter === 'all' ||
      (typeFilter === 'deposit' && type.includes('deposit')) ||
      (typeFilter === 'withdraw' && type.includes('withdraw')) ||
      (typeFilter === 'tournament' && type.includes('tournament')) ||
      (typeFilter === 'promo' && type.includes('promo')) ||
      (typeFilter === 'verification' && type.includes('verification'));
    return hay.includes(term) && matchType;
  });
}

export function summarizeTransactions(transactions: TransactionItem[]): {
  count: number;
  credits: number;
  debits: number;
} {
  let credits = 0;
  let debits = 0;
  for (const t of transactions) {
    const amt = Number(t.amount || 0);
    if (amt >= 0) credits += amt;
    else debits += Math.abs(amt);
  }
  return { count: transactions.length, credits, debits };
}

export function validatePromoCodePayload(input: Partial<PromoCodeItem>): string | null {
  const code = String(input.code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  if (!code) return 'Valid promo code is required.';
  if (!input.validUntil || Number(input.validUntil) <= Number(input.validFrom || 0)) {
    return 'Valid Until must be after Valid From.';
  }
  if (input.rewardMode === 'random' && Number(input.randomMax || 0) < Number(input.randomMin || 0)) {
    return 'Random Max must be greater than or equal to Random Min.';
  }
  if (Number(input.maxClaims || 0) < 1) {
    return 'Maximum Claims must be at least 1.';
  }
  return null;
}

export function isValidHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function adjustThemeHex(hex: string, amount: number): string {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return hex;
  const n = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function extractUserFcmTokens(user: Partial<UserItem> & Record<string, unknown>): string[] {
  const tokens = new Set<string>();
  const addIfValid = (val: unknown) => {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.length >= 10) tokens.add(trimmed);
    }
  };

  addIfValid(user.fcmToken);
  addIfValid(user.deviceToken);
  addIfValid(user.pushToken);

  if (Array.isArray(user.fcmTokens)) {
    for (const t of user.fcmTokens) addIfValid(t);
  } else if (user.fcmTokens && typeof user.fcmTokens === 'object') {
    for (const [k, v] of Object.entries(user.fcmTokens as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim().length >= 10) {
        tokens.add(v.trim());
      } else if (v === true && k.trim().length >= 10) {
        tokens.add(k.trim());
      }
    }
  }

  return [...tokens];
}

export function resolveFcmImageUrl(imageUrl: string | null | undefined, appUrl?: string): string | undefined {
  const raw = String(imageUrl || '').trim();
  if (!raw) return undefined;
  if (isValidHttpUrl(raw)) return raw;
  if (raw.startsWith('/') && appUrl && isValidHttpUrl(appUrl)) {
    const base = appUrl.replace(/\/+$/, '');
    const resolved = `${base}${raw}`;
    if (isValidHttpUrl(resolved)) return resolved;
  }
  return undefined;
}

export interface FirebaseAuthUserMeta {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  creationTime?: string | null;
  lastSignInTime?: string | null;
}

export function mergeUserWithAuthProfile(
  rawUser: Record<string, unknown> | null | undefined,
  uid: string,
  authMeta?: FirebaseAuthUserMeta
): Record<string, unknown> {
  const user = rawUser && typeof rawUser === 'object' ? rawUser : {};
  const cleanStr = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

  const resolvedEmail = cleanStr(user.email) || cleanStr(authMeta?.email);
  const emailHandle = resolvedEmail && resolvedEmail.includes('@') ? resolvedEmail.split('@')[0] : '';
  const resolvedDisplayName =
    cleanStr(user.displayName) ||
    cleanStr(user.name) ||
    cleanStr(user.username) ||
    cleanStr(user.userName) ||
    cleanStr(authMeta?.displayName) ||
    emailHandle;

  const resolvedPhone = cleanStr(user.phoneNumber) || cleanStr(authMeta?.phoneNumber);
  const parsedCreated =
    Number(user.createdAt) ||
    (authMeta?.creationTime ? Date.parse(authMeta.creationTime) : 0);
  const parsedLastLogin =
    Number(user.lastLogin) ||
    (authMeta?.lastSignInTime ? Date.parse(authMeta.lastSignInTime) : 0);

  return {
    ...user,
    uid,
    email: resolvedEmail,
    displayName: resolvedDisplayName,
    ...(resolvedPhone ? { phoneNumber: resolvedPhone } : {}),
    ...(Number.isFinite(parsedCreated) && parsedCreated > 0 ? { createdAt: parsedCreated } : {}),
    ...(Number.isFinite(parsedLastLogin) && parsedLastLogin > 0 ? { lastLogin: parsedLastLogin } : {}),
    balance: Number(user.balance ?? 0),
    winningCash: Number(user.winningCash ?? 0),
    bonusCash: Number(user.bonusCash ?? 0),
    status: cleanStr(user.status) || 'active',
  };
}

export function extractMatchCode(input?: string | null): string | null {
  const raw = String(input || '').trim();
  if (!raw) return null;
  const hashMatch = raw.match(/#(\d{4,6})\b/);
  if (hashMatch) return `#${hashMatch[1]}`;
  return null;
}

export function normalizeMatchCodeDigits(input?: string | null): string | null {
  const raw = String(input || '').trim();
  if (!raw) return null;
  const hashMatch = raw.match(/#(\d{4,6})\b/);
  if (hashMatch) return hashMatch[1];
  const pureDigits = raw.replace(/^#/, '');
  if (/^\d{4,6}$/.test(pureDigits)) return pureDigits;
  return null;
}

export function collectUsedMatchCodes(
  tournaments: Array<{ matchCode?: string | null; name?: string | null }>,
  usedRegistry?: Record<string, unknown> | string[] | null
): Set<string> {
  const used = new Set<string>();
  const addFromValue = (val: unknown) => {
    if (typeof val === 'string') {
      const digits = normalizeMatchCodeDigits(val);
      if (digits) used.add(digits);
    } else if (val && typeof val === 'object' && 'code' in val) {
      const digits = normalizeMatchCodeDigits((val as { code?: string }).code);
      if (digits) used.add(digits);
    }
  };

  for (const t of tournaments || []) {
    addFromValue(t.matchCode);
    const inName = extractMatchCode(t.name);
    if (inName) addFromValue(inName);
  }

  if (Array.isArray(usedRegistry)) {
    for (const item of usedRegistry) addFromValue(item);
  } else if (usedRegistry && typeof usedRegistry === 'object') {
    for (const [k, v] of Object.entries(usedRegistry)) {
      addFromValue(k);
      addFromValue(v);
    }
  }

  return used;
}

export function generateUniqueMatchCode(
  usedCodes: Set<string>,
  randomFn: () => number = Math.random
): string {
  // Try random 4-digit codes in 1000..9999 first
  for (let attempt = 0; attempt < 250; attempt++) {
    const candidateNum = 1000 + Math.floor(randomFn() * 9000);
    const candidate = String(candidateNum);
    if (!usedCodes.has(candidate)) {
      return `#${candidate}`;
    }
  }
  // Deterministic fallback scan across 1000..9999 if random attempts collide
  for (let n = 1000; n <= 9999; n++) {
    const candidate = String(n);
    if (!usedCodes.has(candidate)) {
      return `#${candidate}`;
    }
  }
  // Extend to 5+ digits if all 9,000 4-digit codes have been exhausted
  let n = 10000;
  while (usedCodes.has(String(n))) {
    n += 1;
  }
  return `#${n}`;
}

export function ensureTournamentNameWithCode(
  rawName: string,
  uniqueCode: string,
  replaceCollidingCode = false
): { name: string; matchCode: string } {
  const trimmed = String(rawName || '').trim();
  const existingCode = extractMatchCode(trimmed);
  if (existingCode) {
    if (replaceCollidingCode && existingCode !== uniqueCode) {
      const replaced = trimmed.replace(existingCode, uniqueCode).replace(/\s{2,}/g, ' ').trim();
      return { name: replaced, matchCode: uniqueCode };
    }
    return { name: trimmed, matchCode: existingCode };
  }
  const combined = trimmed ? `${trimmed} ${uniqueCode}` : uniqueCode;
  return { name: combined, matchCode: uniqueCode };
}

export function filterTournamentsByCode(tournaments: TournamentItem[], query: string): TournamentItem[] {
  const raw = String(query || '').trim().toLowerCase();
  if (!raw) return tournaments;
  const digitsQuery = raw.replace(/^#/, '').trim();

  const matches = tournaments.filter((t) => {
    const code = (t.matchCode || extractMatchCode(t.name) || '').toLowerCase();
    const codeDigits = code.replace(/^#/, '');
    const nameLower = String(t.name || '').toLowerCase();
    const idLower = String(t.id || '').toLowerCase();
    return (
      (code && (code.includes(raw) || codeDigits.includes(digitsQuery))) ||
      nameLower.includes(raw) ||
      (digitsQuery.length > 0 && nameLower.includes(`#${digitsQuery}`)) ||
      idLower.includes(raw)
    );
  });

  // Sort exact code matches to the very top
  return [...matches].sort((a, b) => {
    const aDigits = (a.matchCode || extractMatchCode(a.name) || '').replace(/^#/, '').toLowerCase();
    const bDigits = (b.matchCode || extractMatchCode(b.name) || '').replace(/^#/, '').toLowerCase();
    const aExact = aDigits === digitsQuery ? 0 : 1;
    const bExact = bDigits === digitsQuery ? 0 : 1;
    return aExact - bExact;
  });
}

