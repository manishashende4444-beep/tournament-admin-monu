import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AppSettings,
  DepositItem,
  GameItem,
  NotificationItem,
  PromoCodeItem,
  PromotionItem,
  ReferralItem,
  RegisteredPlayerEntry,
  StaffItem,
  TournamentItem,
  TransactionItem,
  UserBankItem,
  UserItem,
  VerificationRequestItem,
  WithdrawalItem,
} from '../types/arena';
import { formatCurrency, formatDateTime } from '../utils/arenaLogic';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export interface PushDeliveryResult {
  fcmEnabled: boolean;
  targetedTokens: number;
  sentCount: number;
  failedCount: number;
  topicSent: boolean;
  invalidTokens: string[];
  errors: string[];
}

export interface BootstrapPayload {
  games: GameItem[];
  promotions: PromotionItem[];
  tournaments: TournamentItem[];
  users: UserItem[];
  staff: StaffItem[];
  withdrawals: WithdrawalItem[];
  verificationRequests: VerificationRequestItem[];
  userBanks: UserBankItem[];
  transactionsRaw: Record<string, Record<string, Omit<TransactionItem, 'id' | 'uid'>>>;
  pendingReferrals: ReferralItem[];
  promoCodes: PromoCodeItem[];
  notifications: NotificationItem[];
  deposits: DepositItem[];
  usedMatchCodes?: string[];
  nextMatchCode?: string;
  settings: AppSettings;
  backend: {
    mode: 'firebase-rtdb' | 'firebase-firestore' | 'local-fallback';
    projectId: string;
    databaseUrl: string;
    androidPackageName?: string;
    fcmReady?: boolean;
    firebaseConnected: boolean;
  };
  push?: {
    fcmReady: boolean;
    androidPackageName: string;
    registeredDevicesCount: number;
  };
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    const errMsg = (data as { error?: string })?.error || `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  getAuthStatus: () =>
    apiRequest<{
      setupComplete: boolean;
      existingProjectData?: boolean;
      appName: string;
      logoUrl: string;
      backend: BootstrapPayload['backend'];
    }>('/api/auth/status'),

  setupAdmin: (email: string, password: string) =>
    apiRequest<{ ok: boolean; email: string; adminUid: string }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  loginAdmin: (email: string, password: string) =>
    apiRequest<{ token: string; admin: { uid: string; email: string } }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getBootstrap: () => apiRequest<BootstrapPayload>('/api/bootstrap'),

  seedData: () => apiRequest<{ ok: boolean }>('/api/seed', { method: 'POST' }),

  uploadImage: async (file: File): Promise<string> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });
    const res = await apiRequest<{ url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl, fileName: file.name }),
    });
    return res.url;
  },

  createGame: (payload: { name: string; imageUrl: string }) =>
    apiRequest<{ id: string }>('/api/games', { method: 'POST', body: JSON.stringify(payload) }),
  updateGame: (id: string, payload: { name: string; imageUrl: string }) =>
    apiRequest<{ ok: boolean }>(`/api/games/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteGame: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/games/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createPromotion: (payload: { imageUrl: string; link: string | null }) =>
    apiRequest<{ id: string }>('/api/promotions', { method: 'POST', body: JSON.stringify(payload) }),
  updatePromotion: (id: string, payload: { imageUrl: string; link: string | null }) =>
    apiRequest<{ ok: boolean }>(`/api/promotions/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deletePromotion: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/promotions/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getNextMatchCode: () =>
    apiRequest<{ code: string; usedMatchCodes: string[] }>('/api/tournaments/next-code'),
  createTournament: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; matchCode?: string; name?: string }>('/api/tournaments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTournament: (id: string, payload: Record<string, unknown>) =>
    apiRequest<{ ok: boolean }>(`/api/tournaments/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteTournament: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/tournaments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  creditTournamentWinnings: (
    id: string,
    entries: Array<{ uid: string; kills: number; extraAmount: number; rank: number }>
  ) =>
    apiRequest<{ ok: boolean; totalCredited: number; playersCredited: number }>(
      `/api/tournaments/${encodeURIComponent(id)}/credit-winnings`,
      { method: 'POST', body: JSON.stringify({ entries }) }
    ),

  createUser: (payload: { displayName: string; email: string; password: string; initialBalance: number }) =>
    apiRequest<{ user: UserItem }>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
  updateUserBalance: (uid: string, payload: { amount: number; type: string; reason: string }) =>
    apiRequest<{ ok: boolean; balance: number; winningCash: number; bonusCash: number }>(
      `/api/users/${encodeURIComponent(uid)}/balance`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  setUserStatus: (uid: string, status: 'active' | 'blocked') =>
    apiRequest<{ ok: boolean; status: string }>(`/api/users/${encodeURIComponent(uid)}/status`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    }),
  notifyUser: (uid: string, payload: { title: string; message: string; imageUrl?: string | null }) =>
    apiRequest<{ ok: boolean; pushResult: PushDeliveryResult }>(`/api/users/${encodeURIComponent(uid)}/notify`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteUser: (uid: string) =>
    apiRequest<{ ok: boolean }>(`/api/users/${encodeURIComponent(uid)}`, { method: 'DELETE' }),

  saveManualLeaderboard: (
    entries: Array<{ uid: string; rank: number | null; displayEarnings: number | null }>
  ) =>
    apiRequest<{ ok: boolean }>('/api/leaderboard/manual', {
      method: 'POST',
      body: JSON.stringify({ entries }),
    }),
  runAutoLeaderboard: (enabled: boolean, metric: string) =>
    apiRequest<{ ok: boolean; rankedCount: number }>('/api/leaderboard/auto', {
      method: 'POST',
      body: JSON.stringify({ enabled, metric }),
    }),

  processVerification: (uid: string, action: 'approved' | 'rejected', note: string) =>
    apiRequest<{ ok: boolean }>(`/api/verifications/${encodeURIComponent(uid)}/process`, {
      method: 'POST',
      body: JSON.stringify({ action, note }),
    }),

  createStaff: (payload: { name: string; email: string; password: string }) =>
    apiRequest<{ staff: StaffItem }>('/api/staff', { method: 'POST', body: JSON.stringify(payload) }),
  updateStaff: (uid: string, payload: { name?: string; status?: 'active' | 'blocked' }) =>
    apiRequest<{ ok: boolean }>(`/api/staff/${encodeURIComponent(uid)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetStaffPassword: (uid: string) =>
    apiRequest<{ ok: boolean; message: string }>(
      `/api/staff/${encodeURIComponent(uid)}/reset-password`,
      { method: 'POST' }
    ),
  deleteStaff: (uid: string) =>
    apiRequest<{ ok: boolean }>(`/api/staff/${encodeURIComponent(uid)}`, { method: 'DELETE' }),

  sendGlobalNotification: (payload: {
    title: string;
    message: string;
    imageUrl?: string | null;
    targetMode?: 'all' | 'user';
    targetUid?: string;
    topic?: string | null;
  }) =>
    apiRequest<{ id: string; pushResult: PushDeliveryResult }>('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteGlobalNotification: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  processWithdrawal: (id: string, action: 'approve' | 'reject', noteOrReason: string) =>
    apiRequest<{ ok: boolean }>(`/api/withdrawals/${encodeURIComponent(id)}/process`, {
      method: 'POST',
      body: JSON.stringify({ action, noteOrReason }),
    }),

  updateUserBank: (uid: string, payload: Partial<UserBankItem>) =>
    apiRequest<{ ok: boolean }>(`/api/user-banks/${encodeURIComponent(uid)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteUserBank: (uid: string) =>
    apiRequest<{ ok: boolean }>(`/api/user-banks/${encodeURIComponent(uid)}`, { method: 'DELETE' }),

  creditReferral: (id: string) =>
    apiRequest<{ ok: boolean; bonus: number }>(`/api/referrals/${encodeURIComponent(id)}/credit`, {
      method: 'POST',
    }),

  savePromoCode: (payload: Partial<PromoCodeItem>) =>
    apiRequest<{ ok: boolean; promoCode: PromoCodeItem }>('/api/promo-codes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePromoCode: (code: string) =>
    apiRequest<{ ok: boolean }>(`/api/promo-codes/${encodeURIComponent(code)}`, {
      method: 'DELETE',
    }),

  updateSettings: (patch: Partial<AppSettings>) =>
    apiRequest<{ ok: boolean }>('/api/settings', { method: 'PUT', body: JSON.stringify(patch) }),
};

export function exportUsersPdf(users: UserItem[], appName: string) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(`${appName || 'FIRE X ARENA'} — User Directory`, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 24);

  autoTable(doc, {
    head: [['#', 'Display Name', 'Email', 'Balance', 'Status']],
    body: users.map((u, idx) => [
      idx + 1,
      u.displayName || 'N/A',
      u.email || 'N/A',
      formatCurrency(u.balance),
      u.status || 'active',
    ]),
    startY: 30,
    theme: 'grid',
    headStyles: { fillColor: [234, 88, 12] },
  });

  doc.save(`fire-x-arena-users-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportTournamentPlayersPdf(
  tournamentName: string,
  players: Array<{ uid: string; user: UserItem | undefined; reg: RegisteredPlayerEntry }>
) {
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.text(`Players: ${tournamentName}`, 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 24);

  autoTable(doc, {
    head: [['Registered By', 'Player 1', 'Game UID', 'Teammates', 'Joined At']],
    body: players.map(({ uid, user, reg }) => {
      const tmList = Array.isArray(reg.teammates)
        ? reg.teammates.map((t) => `${t.username} (${t.gameUid})`).join(', ')
        : reg.teammateUsername
          ? `${reg.teammateUsername} (${reg.teammateGameUid || 'N/A'})`
          : 'Solo';
      const slots = Array.isArray(reg.slots) && reg.slots.length > 0 ? ` [Slots: ${reg.slots.join(',')}]` : '';
      return [
        `${user?.displayName || uid} (${user?.email || 'N/A'})`,
        `${reg.username || 'N/A'}${slots}`,
        reg.gameUid || 'N/A',
        tmList,
        formatDateTime(reg.joinedAt),
      ];
    }),
    startY: 30,
    theme: 'striped',
    headStyles: { fillColor: [234, 88, 12] },
  });

  doc.save(`players-${tournamentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
}
