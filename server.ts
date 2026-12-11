import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { arenaStore } from './server/firebaseStore.ts';
import { createSeedArenaData } from './server/seedData.ts';
import {
  calculatePlayerPrize,
  collectUsedMatchCodes,
  computeLeaderboardRankings,
  ensureTournamentNameWithCode,
  extractMatchCode,
  extractUserFcmTokens,
  generateUniqueMatchCode,
  isValidHttpUrl,
  normalizeMatchCodeDigits,
  validatePromoCodePayload,
} from './src/utils/arenaLogic.ts';
import type { LeaderboardMetric, PromoCodeItem, UserItem } from './src/types/arena.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const UPLOADS_DIR = path.resolve(process.cwd(), 'server', 'uploads');

interface StoredAdminConfig {
  setupComplete: boolean;
  adminUid: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function signToken(payload: { uid: string; email: string }): string {
  const exp = Date.now() + 24 * 60 * 60 * 1000;
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): { uid: string; email: string } | null {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      uid: string;
      email: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return { uid: parsed.uid, email: parsed.email };
  } catch {
    return null;
  }
}

function requireAdmin(
  req: express.Request & { admin?: { uid: string; email: string } },
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please sign in as admin.' });
    return;
  }
  req.admin = session;
  next();
}

function mapToArray<T extends object>(record: Record<string, T> | null | undefined, idKey: 'id' | 'uid' = 'id') {
  if (!record || typeof record !== 'object') return [];
  return Object.entries(record).map(([key, val]) => ({
    ...val,
    [idKey]: key,
  }));
}

app.use(express.json({ limit: '6mb' }));

// Block any public HTTP access to Firebase service account or uploaded attachment folder
app.use((req, res, next) => {
  const lower = req.path.toLowerCase();
  if (
    lower.includes('firebase-adminsdk') ||
    lower.includes('service-account') ||
    lower.includes('google-services') ||
    lower.startsWith('/assets/aistudio')
  ) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  next();
});

// Serve safely confined uploaded images
app.get('/uploads/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename);
  if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) {
    res.status(400).json({ error: 'Invalid filename' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, safeName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  res.sendFile(resolved);
});

// Health & backend status
app.get('/api/health', async (_req, res) => {
  await arenaStore.init();
  res.json({ ok: true, ...arenaStore.getStatus() });
});

// Auth status (public: only reveals whether console login credentials are configured)
app.get('/api/auth/status', async (_req, res) => {
  try {
    const cfg = await arenaStore.getNode<StoredAdminConfig>('adminConfig');
    const settings = await arenaStore.getNode<Record<string, unknown>>('settings');
    const hasConsoleCreds = Boolean(cfg?.setupComplete && cfg?.email && cfg?.passwordHash);
    res.json({
      setupComplete: hasConsoleCreds,
      existingProjectData: Boolean(cfg?.setupComplete && !hasConsoleCreds),
      appName: 'FIRE X ARENA',
      userAppName: String(settings?.appName || 'FIRE X ARENA'),
      logoUrl: '/src/assets/images/fire_x_arena_logo_1796990476503.jpg',
      backend: arenaStore.getStatus(),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// First-run atomic admin setup (or claiming console password for an existing Firebase adminConfig)
app.post('/api/auth/setup', async (req, res) => {
  try {
    const existing = await arenaStore.getNode<StoredAdminConfig>('adminConfig');
    if (existing?.setupComplete && existing?.email && existing?.passwordHash) {
      res.status(409).json({ error: 'Admin account is already configured.' });
      return;
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please enter a valid admin email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const adminUid =
      existing?.adminUid ||
      (await arenaStore.tryCreateFirebaseAuthUser(email, password, 'FIRE X ARENA Admin'));

    const newConfig: StoredAdminConfig = {
      ...(existing || {}),
      setupComplete: true,
      adminUid,
      email,
      passwordHash: hashPassword(password),
      createdAt: existing?.createdAt || Date.now(),
    };
    await arenaStore.setNode('adminConfig', newConfig);

    // Only seed sample data if the database has no games and no users yet
    const [existingGames, existingUsers] = await Promise.all([
      arenaStore.getNode<Record<string, unknown>>('games'),
      arenaStore.getNode<Record<string, unknown>>('users'),
    ]);
    if (!existingGames && !existingUsers) {
      await arenaStore.seedSampleData();
    }

    res.json({ ok: true, email, adminUid });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Admin login
app.post('/api/auth/login', async (req, res) => {
  try {
    const cfg = await arenaStore.getNode<StoredAdminConfig>('adminConfig');
    if (!cfg?.setupComplete || !cfg?.email || !cfg?.passwordHash) {
      res.status(400).json({ error: 'Admin console credentials have not been set up yet.' });
      return;
    }
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    if (email !== cfg.email.toLowerCase() || !verifyPassword(password, cfg.passwordHash)) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }
    const token = signToken({ uid: cfg.adminUid, email: cfg.email });
    res.json({ token, admin: { uid: cfg.adminUid, email: cfg.email } });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/auth/me', requireAdmin, (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  res.json({ admin: req.admin });
});

// Full bootstrap snapshot for authenticated admin
app.get('/api/bootstrap', requireAdmin, async (_req, res) => {
  try {
    const [
      games,
      promotions,
      tournaments,
      users,
      staff,
      withdrawals,
      verificationRequests,
      userBanks,
      transactions,
      pendingReferrals,
      promoCodes,
      notifications,
      deposits,
      usedMatchCodes,
      settings,
    ] = await Promise.all([
      arenaStore.getNode('games'),
      arenaStore.getNode('promotions'),
      arenaStore.getNode('tournaments'),
      arenaStore.getNode('users'),
      arenaStore.getNode('staff'),
      arenaStore.getNode('withdrawals'),
      arenaStore.getNode('verificationRequests'),
      arenaStore.getNode('userBanks'),
      arenaStore.getNode('transactions'),
      arenaStore.getNode('pendingReferrals'),
      arenaStore.getNode('promoCodes'),
      arenaStore.getNode('notifications'),
      arenaStore.getNode('deposits'),
      arenaStore.getNode('usedMatchCodes'),
      arenaStore.getNode('settings'),
    ]);

    const defaults = createSeedArenaData().settings;
    const usersList = await arenaStore.enrichUsersWithAuth(users as Record<string, Record<string, unknown>>);
    const tournamentsList = mapToArray(tournaments as Record<string, Record<string, unknown>>, 'id');
    const usedSet = collectUsedMatchCodes(
      tournamentsList as Array<{ matchCode?: string | null; name?: string | null }>,
      usedMatchCodes as Record<string, unknown> | null
    );
    const nextMatchCode = generateUniqueMatchCode(usedSet);
    const registeredDevicesCount = usersList.filter((u) => extractUserFcmTokens(u).length > 0).length;
    const backendStatus = arenaStore.getStatus();

    res.json({
      games: mapToArray(games as Record<string, Record<string, unknown>>, 'id'),
      promotions: mapToArray(promotions as Record<string, Record<string, unknown>>, 'id'),
      tournaments: tournamentsList,
      users: usersList,
      staff: mapToArray(staff as Record<string, Record<string, unknown>>, 'uid'),
      withdrawals: mapToArray(withdrawals as Record<string, Record<string, unknown>>, 'id'),
      verificationRequests: mapToArray(verificationRequests as Record<string, Record<string, unknown>>, 'uid'),
      userBanks: mapToArray(userBanks as Record<string, Record<string, unknown>>, 'uid'),
      transactionsRaw: transactions || {},
      pendingReferrals: mapToArray(pendingReferrals as Record<string, Record<string, unknown>>, 'id'),
      promoCodes: Object.values((promoCodes as Record<string, PromoCodeItem>) || {}),
      notifications: mapToArray(notifications as Record<string, Record<string, unknown>>, 'id'),
      deposits: mapToArray(deposits as Record<string, Record<string, unknown>>, 'id'),
      usedMatchCodes: Array.from(usedSet),
      nextMatchCode,
      settings: { ...defaults, ...(settings || {}) },
      backend: backendStatus,
      push: {
        fcmReady: backendStatus.fcmReady,
        androidPackageName: backendStatus.androidPackageName,
        registeredDevicesCount,
      },
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Seed demo data on demand
app.post('/api/seed', requireAdmin, async (_req, res) => {
  try {
    await arenaStore.seedSampleData();
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Image upload handler (ImgBB if IMGBB_API_KEY configured, else local server/uploads)
app.post('/api/upload', requireAdmin, async (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Invalid image format. Upload PNG, JPG, WEBP, or GIF.' });
      return;
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const base64Data = match[2];
    const buf = Buffer.from(base64Data, 'base64');
    if (buf.byteLength > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be under 4MB.' });
      return;
    }

    const imgbbKey = process.env.IMGBB_API_KEY?.trim();
    if (imgbbKey) {
      const form = new URLSearchParams();
      form.append('image', base64Data);
      const resp = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(imgbbKey)}`, {
        method: 'POST',
        body: form,
      });
      const json = (await resp.json()) as { success?: boolean; data?: { url?: string }; error?: { message?: string } };
      if (json.success && json.data?.url) {
        res.json({ url: json.data.url });
        return;
      }
    }

    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    const filename = `arena_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, filename), buf);
    res.json({ url: `/uploads/${filename}` });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Games CRUD ---
app.post('/api/games', requireAdmin, async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const imageUrl = String(req.body?.imageUrl || '').trim();
    if (!name || !imageUrl) {
      res.status(400).json({ error: 'Game name and image are required.' });
      return;
    }
    const id = await arenaStore.pushToPath('games', { name, imageUrl, createdAt: Date.now() });
    res.json({ id, name, imageUrl });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/games/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const name = String(req.body?.name || '').trim();
    const imageUrl = String(req.body?.imageUrl || '').trim();
    if (!name || !imageUrl) {
      res.status(400).json({ error: 'Game name and image are required.' });
      return;
    }
    await arenaStore.updateByPath(`games/${id}`, { name, imageUrl, updatedAt: Date.now() });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/games/:id', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`games/${req.params.id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Promotions CRUD ---
app.post('/api/promotions', requireAdmin, async (req, res) => {
  try {
    const imageUrl = String(req.body?.imageUrl || '').trim();
    const link = String(req.body?.link || '').trim() || null;
    if (!imageUrl) {
      res.status(400).json({ error: 'Promotion image is required.' });
      return;
    }
    if (link && !isValidHttpUrl(link)) {
      res.status(400).json({ error: 'Promotion link must be a valid http/https URL.' });
      return;
    }
    const id = await arenaStore.pushToPath('promotions', { imageUrl, link, createdAt: Date.now() });
    res.json({ id });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/promotions/:id', requireAdmin, async (req, res) => {
  try {
    const imageUrl = String(req.body?.imageUrl || '').trim();
    const link = String(req.body?.link || '').trim() || null;
    if (!imageUrl) {
      res.status(400).json({ error: 'Promotion image is required.' });
      return;
    }
    if (link && !isValidHttpUrl(link)) {
      res.status(400).json({ error: 'Promotion link must be a valid http/https URL.' });
      return;
    }
    await arenaStore.updateByPath(`promotions/${req.params.id}`, { imageUrl, link, updatedAt: Date.now() });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/promotions/:id', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`promotions/${req.params.id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Tournaments CRUD ---
app.get('/api/tournaments/next-code', requireAdmin, async (_req, res) => {
  try {
    const [existingTournaments, usedRegistry] = await Promise.all([
      arenaStore.getNode<Record<string, { matchCode?: string; name?: string }>>('tournaments'),
      arenaStore.getNode<Record<string, unknown>>('usedMatchCodes'),
    ]);
    const usedSet = collectUsedMatchCodes(Object.values(existingTournaments || {}), usedRegistry);
    const code = generateUniqueMatchCode(usedSet);
    res.json({ code, usedMatchCodes: Array.from(usedSet) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/tournaments', requireAdmin, async (req, res) => {
  try {
    const payload = req.body || {};
    if (!payload.gameId || !payload.name || !payload.startTime) {
      res.status(400).json({ error: 'Game, Tournament Name, and Start Time are required.' });
      return;
    }

    const [existingTournaments, usedRegistry] = await Promise.all([
      arenaStore.getNode<Record<string, { matchCode?: string; name?: string }>>('tournaments'),
      arenaStore.getNode<Record<string, unknown>>('usedMatchCodes'),
    ]);
    const usedSet = collectUsedMatchCodes(Object.values(existingTournaments || {}), usedRegistry);

    const requestedDigits =
      normalizeMatchCodeDigits(payload.matchCode) ||
      normalizeMatchCodeDigits(extractMatchCode(String(payload.name || '')));
    const canUseRequested = Boolean(requestedDigits && !usedSet.has(requestedDigits));
    const finalCode = canUseRequested ? `#${requestedDigits}` : generateUniqueMatchCode(usedSet);
    const { name: finalName, matchCode: finalMatchCode } = ensureTournamentNameWithCode(
      String(payload.name),
      finalCode,
      !canUseRequested
    );
    const digitsKey = normalizeMatchCodeDigits(finalMatchCode) || finalMatchCode.replace(/^#/, '');

    const now = Date.now();
    const id = await arenaStore.pushToPath('tournaments', {
      ...payload,
      name: finalName,
      matchCode: finalMatchCode,
      createdAt: now,
      updatedAt: now,
    });
    await arenaStore.setByPath(`usedMatchCodes/${digitsKey}`, {
      code: finalMatchCode,
      tournamentId: id,
      createdAt: now,
    });
    res.json({ id, matchCode: finalMatchCode, name: finalName });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/tournaments/:id', requireAdmin, async (req, res) => {
  try {
    const existing = await arenaStore.getByPath<Record<string, unknown>>(`tournaments/${req.params.id}`);
    const payload = req.body || {};
    if (!payload.gameId || !payload.name || !payload.startTime) {
      res.status(400).json({ error: 'Game, Tournament Name, and Start Time are required.' });
      return;
    }
    const existingCode =
      (typeof existing?.matchCode === 'string' && existing.matchCode) ||
      extractMatchCode(String(existing?.name || '')) ||
      extractMatchCode(String(payload.name || '')) ||
      undefined;
    await arenaStore.updateByPath(`tournaments/${req.params.id}`, {
      ...payload,
      ...(existingCode ? { matchCode: payload.matchCode || existingCode } : {}),
      registeredPlayers: existing?.registeredPlayers || payload.registeredPlayers || null,
      updatedAt: Date.now(),
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/tournaments/:id', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`tournaments/${req.params.id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Credit tournament winnings
app.post('/api/tournaments/:id/credit-winnings', requireAdmin, async (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  try {
    const tournamentId = req.params.id;
    const tournament = await arenaStore.getByPath<Record<string, unknown>>(`tournaments/${tournamentId}`);
    if (!tournament) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    if (tournament.winningsCredited) {
      res.status(400).json({ error: 'Winnings for this tournament have already been credited.' });
      return;
    }

    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    const perKillPrize = Number(tournament.perKillPrize || 0);
    const tournamentName = String(tournament.name || 'Tournament');
    let totalCredited = 0;
    let playersCredited = 0;

    for (const item of entries) {
      const uid = String(item.uid || '');
      if (!uid) continue;
      const user = await arenaStore.getByPath<UserItem>(`users/${uid}`);
      if (!user) continue;

      const kills = Math.max(0, Number(item.kills || 0));
      const extraAmount = Math.max(0, Number(item.extraAmount || 0));
      const rank = Math.max(0, Number(item.rank || 0));
      const totalPrize = calculatePlayerPrize(kills, perKillPrize, extraAmount);

      await arenaStore.setByPath(`users/${uid}/matchHistory/${tournamentId}`, {
        tournamentName,
        rank,
        kills,
        earnings: totalPrize,
        date: Date.now(),
      });

      const nextMatches = Number(user.totalMatches || 0) + 1;
      const nextWon = rank === 1 ? Number(user.wonMatches || 0) + 1 : Number(user.wonMatches || 0);

      if (totalPrize > 0) {
        const newBalance = Number(user.balance || 0) + totalPrize;
        const newWinningCash = Number(user.winningCash || 0) + totalPrize;
        const newTotalEarnings = Number(user.totalEarnings || 0) + totalPrize;
        await arenaStore.updateByPath(`users/${uid}`, {
          totalMatches: nextMatches,
          wonMatches: nextWon,
          balance: newBalance,
          winningCash: newWinningCash,
          totalEarnings: newTotalEarnings,
        });
        await arenaStore.pushToPath(`transactions/${uid}`, {
          type: 'tournament_winnings',
          amount: totalPrize,
          description: `Winnings: ${kills} Kills + ₹${extraAmount.toFixed(2)} in ${tournamentName}`,
          details: { kills, perKillPrize, extraAmount, rank },
          status: 'completed',
          timestamp: Date.now(),
          balanceAfter: newBalance,
          tournamentId,
          adminUid: req.admin?.uid || 'admin',
        });
        totalCredited += totalPrize;
        playersCredited++;
      } else {
        await arenaStore.updateByPath(`users/${uid}`, {
          totalMatches: nextMatches,
          wonMatches: nextWon,
        });
      }
    }

    await arenaStore.updateByPath(`tournaments/${tournamentId}`, {
      winningsCredited: true,
      status: 'result',
      updatedAt: Date.now(),
    });

    res.json({ ok: true, totalCredited, playersCredited });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Users CRUD & Actions ---
app.post('/api/users', requireAdmin, async (req, res) => {
  try {
    const displayName = String(req.body?.displayName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const initialBalance = Math.max(0, Number(req.body?.initialBalance || 0));

    if (!displayName || !email || password.length < 6) {
      res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
      return;
    }

    const uid = await arenaStore.tryCreateFirebaseAuthUser(email, password, displayName);
    const referralCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const userData = {
      uid,
      email,
      displayName,
      balance: initialBalance,
      winningCash: 0,
      bonusCash: 0,
      status: 'active',
      createdAt: Date.now(),
      referralCode,
      isAdmin: false,
      referralEarnings: 0,
      totalEarnings: 0,
      totalMatches: 0,
      wonMatches: 0,
    };
    await arenaStore.setByPath(`users/${uid}`, userData);
    res.json({ user: userData });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/users/:uid/balance', requireAdmin, async (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  try {
    const { uid } = req.params;
    const amount = Number(req.body?.amount);
    const type = String(req.body?.type || '');
    const reason = String(req.body?.reason || '').trim();

    if (!Number.isFinite(amount) || amount === 0 || !reason) {
      res.status(400).json({ error: 'Non-zero amount and reason are required.' });
      return;
    }

    const user = await arenaStore.getByPath<UserItem>(`users/${uid}`);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    let balance = Number(user.balance || 0);
    let winningCash = Number(user.winningCash || 0);
    let bonusCash = Number(user.bonusCash || 0);
    let logType = '';

    if (type === 'balance') {
      balance += amount;
      logType = amount > 0 ? 'admin_deposit' : 'admin_deduction';
    } else if (type === 'winningCash') {
      winningCash += amount;
      balance += amount;
      if (winningCash < 0) {
        res.status(400).json({ error: 'Winning cash cannot become negative.' });
        return;
      }
      logType = amount > 0 ? 'admin_winning_add' : 'admin_winning_deduct';
    } else if (type === 'bonusCash') {
      bonusCash += amount;
      balance += amount;
      if (bonusCash < 0) {
        res.status(400).json({ error: 'Bonus cash cannot become negative.' });
        return;
      }
      logType = amount > 0 ? 'admin_bonus_add' : 'admin_bonus_deduct';
    } else {
      res.status(400).json({ error: 'Invalid balance type.' });
      return;
    }

    await arenaStore.updateByPath(`users/${uid}`, { balance, winningCash, bonusCash });
    await arenaStore.pushToPath(`transactions/${uid}`, {
      type: logType,
      amount,
      timestamp: Date.now(),
      description: `Admin Update: ${reason}`,
      status: 'completed',
      balanceAfter: balance,
      adminUid: req.admin?.uid || 'admin',
    });

    res.json({ ok: true, balance, winningCash, bonusCash });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/users/:uid/status', requireAdmin, async (req, res) => {
  try {
    const status = req.body?.status === 'blocked' ? 'blocked' : 'active';
    await arenaStore.setByPath(`users/${req.params.uid}/status`, status);
    res.json({ ok: true, status });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/users/:uid/notify', requireAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const imageUrl = String(req.body?.imageUrl || '').trim() || null;
    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }
    const uid = req.params.uid;
    const user = await arenaStore.getByPath<Record<string, unknown>>(`users/${uid}`);
    const tokens = user ? extractUserFcmTokens(user) : [];

    await arenaStore.pushToPath(`users/${uid}/notifications`, {
      title,
      message,
      imageUrl,
      timestamp: Date.now(),
    });

    const pushResult = await arenaStore.sendPushNotifications({
      title,
      message,
      imageUrl,
      tokens,
      data: { type: 'direct', uid },
    });

    res.json({ ok: true, pushResult });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/users/:uid', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`users/${req.params.uid}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Leaderboard ---
app.post('/api/leaderboard/manual', requireAdmin, async (req, res) => {
  try {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    for (const item of entries) {
      const uid = String(item.uid || '');
      if (!uid) continue;
      const rank = item.rank !== null && item.rank !== '' && Number(item.rank) > 0 ? Number(item.rank) : null;
      const displayEarnings =
        item.displayEarnings !== null && item.displayEarnings !== '' && Number(item.displayEarnings) >= 0
          ? Number(item.displayEarnings)
          : null;
      await arenaStore.updateByPath(`users/${uid}`, {
        leaderboardRank: rank,
        leaderboardDisplayEarnings: displayEarnings,
      });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/leaderboard/auto', requireAdmin, async (req, res) => {
  try {
    const enabled = Boolean(req.body?.enabled);
    const metric = (req.body?.metric || 'totalEarnings') as LeaderboardMetric;
    await arenaStore.updateByPath('settings', {
      autoLeaderboard: { enabled, metric, updatedAt: Date.now() },
    });

    let rankedCount = 0;
    if (enabled) {
      const usersObj = (await arenaStore.getNode<Record<string, Omit<UserItem, 'uid'>>>('users')) || {};
      const users: UserItem[] = Object.entries(usersObj).map(([uid, u]) => ({ ...u, uid }));
      const rankings = computeLeaderboardRankings(users, metric);
      for (const r of rankings) {
        await arenaStore.updateByPath(`users/${r.uid}`, {
          leaderboardRank: r.rank,
          leaderboardDisplayEarnings: r.displayEarnings,
        });
      }
      rankedCount = rankings.length;
    }

    res.json({ ok: true, rankedCount });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Verifications ---
app.post('/api/verifications/:uid/process', requireAdmin, async (req, res) => {
  try {
    const { uid } = req.params;
    const action = req.body?.action === 'approved' ? 'approved' : 'rejected';
    const note = String(req.body?.note || '').trim();
    if (action === 'rejected' && !note) {
      res.status(400).json({ error: 'Rejection reason is required.' });
      return;
    }
    await arenaStore.updateByPath(`verificationRequests/${uid}`, {
      status: action,
      adminNote: note,
      processedAt: Date.now(),
    });
    await arenaStore.setByPath(`users/${uid}/accountVerified`, action === 'approved');
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Staff CRUD ---
app.post('/api/staff', requireAdmin, async (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!name || !email || password.length < 6) {
      res.status(400).json({ error: 'Name, email, and password (min 6 chars) are required.' });
      return;
    }
    const uid = await arenaStore.tryCreateFirebaseAuthUser(email, password, name);
    const staffData = {
      uid,
      email,
      name,
      status: 'active',
      createdAt: Date.now(),
      addedBy: req.admin?.email || 'admin',
    };
    await arenaStore.setByPath(`staff/${uid}`, staffData);
    res.json({ staff: staffData });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.put('/api/staff/:uid', requireAdmin, async (req, res) => {
  try {
    const patch: Record<string, unknown> = {};
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) {
        res.status(400).json({ error: 'Staff name cannot be empty.' });
        return;
      }
      patch.name = name;
    }
    if (req.body?.status === 'active' || req.body?.status === 'blocked') {
      patch.status = req.body.status;
    }
    await arenaStore.updateByPath(`staff/${req.params.uid}`, patch);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/staff/:uid/reset-password', requireAdmin, async (req, res) => {
  try {
    const staff = await arenaStore.getByPath<{ email?: string }>(`staff/${req.params.uid}`);
    if (!staff?.email) {
      res.status(404).json({ error: 'Staff email not found.' });
      return;
    }
    const result = await arenaStore.trySendPasswordResetLink(staff.email);
    res.json({ ok: true, message: result.note });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/staff/:uid', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`staff/${req.params.uid}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Notifications (In-App RTDB + Real FCM Android Push) ---
app.post('/api/notifications', requireAdmin, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const imageUrl = String(req.body?.imageUrl || '').trim() || null;
    const targetMode = req.body?.targetMode === 'user' ? 'user' : 'all';
    const targetUid = String(req.body?.targetUid || '').trim();
    const topic = String(req.body?.topic || '').trim() || null;

    if (!title || !message) {
      res.status(400).json({ error: 'Title and message are required.' });
      return;
    }

    if (targetMode === 'user') {
      if (!targetUid) {
        res.status(400).json({ error: 'Please select a player for direct notification.' });
        return;
      }
      const user = await arenaStore.getByPath<Record<string, unknown>>(`users/${targetUid}`);
      if (!user) {
        res.status(404).json({ error: 'Target user not found.' });
        return;
      }
      const tokens = extractUserFcmTokens(user);
      const id = await arenaStore.pushToPath(`users/${targetUid}/notifications`, {
        title,
        message,
        imageUrl,
        timestamp: Date.now(),
      });
      const pushResult = await arenaStore.sendPushNotifications({
        title,
        message,
        imageUrl,
        tokens,
        data: { type: 'direct', uid: targetUid },
      });
      res.json({ id, pushResult });
      return;
    }

    const usersObj = (await arenaStore.getNode<Record<string, Record<string, unknown>>>('users')) || {};
    const allTokens: string[] = [];
    for (const u of Object.values(usersObj)) {
      if (u && u.status !== 'blocked') {
        allTokens.push(...extractUserFcmTokens(u));
      }
    }

    const pushResult = await arenaStore.sendPushNotifications({
      title,
      message,
      imageUrl,
      tokens: allTokens,
      topic,
      data: { type: 'global' },
    });

    const id = await arenaStore.pushToPath('notifications', {
      title,
      message,
      imageUrl,
      timestamp: Date.now(),
      pushStats: {
        targetedTokens: pushResult.targetedTokens,
        sentCount: pushResult.sentCount,
        failedCount: pushResult.failedCount,
        topicSent: pushResult.topicSent,
        sentAt: Date.now(),
      },
    });
    res.json({ id, pushResult });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/notifications/:id', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`notifications/${req.params.id}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Withdrawals ---
app.post('/api/withdrawals/:id/process', requireAdmin, async (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  try {
    const { id } = req.params;
    const action = req.body?.action === 'reject' ? 'reject' : 'approve';
    const noteOrReason = String(req.body?.noteOrReason || '').trim();

    const w = await arenaStore.getByPath<Record<string, unknown>>(`withdrawals/${id}`);
    if (!w) {
      res.status(404).json({ error: 'Withdrawal request not found.' });
      return;
    }
    if (w.status !== 'pending') {
      res.status(400).json({ error: `Request already processed (${w.status}).` });
      return;
    }

    const userId = String(w.userId || '');
    const amount = Number(w.amount || 0);
    if (action === 'reject' && !noteOrReason) {
      res.status(400).json({ error: 'Rejection reason is required.' });
      return;
    }

    if (action === 'reject') {
      await arenaStore.updateByPath(`withdrawals/${id}`, {
        status: 'rejected',
        rejectReason: noteOrReason,
        processedAt: Date.now(),
        processedBy: req.admin?.uid || 'admin',
      });
      const user = await arenaStore.getByPath<UserItem>(`users/${userId}`);
      if (user) {
        const newWinning = Number(user.winningCash || 0) + amount;
        const newBalance = Number(user.balance || 0) + amount;
        await arenaStore.updateByPath(`users/${userId}`, {
          winningCash: newWinning,
          balance: newBalance,
        });
        await arenaStore.pushToPath(`transactions/${userId}`, {
          type: 'withdrawal_refund',
          amount,
          timestamp: Date.now(),
          description: `Refund rejected withdrawal: ${id}. Reason: ${noteOrReason}`,
          status: 'completed',
          balanceAfter: newBalance,
          adminUid: req.admin?.uid || 'admin',
        });
      }
      await arenaStore.pushToPath(`transactions/${userId}`, {
        type: 'withdrawal_rejected',
        amount: 0,
        timestamp: Date.now(),
        description: `Withdrawal rejected by admin. ID: ${id}. Reason: ${noteOrReason}`,
        status: 'completed',
        withdrawalId: id,
        adminUid: req.admin?.uid || 'admin',
      });
    } else {
      await arenaStore.updateByPath(`withdrawals/${id}`, {
        status: 'completed',
        adminNote: noteOrReason || 'Approved',
        processedAt: Date.now(),
        processedBy: req.admin?.uid || 'admin',
      });
      await arenaStore.pushToPath(`transactions/${userId}`, {
        type: 'withdrawal_approved',
        amount: 0,
        timestamp: Date.now(),
        description: `Withdrawal approved by admin. ID: ${id}. Note: ${noteOrReason || 'Approved'}`,
        status: 'completed',
        withdrawalId: id,
        adminUid: req.admin?.uid || 'admin',
      });
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- User Banks ---
app.put('/api/user-banks/:uid', requireAdmin, async (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  try {
    const { uid } = req.params;
    const existing = (await arenaStore.getByPath<Record<string, unknown>>(`userBanks/${uid}`)) || {};
    await arenaStore.setByPath(`userBanks/${uid}`, {
      ...existing,
      ...req.body,
      updatedAt: Date.now(),
      updatedBy: req.admin?.uid || 'admin',
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/user-banks/:uid', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`userBanks/${req.params.uid}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Referrals ---
app.post('/api/referrals/:id/credit', requireAdmin, async (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  try {
    const { id } = req.params;
    const refItem = await arenaStore.getByPath<Record<string, unknown>>(`pendingReferrals/${id}`);
    if (!refItem) {
      res.status(404).json({ error: 'Referral record not found.' });
      return;
    }
    if (refItem.status === 'credited') {
      res.status(400).json({ error: 'Referral already credited.' });
      return;
    }

    const settings = await arenaStore.getNode<Record<string, unknown>>('settings');
    const bonus = Number(settings?.referralBonus ?? 10);
    const referrerUid = String(refItem.referrerUid || '');
    const user = await arenaStore.getByPath<UserItem>(`users/${referrerUid}`);
    if (!user) {
      res.status(404).json({ error: 'Referrer user not found.' });
      return;
    }

    const newBalance = Number(user.balance || 0) + bonus;
    const newBonus = Number(user.bonusCash || 0) + bonus;
    const newRefEarnings = Number(user.referralEarnings || 0) + bonus;

    await arenaStore.updateByPath(`users/${referrerUid}`, {
      balance: newBalance,
      bonusCash: newBonus,
      referralEarnings: newRefEarnings,
    });
    await arenaStore.pushToPath(`transactions/${referrerUid}`, {
      type: 'referral_bonus',
      amount: bonus,
      description: 'Referral Bonus Credited',
      status: 'completed',
      timestamp: Date.now(),
      balanceAfter: newBalance,
      adminUid: req.admin?.uid || 'admin',
      referralId: id,
    });
    await arenaStore.updateByPath(`pendingReferrals/${id}`, {
      status: 'credited',
      creditedAt: Date.now(),
      bonusAmount: bonus,
    });

    res.json({ ok: true, bonus });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Promo Codes ---
app.post('/api/promo-codes', requireAdmin, async (req: express.Request & { admin?: { uid: string; email: string } }, res) => {
  try {
    const body = req.body as Partial<PromoCodeItem>;
    const validationErr = validatePromoCodePayload(body);
    if (validationErr) {
      res.status(400).json({ error: validationErr });
      return;
    }
    const code = String(body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const existing = await arenaStore.getByPath<PromoCodeItem>(`promoCodes/${code}`);
    const payload: PromoCodeItem = {
      code,
      validFrom: Number(body.validFrom || Date.now()),
      validUntil: Number(body.validUntil),
      maxClaims: Math.max(1, Number(body.maxClaims || 1)),
      rewardMode: body.rewardMode || 'fixed',
      fixedAmount: Number(body.fixedAmount || 0),
      randomMin: Number(body.randomMin || 0),
      randomMax: Number(body.randomMax || 0),
      tierRewards: Array.isArray(body.tierRewards) ? body.tierRewards : [],
      defaultTierAmount: Number(body.defaultTierAmount || 0),
      eligibility: body.eligibility === 'meta' ? 'meta' : 'all',
      depositRequired: Boolean(body.depositRequired),
      requiresTelegram: Boolean(body.requiresTelegram),
      requiresWhatsapp: Boolean(body.requiresWhatsapp),
      active: body.active !== false,
      claimCount: existing?.claimCount || 0,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
      createdBy: req.admin?.uid || 'admin',
    };
    await arenaStore.setByPath(`promoCodes/${code}`, payload);
    res.json({ ok: true, promoCode: payload });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.delete('/api/promo-codes/:code', requireAdmin, async (req, res) => {
  try {
    await arenaStore.removeByPath(`promoCodes/${req.params.code}`);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// --- Settings / Theme / Auth Settings / Social Links ---
app.put('/api/settings', requireAdmin, async (req, res) => {
  try {
    const patch = req.body || {};
    await arenaStore.updateByPath('settings', { ...patch, lastUpdated: Date.now() });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Vite / Static serving
async function startServer() {
  // Warm up Firebase Admin connection in the background so port 3000 binds immediately
  arenaStore.init().catch((err) => {
    console.warn('[FIRE X ARENA] Background Firebase init warning:', (err as Error).message);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[FIRE X ARENA] Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
