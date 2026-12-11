import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Eye,
  FileDown,
  KeyRound,
  Pencil,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { api, exportUsersPdf, type BootstrapPayload } from '../services/apiClient';
import type { StaffItem, UserItem } from '../types/arena';
import {
  computeUserAnalytics,
  formatCurrency,
  formatDateTime,
} from '../utils/arenaLogic';
import {
  ConfirmDialog,
  CopyButton,
  EmptyState,
  FieldInput,
  ImageUploadField,
  ModalDialog,
  StatusBanner,
  type BannerTone,
} from './ui';

interface CommonProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
}

/* =========================== USERS =========================== */
export const UsersSection: React.FC<
  CommonProps & { inspectUid?: string | null; onClearInspect?: () => void }
> = ({ data, onRefresh, inspectUid, onClearInspect }) => {
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<
    | { kind: 'block'; user: UserItem; nextStatus: 'active' | 'blocked' }
    | { kind: 'delete'; user: UserItem }
    | null
  >(null);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newBalance, setNewBalance] = useState('0');
  const [saving, setSaving] = useState(false);

  const [balAmount, setBalAmount] = useState('');
  const [balType, setBalType] = useState<'balance' | 'winningCash' | 'bonusCash'>('balance');
  const [balReason, setBalReason] = useState('');

  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifImg, setNotifImg] = useState('');

  useEffect(() => {
    if (inspectUid) {
      const found = data.users.find((u) => u.uid === inspectUid);
      if (found) setSelectedUser(found);
      onClearInspect?.();
    }
  }, [inspectUid, data.users, onClearInspect]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return [...data.users]
      .sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''))
      .filter((u) => !q || u.displayName?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q));
  }, [data.users, search]);

  const activeUser = selectedUser ? data.users.find((u) => u.uid === selectedUser.uid) || selectedUser : null;

  const submitCreateUser = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newName.trim() || !newEmail.trim() || newPassword.length < 6) {
      setModalError('Name, valid email, and password (min 6 chars) are required.');
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      await api.createUser({
        displayName: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        initialBalance: Math.max(0, Number(newBalance) || 0),
      });
      setAddModalOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewBalance('0');
      setStatus({ msg: 'User created successfully.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUser) return;
    setSaving(true);
    setModalError(null);
    try {
      await api.updateUserBalance(activeUser.uid, {
        amount: Number(balAmount),
        type: balType,
        reason: balReason.trim(),
      });
      setBalAmount('');
      setBalReason('');
      setStatus({ msg: `Wallet updated for ${activeUser.displayName}.`, tone: 'success' });
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const executeConfirmAction = async () => {
    if (!confirmState) return;
    setSaving(true);
    try {
      if (confirmState.kind === 'block') {
        await api.setUserStatus(confirmState.user.uid, confirmState.nextStatus);
        setStatus({ msg: `User ${confirmState.nextStatus}.`, tone: 'success' });
      } else {
        await api.deleteUser(confirmState.user.uid);
        if (activeUser?.uid === confirmState.user.uid) setSelectedUser(null);
        setStatus({ msg: `User ${confirmState.user.displayName} deleted.`, tone: 'success' });
      }
      setConfirmState(null);
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmState(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSendIndividualNotif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUser) return;
    setSaving(true);
    setModalError(null);
    try {
      const res = await api.notifyUser(activeUser.uid, {
        title: notifTitle.trim(),
        message: notifMsg.trim(),
        imageUrl: notifImg.trim() || null,
      });
      setNotifTitle('');
      setNotifMsg('');
      setNotifImg('');
      const p = res.pushResult;
      const pushNote = p.targetedTokens > 0
        ? `FCM push sent to ${p.sentCount}/${p.targetedTokens} device(s).`
        : 'Saved in-app notification (no FCM device token on user).';
      setStatus({ msg: `Notification sent to ${activeUser.displayName}. ${pushNote}`, tone: 'success' });
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">Manage Users</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-2.5" style={{ color: 'var(--text-secondary)' }} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or email..."
              className="nm-input pl-9 pr-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => exportUsersPdf(data.users, data.settings.appName)}
            className="nm-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--primary-button-bg)' }}
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setAddModalOpen(true);
            }}
            className="nm-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--success-color)' }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No users found" description="No users match your search query." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4 font-semibold">UID</th>
                  <th className="py-3 px-4 font-semibold">Display Name</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Balance</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((u) => (
                  <tr key={u.uid} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {u.uid}
                        </span>
                        <CopyButton value={u.uid} label="Copy" />
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-medium">
                      {u.displayName || u.username || (u.email ? u.email.split('@')[0] : 'N/A')}
                    </td>
                    <td className="py-2.5 px-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {u.email || 'N/A'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{formatCurrency(u.balance)}</td>
                    <td
                      className="py-2.5 px-4 text-xs font-semibold capitalize"
                      style={{ color: u.status === 'blocked' ? 'var(--danger-color)' : 'var(--success-color)' }}
                    >
                      {u.status || 'active'}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setModalError(null);
                          setSelectedUser(u);
                        }}
                        aria-label={`Manage ${u.displayName || u.uid}`}
                        className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Manage</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmState({ kind: 'delete', user: u })}
                        aria-label={`Delete ${u.displayName || u.uid}`}
                        className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-white"
                        style={{ backgroundColor: 'var(--danger-color)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      <ModalDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New User"
        footer={
          <>
            <button type="button" onClick={() => setAddModalOpen(false)} className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => submitCreateUser()}
              disabled={saving}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              {saving ? 'Creating...' : 'Create User'}
            </button>
          </>
        }
      >
        <form onSubmit={submitCreateUser} className="space-y-4">
          <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
          <FieldInput id="new-u-name" label="Display Name" value={newName} onChange={setNewName} required />
          <FieldInput id="new-u-email" label="Email Address" type="email" value={newEmail} onChange={setNewEmail} required />
          <FieldInput id="new-u-pass" label="Password (min 6 chars)" type="password" value={newPassword} onChange={setNewPassword} required />
          <FieldInput id="new-u-bal" label="Initial Balance (₹)" type="number" step="any" min={0} value={newBalance} onChange={setNewBalance} />
        </form>
      </ModalDialog>

      {/* User Detail Modal */}
      <ModalDialog
        open={Boolean(activeUser)}
        onClose={() => setSelectedUser(null)}
        title={`User Details — ${activeUser?.displayName || ''}`}
        maxWidthClass="max-w-3xl"
      >
        {activeUser && (
          <div className="space-y-4">
            <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4 text-sm">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>User Info</h4>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs truncate">{activeUser.uid}</span>
                    <CopyButton value={activeUser.uid} />
                  </div>
                  <p>Email: <span className="font-medium">{activeUser.email}</span></p>
                  <p>Created At: <span className="font-mono text-xs">{formatDateTime(activeUser.createdAt)}</span></p>
                  <p>
                    Status:{' '}
                    <span
                      className="font-semibold capitalize"
                      style={{ color: activeUser.status === 'blocked' ? 'var(--danger-color)' : 'var(--success-color)' }}
                    >
                      {activeUser.status || 'active'}
                    </span>
                  </p>
                  <p>
                    Push Device:{' '}
                    <span
                      className="font-mono text-xs font-semibold"
                      style={{ color: activeUser.fcmToken ? 'var(--success-color)' : 'var(--text-secondary)' }}
                    >
                      {activeUser.fcmToken ? 'FCM Registered' : 'No FCM Token'}
                    </span>
                  </p>
                </div>

                <hr style={{ borderColor: 'var(--nm-dark)' }} />

                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Wallet</h4>
                  <p>Total Balance: <span className="font-mono font-semibold">{formatCurrency(activeUser.balance)}</span></p>
                  <p>Winning Cash: <span className="font-mono">{formatCurrency(activeUser.winningCash)}</span></p>
                  <p>Bonus Cash: <span className="font-mono">{formatCurrency(activeUser.bonusCash)}</span></p>
                </div>

                <hr style={{ borderColor: 'var(--nm-dark)' }} />

                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Referral Info</h4>
                  <div className="flex items-center justify-between">
                    <span>
                      Referral Code:{' '}
                      <strong className="font-mono" style={{ color: 'var(--info-color)' }}>
                        {activeUser.referralCode || 'N/A'}
                      </strong>
                    </span>
                    {activeUser.referralCode && <CopyButton value={activeUser.referralCode} />}
                  </div>
                  <p>Referred By: <span>{activeUser.referredBy || 'N/A'}</span></p>
                  <p>Matches / Won: <span className="font-mono">{activeUser.totalMatches || 0} / {activeUser.wonMatches || 0}</span></p>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        kind: 'block',
                        user: activeUser,
                        nextStatus: activeUser.status === 'blocked' ? 'active' : 'blocked',
                      })
                    }
                    className="nm-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white"
                    style={{
                      backgroundColor: activeUser.status === 'blocked' ? 'var(--success-color)' : 'var(--danger-color)',
                    }}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{activeUser.status === 'blocked' ? 'Unblock User' : 'Block User'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmState({ kind: 'delete', user: activeUser })}
                    className="nm-btn nm-btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                    style={{ color: 'var(--danger-color)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete User</span>
                  </button>
                </div>
              </div>

              <div className="space-y-5">
                <form onSubmit={handleUpdateBalance} className="space-y-3">
                  <h4 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Update Balance</h4>
                  <div className="grid grid-cols-2 gap-2.5">
                    <FieldInput
                      id="bal-amt"
                      label="Amount (+/-)"
                      type="number"
                      step="any"
                      value={balAmount}
                      onChange={setBalAmount}
                      placeholder="50 or -20"
                      required
                    />
                    <div>
                      <label htmlFor="bal-type" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                        Balance Type
                      </label>
                      <select
                        id="bal-type"
                        value={balType}
                        onChange={(e) => setBalType(e.target.value as 'balance' | 'winningCash' | 'bonusCash')}
                        className="nm-input w-full px-3 py-2 text-sm"
                      >
                        <option value="balance">Total Balance</option>
                        <option value="winningCash">Winning Cash</option>
                        <option value="bonusCash">Bonus Cash</option>
                      </select>
                    </div>
                  </div>
                  <FieldInput
                    id="bal-reason"
                    label="Reason"
                    value={balReason}
                    onChange={setBalReason}
                    placeholder="Manual Deposit, Correction etc."
                    required
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="nm-btn px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--warning-color)' }}
                  >
                    Update Balance
                  </button>
                </form>

                <hr style={{ borderColor: 'var(--nm-dark)' }} />

                <form onSubmit={handleSendIndividualNotif} className="space-y-3">
                  <h4 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>Send Notification (Individual)</h4>
                  <FieldInput id="ind-n-title" label="Title" value={notifTitle} onChange={setNotifTitle} required />
                  <div>
                    <label htmlFor="ind-n-msg" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                      Message *
                    </label>
                    <textarea
                      id="ind-n-msg"
                      rows={2}
                      required
                      value={notifMsg}
                      onChange={(e) => setNotifMsg(e.target.value)}
                      className="nm-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>
                  <ImageUploadField id="ind-n-img" label="Upload Image (Optional)" value={notifImg} onChange={setNotifImg} />
                  <button
                    type="submit"
                    disabled={saving}
                    className="nm-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--info-color)' }}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send to this User</span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={
          confirmState?.kind === 'delete'
            ? 'Delete User'
            : confirmState?.nextStatus === 'blocked'
              ? 'Block User'
              : 'Unblock User'
        }
        message={
          confirmState?.kind === 'delete'
            ? `Delete user "${confirmState.user.displayName}" (${confirmState.user.email}) from database? This cannot be undone.`
            : confirmState
              ? `Confirm ${confirmState.nextStatus === 'blocked' ? 'block' : 'unblock'} ${confirmState.user.displayName}?`
              : ''
        }
        confirmLabel={confirmState?.kind === 'delete' ? 'Delete' : 'Confirm'}
        tone={confirmState?.kind === 'block' && confirmState.nextStatus === 'active' ? 'success' : 'danger'}
        busy={saving}
        onCancel={() => setConfirmState(null)}
        onConfirm={executeConfirmAction}
      />
    </div>
  );
};

/* =========================== VERIFICATIONS =========================== */
export const VerificationsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);
  const [actionTarget, setActionTarget] = useState<{ uid: string; action: 'approved' | 'rejected'; name: string } | null>(null);
  const [note, setNote] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const sorted = useMemo(
    () => [...data.verificationRequests].sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0)),
    [data.verificationRequests]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleConfirm = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!actionTarget) return;
    if (actionTarget.action === 'rejected' && !note.trim()) {
      setStatus({ msg: 'Rejection reason is required.', tone: 'warning' });
      return;
    }
    try {
      await api.processVerification(actionTarget.uid, actionTarget.action, note.trim());
      setStatus({ msg: `Verification ${actionTarget.action} for ${actionTarget.name}.`, tone: 'success' });
      setActionTarget(null);
      setNote('');
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">Account Verifications</h2>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="nm-btn nm-btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>
      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card overflow-hidden">
        {sorted.length === 0 ? (
          <EmptyState title="No verification requests" description="Submitted player Free Fire profile verifications appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Free Fire Name</th>
                  <th className="py-3 px-4">UID / Level</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => (
                  <tr key={r.uid} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateTime(r.submittedAt)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium">{r.userName || 'User'}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{r.email || r.uid}</div>
                    </td>
                    <td className="py-2.5 px-4">{r.freeFireName}</td>
                    <td className="py-2.5 px-4">
                      <div className="font-mono text-xs">UID: {r.freeFireUid}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                        Level: {r.freeFireLevel || 'N/A'}
                      </div>
                      {r.screenshotUrl && (
                        <a
                          href={r.screenshotUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-medium hover:underline"
                          style={{ color: 'var(--info-color)' }}
                        >
                          View Screenshot
                        </a>
                      )}
                    </td>
                    <td
                      className="py-2.5 px-4 text-xs font-semibold capitalize"
                      style={{
                        color:
                          r.status === 'approved'
                            ? 'var(--success-color)'
                            : r.status === 'rejected'
                              ? 'var(--danger-color)'
                              : 'var(--warning-color)',
                      }}
                    >
                      {r.status}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setActionTarget({ uid: r.uid, action: 'approved', name: r.userName || r.uid });
                          setNote('');
                        }}
                        aria-label={`Approve ${r.userName || r.uid}`}
                        className="nm-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: 'var(--success-color)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionTarget({ uid: r.uid, action: 'rejected', name: r.userName || r.uid });
                          setNote('');
                        }}
                        aria-label={`Reject ${r.userName || r.uid}`}
                        className="nm-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white"
                        style={{ backgroundColor: 'var(--danger-color)' }}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={actionTarget?.action === 'approved' ? 'Approve Verification' : 'Reject Verification'}
        footer={
          <>
            <button type="button" onClick={() => setActionTarget(null)} className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleConfirm()}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              Confirm
            </button>
          </>
        }
      >
        <form onSubmit={handleConfirm} className="space-y-3">
          <FieldInput
            id="verify-note"
            label={actionTarget?.action === 'approved' ? 'Approval Note (Optional)' : 'Rejection Reason'}
            value={note}
            onChange={setNote}
            required={actionTarget?.action === 'rejected'}
          />
        </form>
      </ModalDialog>
    </div>
  );
};

/* =========================== STAFF =========================== */
export const StaffSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<StaffItem | null>(null);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StaffItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPass, setNewPass] = useState('');
  const [editName, setEditName] = useState('');

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return [...data.staff]
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
      .filter((s) => !q || s.name?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q));
  }, [data.staff, search]);

  const handleAdd = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newName.trim() || !newEmail.trim() || newPass.length < 6) {
      setModalError('Name, email, and password (min 6 chars) are required.');
      return;
    }
    setSaving(true);
    setModalError(null);
    try {
      await api.createStaff({ name: newName.trim(), email: newEmail.trim(), password: newPass });
      setAddOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPass('');
      setStatus({ msg: 'Staff member created.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (s: StaffItem) => {
    setModalError(null);
    setEditing(s);
    setEditName(s.name);
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await api.updateStaff(editing.uid, { name: editName.trim() });
      setStatus({ msg: 'Staff name updated.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    }
  };

  const handleToggleBlock = async (s: StaffItem) => {
    const next = s.status === 'active' ? 'blocked' : 'active';
    try {
      await api.updateStaff(s.uid, { status: next });
      setStatus({ msg: `Staff ${next}.`, tone: 'success' });
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    }
  };

  const handleResetPassword = async (s: StaffItem) => {
    try {
      const res = await api.resetStaffPassword(s.uid);
      setStatus({ msg: res.message, tone: 'info' });
    } catch (err) {
      setModalError((err as Error).message);
    }
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await api.deleteStaff(confirmDelete.uid);
      if (editing?.uid === confirmDelete.uid) setEditing(null);
      setConfirmDelete(null);
      setStatus({ msg: 'Staff deleted.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmDelete(null);
    } finally {
      setSaving(false);
    }
  };

  const activeStaff = editing ? data.staff.find((s) => s.uid === editing.uid) || editing : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">Manage Staff</h2>
        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3.5 top-2.5" style={{ color: 'var(--text-secondary)' }} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search staff..."
              className="nm-input pl-9 pr-3.5 py-2 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setAddOpen(true);
            }}
            className="nm-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--success-color)' }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Add Staff</span>
          </button>
        </div>
      </div>

      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No staff members" description="Add moderators or room managers here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Added On</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.uid} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4 font-medium">{s.name}</td>
                    <td className="py-2.5 px-4 text-xs" style={{ color: 'var(--text-secondary)' }}>{s.email}</td>
                    <td
                      className="py-2.5 px-4 text-xs font-semibold capitalize"
                      style={{ color: s.status === 'blocked' ? 'var(--danger-color)' : 'var(--success-color)' }}
                    >
                      {s.status || 'active'}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateTime(s.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(s)}
                        aria-label={`Edit ${s.name}`}
                        className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(s)}
                        aria-label={`Delete ${s.name}`}
                        className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-white"
                        style={{ backgroundColor: 'var(--danger-color)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add New Staff"
        footer={
          <>
            <button type="button" onClick={() => setAddOpen(false)} className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleAdd()}
              disabled={saving}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              {saving ? 'Creating...' : 'Create Staff'}
            </button>
          </>
        }
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
          <FieldInput id="st-name" label="Staff Name" value={newName} onChange={setNewName} required />
          <FieldInput id="st-email" label="Email Address" type="email" value={newEmail} onChange={setNewEmail} required />
          <FieldInput id="st-pass" label="Password (min 6 chars)" type="password" value={newPass} onChange={setNewPass} required />
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(activeStaff)}
        onClose={() => setEditing(null)}
        title={`Staff Details — ${activeStaff?.name || ''}`}
      >
        {activeStaff && (
          <div className="space-y-4 text-sm">
            <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
            <p>Email: <strong>{activeStaff.email}</strong></p>
            <p>Added On: <span className="font-mono text-xs">{formatDateTime(activeStaff.createdAt)}</span></p>
            <p>
              Status:{' '}
              <span
                className="font-semibold capitalize"
                style={{ color: activeStaff.status === 'blocked' ? 'var(--danger-color)' : 'var(--success-color)' }}
              >
                {activeStaff.status || 'active'}
              </span>
            </p>
            <form onSubmit={handleSaveName} className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--nm-dark)' }}>
              <FieldInput id="edit-st-name" label="Staff Name" value={editName} onChange={setEditName} required />
              <button
                type="submit"
                className="nm-btn px-4 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--primary-button-bg)' }}
              >
                Save Name
              </button>
            </form>
            <div className="flex flex-wrap gap-2 pt-2 border-t" style={{ borderColor: 'var(--nm-dark)' }}>
              <button
                type="button"
                onClick={() => handleResetPassword(activeStaff)}
                className="nm-btn nm-btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Send Password Reset</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleBlock(activeStaff)}
                className="nm-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--warning-color)' }}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>{activeStaff.status === 'blocked' ? 'Unblock Staff' : 'Block Staff'}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(activeStaff)}
                className="nm-btn inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--danger-color)' }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Staff</span>
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Staff"
        message={confirmDelete ? `Delete staff "${confirmDelete.name}" (${confirmDelete.email})? This cannot be undone.` : ''}
        confirmLabel="Delete Staff"
        tone="danger"
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
};

/* =========================== USER ANALYTICS =========================== */
export const UserAnalyticsSection: React.FC<{
  data: BootstrapPayload;
  onInspectUser: (uid: string) => void;
}> = ({ data, onInspectUser }) => {
  const analytics = useMemo(
    () =>
      computeUserAnalytics({
        users: data.users,
        deposits: data.deposits,
        tournaments: data.tournaments,
      }),
    [data]
  );

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold font-display">User Analytics</h2>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="nm-card p-5 space-y-3">
          <h3 className="text-sm font-semibold">Top 10 Spenders</h3>
          {analytics.topSpenders.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>No deposit data found.</p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--nm-dark)' }}>
              {analytics.topSpenders.map((s) => (
                <div key={s.uid} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="truncate pr-2">{s.displayName}</span>
                  <span className="font-mono font-semibold tabular-nums" style={{ color: 'var(--success-color)' }}>
                    {formatCurrency(s.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="nm-card p-5 space-y-3">
          <h3 className="text-sm font-semibold">Top 10 Active Players</h3>
          {analytics.mostActive.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>No activity data found.</p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--nm-dark)' }}>
              {analytics.mostActive.map((a) => (
                <div key={a.uid} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="truncate pr-2">{a.displayName}</span>
                  <span className="font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {a.matches} matches
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="nm-card p-5 space-y-3">
          <h3 className="text-sm font-semibold">Inactive Users (&gt; 15 days)</h3>
          {analytics.inactiveUsers.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>No inactive users found.</p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--nm-dark)' }}>
              {analytics.inactiveUsers.map((u) => (
                <div key={u.uid} className="py-2.5 flex items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{u.displayName || u.uid}</div>
                    <div className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                      Last login: {u.lastLogin ? formatDateTime(u.lastLogin) : 'Never'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectUser(u.uid)}
                    aria-label={`View or notify ${u.displayName || u.uid}`}
                    title="View / Notify"
                    className="nm-btn px-2.5 py-1.5 text-xs text-white shrink-0"
                    style={{ backgroundColor: 'var(--info-color)' }}
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
