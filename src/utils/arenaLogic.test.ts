import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePlayerPrize,
  computeDashboardSummary,
  computeLeaderboardRankings,
  computeUserAnalytics,
  filterTransactions,
  summarizeTransactions,
  validatePromoCodePayload,
  adjustThemeHex,
  isValidHttpUrl,
  extractUserFcmTokens,
  resolveFcmImageUrl,
  mergeUserWithAuthProfile,
  extractMatchCode,
  collectUsedMatchCodes,
  generateUniqueMatchCode,
  ensureTournamentNameWithCode,
  filterTournamentsByCode,
} from './arenaLogic';
import type { TournamentItem, UserItem, WithdrawalItem } from '../types/arena';

test('calculatePlayerPrize computes kills * perKill + extra safely', () => {
  assert.equal(calculatePlayerPrize(5, 15, 100), 175);
  assert.equal(calculatePlayerPrize(-2, 15, 50), 50);
  assert.equal(calculatePlayerPrize(3.8, 10, 0), 30);
});

test('computeDashboardSummary aggregates counts and 7-day signup buckets', () => {
  const now = new Date('2026-12-11T12:00:00Z').getTime();
  const users: UserItem[] = [
    { uid: 'u1', email: 'a@x.com', displayName: 'A', balance: 10, winningCash: 0, bonusCash: 0, status: 'active', createdAt: now },
    { uid: 'u2', email: 'b@x.com', displayName: 'B', balance: 20, winningCash: 0, bonusCash: 0, status: 'active', createdAt: now - 2 * 86400000 },
  ];
  const tournaments: TournamentItem[] = [
    {
      id: 't1', gameId: 'g1', name: 'Cup 1', startTime: now, status: 'upcoming',
      entryFee: 20, prizePool: 500, perKillPrize: 10, maxPlayers: 48, mode: 'Solo',
      tags: [], description: '', showIdPass: false, slotConfig: { type: 'disabled', slotsPerEntry: 1, totalSlots: 48 },
    },
    {
      id: 't2', gameId: 'g1', name: 'Cup 2', startTime: now, status: 'result',
      entryFee: 20, prizePool: 500, perKillPrize: 10, maxPlayers: 48, mode: 'Solo',
      tags: [], description: '', showIdPass: false, slotConfig: { type: 'disabled', slotsPerEntry: 1, totalSlots: 48 },
    },
  ];
  const withdrawals: WithdrawalItem[] = [
    { id: 'w1', userId: 'u1', amount: 100, status: 'pending', requestTimestamp: now },
    { id: 'w2', userId: 'u2', amount: 200, status: 'completed', requestTimestamp: now },
    { id: 'w3', userId: 'u2', amount: 50, status: 'rejected', requestTimestamp: now },
  ];

  const summary = computeDashboardSummary({
    users,
    tournaments,
    withdrawals,
    gamesCount: 3,
    promotionsCount: 2,
    staffCount: 1,
    nowMs: now,
  });

  assert.equal(summary.totalUsers, 2);
  assert.equal(summary.activeTournaments, 1);
  assert.equal(summary.finishedTournaments, 1);
  assert.equal(summary.pendingWithdrawals, 1);
  assert.equal(summary.completedWithdrawals, 1);
  assert.equal(summary.rejectedWithdrawals, 1);
  assert.equal(summary.signupSeries.length, 7);
  assert.equal(summary.signupSeries[6].count, 1);
  assert.equal(summary.signupSeries[4].count, 1);
});

test('computeLeaderboardRankings orders descending by metric then name', () => {
  const users: UserItem[] = [
    { uid: 'u1', email: 'a@x.com', displayName: 'Zed', balance: 0, winningCash: 100, bonusCash: 0, status: 'active', totalEarnings: 500 },
    { uid: 'u2', email: 'b@x.com', displayName: 'Alpha', balance: 0, winningCash: 250, bonusCash: 0, status: 'active', totalEarnings: 900 },
    { uid: 'u3', email: 'c@x.com', displayName: 'Beta', balance: 0, winningCash: 250, bonusCash: 0, status: 'active', totalEarnings: 900 },
  ];

  const ranked = computeLeaderboardRankings(users, 'totalEarnings');
  assert.deepEqual(
    ranked.map((r) => [r.uid, r.rank]),
    [
      ['u2', 1],
      ['u3', 2],
      ['u1', 3],
    ]
  );
});

test('computeUserAnalytics identifies top spenders, active players, and inactive users', () => {
  const now = new Date('2026-12-11T12:00:00Z').getTime();
  const users: UserItem[] = [
    { uid: 'u1', email: 'a@x.com', displayName: 'ActiveOne', balance: 0, winningCash: 0, bonusCash: 0, status: 'active', lastLogin: now },
    { uid: 'u2', email: 'b@x.com', displayName: 'DormantOne', balance: 0, winningCash: 0, bonusCash: 0, status: 'active', lastLogin: now - 20 * 86400000 },
  ];
  const analytics = computeUserAnalytics({
    users,
    deposits: [
      { id: 'd1', userId: 'u1', amount: 300, status: 'completed', timestamp: now },
      { id: 'd2', userId: 'u2', amount: 100, status: 'pending', timestamp: now },
    ],
    tournaments: [
      {
        id: 't1', gameId: 'g1', name: 'Cup', startTime: now, status: 'ongoing',
        entryFee: 10, prizePool: 100, perKillPrize: 5, maxPlayers: 48, mode: 'Solo',
        tags: [], description: '', showIdPass: false,
        slotConfig: { type: 'disabled', slotsPerEntry: 1, totalSlots: 48 },
        registeredPlayers: { u1: { username: 'A', gameUid: '111', joinedAt: now } },
      },
    ],
    nowMs: now,
  });

  assert.equal(analytics.topSpenders.length, 1);
  assert.equal(analytics.topSpenders[0].uid, 'u1');
  assert.equal(analytics.mostActive[0].matches, 1);
  assert.equal(analytics.inactiveUsers.length, 1);
  assert.equal(analytics.inactiveUsers[0].uid, 'u2');
});

test('filterTransactions and summarizeTransactions handle search and totals', () => {
  const list = [
    { id: 'tx1', uid: 'u1', userName: 'Kunal', type: 'admin_deposit', amount: 250, description: 'Bonus', timestamp: 1 },
    { id: 'tx2', uid: 'u2', userName: 'Ravi', type: 'withdrawal_approved', amount: -100, description: 'Payout', timestamp: 2 },
  ];
  const filtered = filterTransactions(list, 'kunal', 'deposit');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'tx1');

  const summary = summarizeTransactions(list);
  assert.deepEqual(summary, { count: 2, credits: 250, debits: 100 });
});

test('validatePromoCodePayload and URL/theme helpers validate inputs', () => {
  assert.equal(validatePromoCodePayload({ code: '', validFrom: 1, validUntil: 10, maxClaims: 5 }), 'Valid promo code is required.');
  assert.equal(validatePromoCodePayload({ code: 'FIRE50', validFrom: 100, validUntil: 50, maxClaims: 5 }), 'Valid Until must be after Valid From.');
  assert.equal(validatePromoCodePayload({ code: 'FIRE50', validFrom: 10, validUntil: 100, maxClaims: 5, rewardMode: 'fixed' }), null);
  assert.equal(isValidHttpUrl('https://t.me/firexarena'), true);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
  assert.equal(adjustThemeHex('#000000', 16), '#101010');
});

test('extractUserFcmTokens deduplicates tokens and resolveFcmImageUrl resolves absolute URLs', () => {
  const tokens = extractUserFcmTokens({
    fcmToken: 'tok_android_1234567890',
    deviceToken: 'tok_android_1234567890',
    fcmTokens: {
      tok_map_abcdefghij: true,
      short: true,
    },
  });
  assert.deepEqual(tokens, ['tok_android_1234567890', 'tok_map_abcdefghij']);
  assert.equal(resolveFcmImageUrl('https://cdn.example.com/banner.jpg'), 'https://cdn.example.com/banner.jpg');
  assert.equal(
    resolveFcmImageUrl('/uploads/pic.jpg', 'https://firexarena.run.app/'),
    'https://firexarena.run.app/uploads/pic.jpg'
  );
  assert.equal(resolveFcmImageUrl('/uploads/pic.jpg'), undefined);
});

test('mergeUserWithAuthProfile fills missing displayName/email/timestamps from Firebase Auth without overriding RTDB displayName', () => {
  const googleSignInOnlyFcm = mergeUserWithAuthProfile(
    { fcmToken: 'tok_123', lastLogin: 1700000000000 },
    'uid_google',
    {
      uid: 'uid_google',
      displayName: 'Kunal Shende',
      email: 'kunalshende4444@gmail.com',
      creationTime: '2026-12-01T10:00:00Z',
    }
  );
  assert.equal(googleSignInOnlyFcm.displayName, 'Kunal Shende');
  assert.equal(googleSignInOnlyFcm.email, 'kunalshende4444@gmail.com');
  assert.equal(googleSignInOnlyFcm.status, 'active');
  assert.equal(googleSignInOnlyFcm.balance, 0);
  assert.ok(Number(googleSignInOnlyFcm.createdAt) > 0);

  const rtdbNameAuthEmail = mergeUserWithAuthProfile(
    { displayName: 'Tanay Tarafdar', username: '1.Hacrrr' },
    'uid_pw',
    {
      uid: 'uid_pw',
      displayName: undefined,
      email: 'tarafdartanay2@gmail.com',
    }
  );
  assert.equal(rtdbNameAuthEmail.displayName, 'Tanay Tarafdar');
  assert.equal(rtdbNameAuthEmail.email, 'tarafdartanay2@gmail.com');

  const emailFallbackOnly = mergeUserWithAuthProfile(
    {},
    'uid_email_only',
    {
      uid: 'uid_email_only',
      email: 'player.pro@gmail.com',
    }
  );
  assert.equal(emailFallbackOnly.displayName, 'player.pro');
});

test('unique match code generation never repeats and filterTournamentsByCode finds matches accurately', () => {
  const used = collectUsedMatchCodes(
    [
      { name: 'Solo Cup #1234', matchCode: '#1234' },
      { name: 'Squad Clash #5678' },
    ],
    { '9999': { code: '#9999' } }
  );
  assert.deepEqual(Array.from(used).sort(), ['1234', '5678', '9999']);

  const generated = generateUniqueMatchCode(used, () => 0.026); // 1000 + floor(0.026*9000) = 1234 (collides!)
  assert.notEqual(generated, '#1234');
  assert.match(generated, /^#\d{4,}$/);
  assert.equal(used.has(generated.slice(1)), false);

  const ensured1 = ensureTournamentNameWithCode('Free Fire Solo', '#4821');
  assert.deepEqual(ensured1, { name: 'Free Fire Solo #4821', matchCode: '#4821' });

  const ensured2 = ensureTournamentNameWithCode('#4821 Free Fire Solo', '#9999', false);
  assert.deepEqual(ensured2, { name: '#4821 Free Fire Solo', matchCode: '#4821' });

  const replaced = ensureTournamentNameWithCode('#1234 Free Fire Solo', '#4821', true);
  assert.deepEqual(replaced, { name: '#4821 Free Fire Solo', matchCode: '#4821' });

  const list: TournamentItem[] = [
    {
      id: 't1', gameId: 'g1', name: 'Solo Cup #1234', matchCode: '#1234', startTime: 1, status: 'upcoming',
      entryFee: 10, prizePool: 100, perKillPrize: 5, maxPlayers: 48, mode: 'Solo',
      tags: [], description: '', showIdPass: false, slotConfig: { type: 'disabled', slotsPerEntry: 1, totalSlots: 48 },
    },
    {
      id: 't2', gameId: 'g1', name: 'Duo Room #5678', matchCode: '#5678', startTime: 1, status: 'upcoming',
      entryFee: 10, prizePool: 100, perKillPrize: 5, maxPlayers: 48, mode: 'Duo',
      tags: [], description: '', showIdPass: false, slotConfig: { type: 'disabled', slotsPerEntry: 1, totalSlots: 48 },
    },
  ];
  assert.deepEqual(filterTournamentsByCode(list, '#1234').map((t) => t.id), ['t1']);
  assert.deepEqual(filterTournamentsByCode(list, '5678').map((t) => t.id), ['t2']);
  assert.equal(filterTournamentsByCode(list, '').length, 2);
});
