import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getDatabase, type Database } from 'firebase-admin/database';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getMessaging, type Messaging } from 'firebase-admin/messaging';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ArenaDatabaseSnapshot } from '../src/types/arena.ts';
import {
  mergeUserWithAuthProfile,
  resolveFcmImageUrl,
  type FirebaseAuthUserMeta,
} from '../src/utils/arenaLogic.ts';
import { createSeedArenaData } from './seedData.ts';

export type StorageBackendMode = 'firebase-rtdb' | 'firebase-firestore' | 'local-fallback';

interface StoredAdminConfig {
  setupComplete: boolean;
  adminUid: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

type RootState = ArenaDatabaseSnapshot & {
  adminConfig?: StoredAdminConfig;
};

const SERVICE_ACCOUNT_PATH = path.resolve(process.cwd(), 'server', 'firebase-service-account.json');
const GOOGLE_SERVICES_PATH = path.resolve(process.cwd(), 'server', 'google-services.json');
const LOCAL_DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const LOCAL_DB_PATH = path.join(LOCAL_DATA_DIR, 'arena-db.json');

export type NodeName = keyof RootState;

interface GoogleServicesSummary {
  projectId?: string;
  firebaseUrl?: string;
  androidPackageName?: string;
  mobilesdkAppId?: string;
}

function loadGoogleServicesMeta(): GoogleServicesSummary {
  if (!fs.existsSync(GOOGLE_SERVICES_PATH)) return {};
  try {
    const raw = JSON.parse(fs.readFileSync(GOOGLE_SERVICES_PATH, 'utf8')) as {
      project_info?: { project_id?: string; firebase_url?: string };
      client?: Array<{
        client_info?: {
          mobilesdk_app_id?: string;
          android_client_info?: { package_name?: string };
        };
      }>;
    };
    const firstClient = raw.client?.[0]?.client_info;
    return {
      projectId: raw.project_info?.project_id,
      firebaseUrl: raw.project_info?.firebase_url,
      androidPackageName: firstClient?.android_client_info?.package_name,
      mobilesdkAppId: firstClient?.mobilesdk_app_id,
    };
  } catch (err) {
    console.warn('Could not parse server/google-services.json:', err);
    return {};
  }
}

function loadServiceAccount(): ServiceAccount | null {
  const envJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (envJson) {
    try {
      return JSON.parse(envJson) as ServiceAccount;
    } catch (err) {
      console.warn('Invalid FIREBASE_SERVICE_ACCOUNT_JSON env var:', err);
    }
  }
  if (fs.existsSync(SERVICE_ACCOUNT_PATH)) {
    try {
      const raw = fs.readFileSync(SERVICE_ACCOUNT_PATH, 'utf8');
      return JSON.parse(raw) as ServiceAccount;
    } catch (err) {
      console.warn('Could not parse server/firebase-service-account.json:', err);
    }
  }
  return null;
}

function emptyRootState(): RootState {
  const seed = createSeedArenaData();
  return {
    ...seed,
    games: {},
    promotions: {},
    tournaments: {},
    users: {},
    staff: {},
    withdrawals: {},
    verificationRequests: {},
    userBanks: {},
    transactions: {},
    pendingReferrals: {},
    promoCodes: {},
    notifications: {},
    deposits: {},
    settings: seed.settings,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export interface PushNotificationRequest {
  title: string;
  message: string;
  imageUrl?: string | null;
  tokens?: string[];
  topic?: string | null;
  data?: Record<string, string>;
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

export class FirebaseArenaStore {
  private mode: StorageBackendMode = 'local-fallback';
  private projectId = 'fire-x-arena-3ca32';
  private databaseUrl = process.env.FIREBASE_DATABASE_URL || 'https://fire-x-arena-3ca32-default-rtdb.firebaseio.com';
  private androidPackageName = 'com.firexarena.app';
  private mobilesdkAppId = '';
  private firestoreDocCollection = 'fireXArenaNodes';
  private rtdb: Database | null = null;
  private firestore: Firestore | null = null;
  private authSdk: Auth | null = null;
  private messagingSdk: Messaging | null = null;
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const gsMeta = loadGoogleServicesMeta();
      if (gsMeta.projectId) this.projectId = gsMeta.projectId;
      if (!process.env.FIREBASE_DATABASE_URL && gsMeta.firebaseUrl) {
        this.databaseUrl = gsMeta.firebaseUrl;
      }
      if (gsMeta.androidPackageName) this.androidPackageName = gsMeta.androidPackageName;
      if (gsMeta.mobilesdkAppId) this.mobilesdkAppId = gsMeta.mobilesdkAppId;

      const sa = loadServiceAccount();
      if (sa) {
        this.projectId = (sa as { project_id?: string }).project_id || this.projectId;
        const app = getApps().length
          ? getApps()[0]
          : initializeApp({
              credential: cert(sa),
              databaseURL: this.databaseUrl,
            });
        this.authSdk = getAuth(app);
        this.messagingSdk = getMessaging(app);

        // 1. Probe Firebase Realtime Database
        try {
          const rtdb = getDatabase(app);
          await withTimeout(rtdb.ref('adminConfig').once('value'), 4000, 'Firebase RTDB probe');
          this.rtdb = rtdb;
          this.mode = 'firebase-rtdb';
          console.log(`[FIRE X ARENA] Connected to Firebase Realtime Database (${this.projectId})`);
        } catch (rtdbErr) {
          console.warn('[FIRE X ARENA] RTDB probe unavailable, trying Firestore:', (rtdbErr as Error).message);
          // 2. Probe Cloud Firestore
          try {
            const fsDb = getFirestore(app);
            await withTimeout(
              fsDb.collection(this.firestoreDocCollection).doc('adminConfig').get(),
              4000,
              'Cloud Firestore probe'
            );
            this.firestore = fsDb;
            this.mode = 'firebase-firestore';
            console.log(`[FIRE X ARENA] Connected to Cloud Firestore (${this.projectId})`);
          } catch (fsErr) {
            console.warn('[FIRE X ARENA] Firestore probe unavailable, using persistent local store:', (fsErr as Error).message);
            this.mode = 'local-fallback';
          }
        }
      } else {
        console.warn('[FIRE X ARENA] No service account found; using persistent local store.');
        this.mode = 'local-fallback';
      }

      this.initialized = true;

      if (this.mode === 'local-fallback') {
        this.ensureLocalDbFile();
      } else {
        try {
          const existingSettings = await this.getNode<Record<string, unknown>>('settings');
          if (!existingSettings || Object.keys(existingSettings).length === 0) {
            const seed = createSeedArenaData();
            await this.setNode('settings', seed.settings);
          }
        } catch (seedErr) {
          console.warn('[FIRE X ARENA] Initial settings seed skipped:', (seedErr as Error).message);
        }
      }
    })();

    return this.initPromise;
  }

  getStatus() {
    return {
      mode: this.mode,
      projectId: this.projectId,
      databaseUrl: this.databaseUrl,
      androidPackageName: this.androidPackageName,
      mobilesdkAppId: this.mobilesdkAppId,
      fcmReady: Boolean(this.messagingSdk),
      firebaseConnected: this.mode !== 'local-fallback',
    };
  }

  private ensureLocalDbFile(): RootState {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      const initial = emptyRootState();
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    try {
      const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf8');
      return JSON.parse(raw) as RootState;
    } catch {
      const initial = emptyRootState();
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
  }

  private readLocalRoot(): RootState {
    return this.ensureLocalDbFile();
  }

  private writeLocalRoot(state: RootState): void {
    if (!fs.existsSync(LOCAL_DATA_DIR)) {
      fs.mkdirSync(LOCAL_DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(state, null, 2), 'utf8');
  }

  async getNode<T = Record<string, unknown>>(node: NodeName): Promise<T | null> {
    await this.init();
    if (this.mode === 'firebase-rtdb' && this.rtdb) {
      const snap = await this.rtdb.ref(node).once('value');
      return snap.exists() ? (snap.val() as T) : null;
    }
    if (this.mode === 'firebase-firestore' && this.firestore) {
      const doc = await this.firestore.collection(this.firestoreDocCollection).doc(node).get();
      if (!doc.exists) return null;
      const data = doc.data();
      return (data?.payload ?? null) as T | null;
    }
    const root = this.readLocalRoot();
    const val = root[node as keyof RootState];
    return (val ?? null) as T | null;
  }

  async setNode(node: NodeName, value: unknown): Promise<void> {
    await this.init();
    if (this.mode === 'firebase-rtdb' && this.rtdb) {
      await this.rtdb.ref(node).set(value);
      return;
    }
    if (this.mode === 'firebase-firestore' && this.firestore) {
      await this.firestore
        .collection(this.firestoreDocCollection)
        .doc(node)
        .set({ payload: value ?? null, updatedAt: Date.now() });
      return;
    }
    const root = this.readLocalRoot();
    (root as unknown as Record<string, unknown>)[node] = value;
    this.writeLocalRoot(root);
  }

  async getByPath<T = unknown>(dbPath: string): Promise<T | null> {
    await this.init();
    const parts = dbPath.split('/').filter(Boolean);
    if (parts.length === 0) return null;
    const node = parts[0] as NodeName;
    if (this.mode === 'firebase-rtdb' && this.rtdb) {
      const snap = await this.rtdb.ref(parts.join('/')).once('value');
      return snap.exists() ? (snap.val() as T) : null;
    }
    const nodeData = await this.getNode<Record<string, unknown>>(node);
    if (!nodeData) return null;
    let cursor: unknown = nodeData;
    for (let i = 1; i < parts.length; i++) {
      if (cursor && typeof cursor === 'object' && parts[i] in (cursor as Record<string, unknown>)) {
        cursor = (cursor as Record<string, unknown>)[parts[i]];
      } else {
        return null;
      }
    }
    return cursor as T;
  }

  async setByPath(dbPath: string, value: unknown): Promise<void> {
    await this.init();
    const parts = dbPath.split('/').filter(Boolean);
    if (parts.length === 0) return;
    if (this.mode === 'firebase-rtdb' && this.rtdb) {
      await this.rtdb.ref(parts.join('/')).set(value);
      return;
    }
    const node = parts[0] as NodeName;
    if (parts.length === 1) {
      await this.setNode(node, value);
      return;
    }
    const current = (await this.getNode<Record<string, unknown>>(node)) || {};
    let cursor: Record<string, unknown> = current;
    for (let i = 1; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (!cursor[seg] || typeof cursor[seg] !== 'object') {
        cursor[seg] = {};
      }
      cursor = cursor[seg] as Record<string, unknown>;
    }
    const lastSeg = parts[parts.length - 1];
    if (value === null) {
      delete cursor[lastSeg];
    } else {
      cursor[lastSeg] = value;
    }
    await this.setNode(node, current);
  }

  async updateByPath(dbPath: string, patch: Record<string, unknown>): Promise<void> {
    await this.init();
    if (this.mode === 'firebase-rtdb' && this.rtdb) {
      await this.rtdb.ref(dbPath).update(patch);
      return;
    }
    const existing = ((await this.getByPath<Record<string, unknown>>(dbPath)) || {}) as Record<string, unknown>;
    const next = { ...existing };
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) {
        delete next[k];
      } else {
        next[k] = v;
      }
    }
    await this.setByPath(dbPath, next);
  }

  async pushToPath(dbPath: string, value: unknown): Promise<string> {
    await this.init();
    if (this.mode === 'firebase-rtdb' && this.rtdb) {
      const ref = this.rtdb.ref(dbPath).push();
      await ref.set(value);
      return ref.key || crypto.randomUUID();
    }
    const key = `fx_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
    await this.setByPath(`${dbPath}/${key}`, value);
    return key;
  }

  async removeByPath(dbPath: string): Promise<void> {
    await this.setByPath(dbPath, null);
  }

  async seedSampleData(): Promise<{ seeded: boolean }> {
    await this.init();
    const seed = createSeedArenaData();
    const nodes: Array<keyof ArenaDatabaseSnapshot> = [
      'games',
      'promotions',
      'tournaments',
      'users',
      'staff',
      'withdrawals',
      'verificationRequests',
      'userBanks',
      'transactions',
      'pendingReferrals',
      'promoCodes',
      'notifications',
      'deposits',
    ];
    for (const node of nodes) {
      const existing = await this.getNode<Record<string, unknown>>(node);
      if (!existing || Object.keys(existing).length === 0) {
        await this.setNode(node, seed[node]);
      }
    }
    const existingSettings = await this.getNode<Record<string, unknown>>('settings');
    if (!existingSettings || !existingSettings.appName) {
      await this.setNode('settings', seed.settings);
    }
    return { seeded: true };
  }

  async tryCreateFirebaseAuthUser(email: string, password: string, displayName: string): Promise<string> {
    await this.init();
    if (this.authSdk) {
      try {
        const userRecord = await withTimeout(
          this.authSdk.createUser({ email, password, displayName }),
          4000,
          'Firebase Auth createUser'
        );
        return userRecord.uid;
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (code === 'auth/email-already-exists') {
          throw new Error('Email is already registered in Firebase Auth.');
        }
        console.warn('[FIRE X ARENA] Firebase Auth createUser fallback:', (err as Error).message);
      }
    }
    return `uid_${crypto.randomBytes(8).toString('hex')}`;
  }

  async trySendPasswordResetLink(email: string): Promise<{ generated: boolean; note: string }> {
    await this.init();
    if (this.authSdk) {
      try {
        await withTimeout(this.authSdk.generatePasswordResetLink(email), 4000, 'Password reset link');
        return { generated: true, note: `Password reset link generated for ${email}.` };
      } catch (err) {
        console.warn('[FIRE X ARENA] Password reset fallback:', (err as Error).message);
      }
    }
    return { generated: false, note: `Password reset recorded for ${email}.` };
  }

  async enrichUsersWithAuth(
    usersRecord: Record<string, Record<string, unknown>> | null | undefined
  ): Promise<Array<Record<string, unknown>>> {
    await this.init();
    if (!usersRecord || typeof usersRecord !== 'object') return [];
    const entries = Object.entries(usersRecord);
    if (entries.length === 0) return [];

    const authMap = new Map<string, FirebaseAuthUserMeta>();
    if (this.authSdk) {
      for (let i = 0; i < entries.length; i += 100) {
        const chunk = entries.slice(i, i + 100);
        try {
          const result = await withTimeout(
            this.authSdk.getUsers(chunk.map(([uid]) => ({ uid }))),
            4000,
            'Firebase Auth getUsers'
          );
          for (const rec of result.users) {
            authMap.set(rec.uid, {
              uid: rec.uid,
              displayName: rec.displayName,
              email: rec.email,
              phoneNumber: rec.phoneNumber,
              creationTime: rec.metadata?.creationTime,
              lastSignInTime: rec.metadata?.lastSignInTime,
            });
          }
        } catch (err) {
          console.warn('[FIRE X ARENA] Auth profile lookup skipped:', (err as Error).message);
        }
      }
    }

    return entries.map(([uid, raw]) => mergeUserWithAuthProfile(raw, uid, authMap.get(uid)));
  }

  async sendPushNotifications(req: PushNotificationRequest): Promise<PushDeliveryResult> {
    await this.init();
    const tokens = Array.from(new Set((req.tokens || []).map((t) => String(t || '').trim()).filter((t) => t.length >= 10)));
    const topic = req.topic ? String(req.topic).trim().replace(/^\/topics\//, '') : '';
    const resolvedImage = resolveFcmImageUrl(req.imageUrl, process.env.APP_URL);

    const result: PushDeliveryResult = {
      fcmEnabled: Boolean(this.messagingSdk),
      targetedTokens: tokens.length,
      sentCount: 0,
      failedCount: 0,
      topicSent: false,
      invalidTokens: [],
      errors: [],
    };

    if (!this.messagingSdk) {
      result.errors.push('Firebase Cloud Messaging SDK is not initialized (service account missing).');
      return result;
    }

    const baseNotification = {
      title: req.title,
      body: req.message,
      ...(resolvedImage ? { imageUrl: resolvedImage } : {}),
    };

    const baseAndroid = {
      priority: 'high' as const,
      notification: {
        title: req.title,
        body: req.message,
        sound: 'default',
        ...(resolvedImage ? { imageUrl: resolvedImage } : {}),
      },
    };

    const baseData: Record<string, string> = {
      title: req.title,
      message: req.message,
      timestamp: String(Date.now()),
      ...(resolvedImage ? { imageUrl: resolvedImage } : {}),
      ...(req.data || {}),
    };

    // Send multicast batches (max 500 tokens per FCM multicast request)
    for (let i = 0; i < tokens.length; i += 500) {
      const chunk = tokens.slice(i, i + 500);
      try {
        const batchResp = await withTimeout(
          this.messagingSdk.sendEachForMulticast({
            tokens: chunk,
            notification: baseNotification,
            android: baseAndroid,
            data: baseData,
          }),
          8000,
          'FCM multicast send'
        );
        result.sentCount += batchResp.successCount;
        result.failedCount += batchResp.failureCount;

        batchResp.responses.forEach((resp, idx) => {
          if (!resp.success && resp.error) {
            const code = resp.error.code || '';
            if (
              code === 'messaging/registration-token-not-registered' ||
              code === 'messaging/invalid-registration-token'
            ) {
              result.invalidTokens.push(chunk[idx]);
            }
            if (result.errors.length < 5) {
              result.errors.push(`${code || 'fcm-error'}: ${resp.error.message}`);
            }
          }
        });
      } catch (err) {
        result.failedCount += chunk.length;
        result.errors.push((err as Error).message);
      }
    }

    // Optional FCM topic delivery (e.g. "all")
    if (topic) {
      try {
        await withTimeout(
          this.messagingSdk.send({
            topic,
            notification: baseNotification,
            android: baseAndroid,
            data: baseData,
          }),
          6000,
          'FCM topic send'
        );
        result.topicSent = true;
      } catch (err) {
        result.errors.push(`Topic "${topic}" failed: ${(err as Error).message}`);
      }
    }

    return result;
  }
}

export const arenaStore = new FirebaseArenaStore();
