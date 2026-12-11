import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Gift,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import { api, type BootstrapPayload } from '../services/apiClient';
import type {
  PromoCodeItem,
  SocialLinksMap,
  TransactionItem,
  UserBankItem,
  WithdrawalItem,
} from '../types/arena';
import {
  filterTransactions,
  formatCurrency,
  formatDateTime,
  isValidHttpUrl,
  summarizeTransactions,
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

/* =========================== TRANSACTIONS =========================== */
export const TransactionsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  const [selectedTx, setSelectedTx] = useState<(TransactionItem & { userName?: string; userEmail?: string }) | null>(null);

  const userMap = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);

  const allTransactions = useMemo(() => {
    const rows: Array<TransactionItem & { userName?: string; userEmail?: string }> = [];
    for (const [uid, txMap] of Object.entries(data.transactionsRaw || {})) {
      const user = userMap.get(uid);
      for (const [id, tx] of Object.entries(txMap || {})) {
        rows.push({
          id,
          uid,
          ...tx,
          userName: user?.displayName || 'User',
          userEmail: user?.email || uid,
        });
      }
    }
    return rows.sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
  }, [data.transactionsRaw, userMap]);

  const filtered = useMemo(() => filterTransactions(allTransactions, search, typeFilter), [allTransactions, search, typeFilter]);
  const summary = useMemo(() => summarizeTransactions(filtered), [filtered]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">User Transactions</h2>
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

      <div className="nm-card p-4 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-2.5" style={{ color: 'var(--text-secondary)' }} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, email, type, ID..."
            className="nm-input w-full pl-9 pr-3.5 py-2 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          aria-label="Filter transactions by type"
          className="nm-input px-3.5 py-2 text-sm"
        >
          <option value="all">All Types</option>
          <option value="deposit">Deposits</option>
          <option value="withdraw">Withdrawals</option>
          <option value="tournament">Tournament</option>
          <option value="promo">Promo Code</option>
          <option value="verification">Verification Plan</option>
        </select>
        <div className="grid grid-cols-3 text-center text-xs">
          <div>
            <div style={{ color: 'var(--text-secondary)' }}>Records</div>
            <div className="font-mono font-bold text-sm tabular-nums">{summary.count}</div>
          </div>
          <div>
            <div style={{ color: 'var(--text-secondary)' }}>Credits</div>
            <div className="font-mono font-bold text-sm tabular-nums" style={{ color: 'var(--success-color)' }}>
              {formatCurrency(summary.credits)}
            </div>
          </div>
          <div>
            <div style={{ color: 'var(--text-secondary)' }}>Debits</div>
            <div className="font-mono font-bold text-sm tabular-nums" style={{ color: 'var(--danger-color)' }}>
              {formatCurrency(summary.debits)}
            </div>
          </div>
        </div>
      </div>

      <div className="nm-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title="No transactions found" description="Adjust your search or type filter." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Details</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => (
                  <tr key={`${t.uid}-${t.id}`} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateTime(t.timestamp)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium">{t.userName}</div>
                      <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{t.userEmail}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-xs">{t.type}</td>
                    <td className="py-2.5 px-4 text-xs max-w-xs truncate">{t.description}</td>
                    <td
                      className="py-2.5 px-4 font-mono tabular-nums font-semibold"
                      style={{ color: t.amount >= 0 ? 'var(--success-color)' : 'var(--danger-color)' }}
                    >
                      {t.amount >= 0 ? '+' : '-'}
                      {formatCurrency(Math.abs(t.amount))}
                    </td>
                    <td className="py-2.5 px-4 text-xs capitalize">{t.status || 'completed'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTx(t)}
                        aria-label={`View invoice ${t.id}`}
                        className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog open={Boolean(selectedTx)} onClose={() => setSelectedTx(null)} title="Transaction Invoice">
        {selectedTx && (
          <div className="space-y-4">
            <div className="nm-input p-4 text-center">
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Amount</p>
              <p
                className="text-2xl font-bold font-mono tabular-nums mt-1"
                style={{ color: selectedTx.amount >= 0 ? 'var(--success-color)' : 'var(--danger-color)' }}
              >
                {selectedTx.amount >= 0 ? '+' : '-'}
                {formatCurrency(Math.abs(selectedTx.amount))}
              </p>
            </div>
            <div className="divide-y text-sm" style={{ borderColor: 'var(--nm-dark)' }}>
              <div className="py-2 flex justify-between"><span style={{ color: 'var(--text-secondary)' }}>Transaction ID</span><span className="font-mono text-xs">{selectedTx.id}</span></div>
              <div className="py-2 flex justify-between"><span style={{ color: 'var(--text-secondary)' }}>User</span><span>{selectedTx.userName} ({selectedTx.userEmail})</span></div>
              <div className="py-2 flex justify-between"><span style={{ color: 'var(--text-secondary)' }}>Type</span><span className="font-mono text-xs">{selectedTx.type}</span></div>
              <div className="py-2 flex justify-between"><span style={{ color: 'var(--text-secondary)' }}>Timestamp</span><span className="font-mono text-xs">{formatDateTime(selectedTx.timestamp)}</span></div>
              <div className="py-2 flex justify-between gap-4"><span style={{ color: 'var(--text-secondary)' }}>Description</span><span className="text-right">{selectedTx.description}</span></div>
              {selectedTx.balanceAfter != null && (
                <div className="py-2 flex justify-between"><span style={{ color: 'var(--text-secondary)' }}>Balance After</span><span className="font-mono">{formatCurrency(selectedTx.balanceAfter)}</span></div>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
};

/* =========================== WITHDRAWALS =========================== */
export const WithdrawalsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [tab, setTab] = useState<'pending' | 'completed' | 'rejected'>('pending');
  const [actionModal, setActionModal] = useState<{ item: WithdrawalItem; action: 'approve' | 'reject' } | null>(null);
  const [noteOrReason, setNoteOrReason] = useState('');
  const [processing, setProcessing] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  const userMap = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);

  const rows = useMemo(
    () =>
      data.withdrawals
        .filter((w) => w.status === tab)
        .sort((a, b) => (b.requestTimestamp || 0) - (a.requestTimestamp || 0)),
    [data.withdrawals, tab]
  );

  const counts = useMemo(
    () => ({
      pending: data.withdrawals.filter((w) => w.status === 'pending').length,
      completed: data.withdrawals.filter((w) => w.status === 'completed').length,
      rejected: data.withdrawals.filter((w) => w.status === 'rejected').length,
    }),
    [data.withdrawals]
  );

  const handleConfirm = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!actionModal) return;
    if (actionModal.action === 'reject' && !noteOrReason.trim()) {
      setModalError('Rejection reason is required.');
      return;
    }
    setProcessing(true);
    setModalError(null);
    try {
      await api.processWithdrawal(actionModal.item.id, actionModal.action, noteOrReason.trim());
      setStatus({
        msg: `Withdrawal ${actionModal.action} successfully!`,
        tone: 'success',
      });
      setActionModal(null);
      setNoteOrReason('');
      await onRefresh();
    } catch (err) {
      setModalError((err as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">Manage Withdrawals</h2>
        <div className="nm-card inline-flex p-1.5 gap-1.5" style={{ borderRadius: '14px', boxShadow: 'var(--nm-out-sm)' }}>
          {(['pending', 'completed', 'rejected'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium capitalize transition-all whitespace-nowrap ${
                tab === t ? 'nm-tab-active' : 'hover:opacity-80'
              }`}
              style={tab === t ? { color: 'var(--primary-button-bg)' } : { color: 'var(--text-secondary)' }}
            >
              {t} ({counts[t]})
            </button>
          ))}
        </div>
      </div>

      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title={`No ${tab} withdrawals found`} description="Payout requests in this queue will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">Requested At</th>
                  {tab !== 'pending' && <th className="py-3 px-4">Processed At</th>}
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">{tab === 'pending' ? 'Actions' : tab === 'completed' ? 'Admin Note' : 'Reason'}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((w) => {
                  const u = userMap.get(w.userId);
                  return (
                    <tr key={w.id} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                      <td className="py-2.5 px-4 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateTime(w.requestTimestamp)}
                      </td>
                      {tab !== 'pending' && (
                        <td className="py-2.5 px-4 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                          {formatDateTime(w.processedAt)}
                        </td>
                      )}
                      <td className="py-2.5 px-4">
                        <div className="font-medium">{u?.displayName || w.userId}</div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{u?.email || w.userId}</div>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums font-semibold">{formatCurrency(w.amount)}</td>
                      <td className="py-2.5 px-4">
                        <div>{w.methodDetails?.methodName || w.method || 'N/A'}</div>
                        {w.methodDetails?.accountInfo && (
                          <div className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                            {w.methodDetails.accountInfo}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {tab === 'pending' ? (
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ item: w, action: 'approve' });
                                setNoteOrReason('');
                                setModalError(null);
                              }}
                              aria-label={`Approve withdrawal ${w.id}`}
                              className="nm-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white"
                              style={{ backgroundColor: 'var(--success-color)' }}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActionModal({ item: w, action: 'reject' });
                                setNoteOrReason('');
                                setModalError(null);
                              }}
                              aria-label={`Reject withdrawal ${w.id}`}
                              className="nm-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white"
                              style={{ backgroundColor: 'var(--danger-color)' }}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {tab === 'completed' ? w.adminNote || 'Approved' : w.rejectReason || 'Rejected'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={actionModal?.action === 'approve' ? 'Approve Withdrawal' : 'Reject Withdrawal'}
        footer={
          <>
            <button type="button" onClick={() => setActionModal(null)} className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleConfirm()}
              disabled={processing}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{
                backgroundColor: actionModal?.action === 'approve' ? 'var(--success-color)' : 'var(--danger-color)',
              }}
            >
              {processing ? 'Processing...' : actionModal?.action === 'approve' ? 'Approve' : 'Reject'}
            </button>
          </>
        }
      >
        {actionModal && (
          <form onSubmit={handleConfirm} className="space-y-3 text-sm">
            <StatusBanner message={modalError} tone="danger" onDismiss={() => setModalError(null)} />
            <div className="flex items-center justify-between">
              <span>Request ID: <span className="font-mono text-xs">{actionModal.item.id}</span></span>
              <CopyButton value={actionModal.item.id} />
            </div>
            <p>Amount: <strong className="font-mono">{formatCurrency(actionModal.item.amount)}</strong></p>
            <p>
              Method: <strong>{actionModal.item.methodDetails?.methodName || actionModal.item.method}</strong>{' '}
              {actionModal.item.methodDetails?.accountInfo ? `(${actionModal.item.methodDetails.accountInfo})` : ''}
            </p>
            <FieldInput
              id="wd-note-reason"
              label={actionModal.action === 'approve' ? 'Admin Note / Txn ID (Optional)' : 'Reason for Rejection'}
              value={noteOrReason}
              onChange={setNoteOrReason}
              required={actionModal.action === 'reject'}
              placeholder={actionModal.action === 'approve' ? 'UTR / Transaction ID' : 'Reason for rejection'}
            />
          </form>
        )}
      </ModalDialog>
    </div>
  );
};

/* =========================== USER BANKS =========================== */
export const UserBanksSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [editing, setEditing] = useState<UserBankItem | null>(null);
  const [method, setMethod] = useState('UPI');
  const [holder, setHolder] = useState('');
  const [accountId, setAccountId] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  const userMap = useMemo(() => new Map(data.users.map((u) => [u.uid, u])), [data.users]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const openEdit = (b: UserBankItem) => {
    setEditing(b);
    setMethod(b.method || 'UPI');
    setHolder(b.accountHolder || '');
    setAccountId(b.accountId || '');
    setBankName(b.bankName || '');
    setAccountNumber(b.accountNumber || '');
    setIfsc(b.ifsc || '');
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await api.updateUserBank(editing.uid, {
        method,
        accountHolder: holder.trim(),
        accountId: accountId.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        ifsc: ifsc.trim(),
      });
      setEditing(null);
      setStatus({ msg: 'User bank details updated.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDeleteUid) return;
    setSaving(true);
    try {
      await api.deleteUserBank(confirmDeleteUid);
      setConfirmDeleteUid(null);
      setStatus({ msg: 'Bank record deleted.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmDeleteUid(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">User Bank Details</h2>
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
        {data.userBanks.length === 0 ? (
          <EmptyState title="No bank details saved" description="Saved payout methods from players appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Holder</th>
                  <th className="py-3 px-4">Account Details</th>
                  <th className="py-3 px-4">Saved</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.userBanks.map((b) => {
                  const u = userMap.get(b.uid);
                  const detail =
                    b.method === 'Bank'
                      ? `${b.bankName || ''} · ${b.accountNumber || ''} · ${b.ifsc || ''}`
                      : b.accountId || '';
                  return (
                    <tr key={b.uid} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                      <td className="py-2.5 px-4">
                        <div className="font-medium">{u?.displayName || b.uid}</div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{u?.email || b.uid}</div>
                      </td>
                      <td className="py-2.5 px-4 font-semibold" style={{ color: 'var(--info-color)' }}>{b.method}</td>
                      <td className="py-2.5 px-4">{b.accountHolder}</td>
                      <td className="py-2.5 px-4 font-mono text-xs">{detail}</td>
                      <td className="py-2.5 px-4 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateTime(b.createdAt)}
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          aria-label={`Edit bank for ${u?.displayName || b.uid}`}
                          className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUid(b.uid)}
                          aria-label={`Delete bank for ${u?.displayName || b.uid}`}
                          className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-white"
                          style={{ backgroundColor: 'var(--danger-color)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit User Bank"
        footer={
          <>
            <button type="button" onClick={() => setEditing(null)} className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="nm-btn px-4 py-2 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--primary-button-bg)' }}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </>
        }
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label htmlFor="bk-method" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Method</label>
            <select
              id="bk-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="nm-input w-full px-3.5 py-2 text-sm"
            >
              {['PhonePe', 'GPay', 'Paytm', 'FamPay', 'Bank', 'UPI'].map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <FieldInput id="bk-holder" label="Account Holder" value={holder} onChange={setHolder} />
          <FieldInput id="bk-id" label="Mobile / UPI ID" value={accountId} onChange={setAccountId} />
          <FieldInput id="bk-name" label="Bank Name" value={bankName} onChange={setBankName} />
          <FieldInput id="bk-num" label="Account Number" value={accountNumber} onChange={setAccountNumber} />
          <FieldInput id="bk-ifsc" label="IFSC" value={ifsc} onChange={setIfsc} />
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteUid)}
        title="Delete Bank Details"
        message="Are you sure you want to delete this user bank record?"
        confirmLabel="Delete"
        tone="danger"
        busy={saving}
        onCancel={() => setConfirmDeleteUid(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
};

/* =========================== REFERRALS =========================== */
export const ReferralsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [tab, setTab] = useState<'pending' | 'credited'>('pending');
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  const rows = useMemo(
    () =>
      data.pendingReferrals
        .filter((r) => (tab === 'pending' ? r.status === 'pending' : r.status === 'credited'))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)),
    [data.pendingReferrals, tab]
  );

  const handleCredit = async (id: string) => {
    try {
      const res = await api.creditReferral(id);
      setStatus({ msg: `Referral bonus of ${formatCurrency(res.bonus)} credited.`, tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold font-display">Manage Referrals</h2>
        <div className="nm-card inline-flex p-1.5 gap-1.5" style={{ borderRadius: '14px', boxShadow: 'var(--nm-out-sm)' }}>
          <button
            type="button"
            onClick={() => setTab('pending')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${tab === 'pending' ? 'nm-tab-active' : ''}`}
            style={tab === 'pending' ? { color: 'var(--primary-button-bg)' } : { color: 'var(--text-secondary)' }}
          >
            Pending
          </button>
          <button
            type="button"
            onClick={() => setTab('credited')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium ${tab === 'credited' ? 'nm-tab-active' : ''}`}
            style={tab === 'credited' ? { color: 'var(--primary-button-bg)' } : { color: 'var(--text-secondary)' }}
          >
            Completed
          </button>
        </div>
      </div>

      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState title={`No ${tab === 'pending' ? 'pending' : 'completed'} referrals found`} description="Referral claims appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">{tab === 'pending' ? 'Date' : 'Credited At'}</th>
                  <th className="py-3 px-4">Referrer</th>
                  <th className="py-3 px-4">Referred User</th>
                  <th className="py-3 px-4 text-right">{tab === 'pending' ? 'Action' : 'Bonus'}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateTime(tab === 'pending' ? r.timestamp : r.creditedAt)}
                    </td>
                    <td className="py-2.5 px-4">{r.referrerEmail || r.referrerUid}</td>
                    <td className="py-2.5 px-4">{r.referredEmail || r.referredUid}</td>
                    <td className="py-2.5 px-4 text-right">
                      {tab === 'pending' ? (
                        <button
                          type="button"
                          onClick={() => handleCredit(r.id)}
                          className="nm-btn inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white"
                          style={{ backgroundColor: 'var(--success-color)' }}
                        >
                          <Gift className="w-3.5 h-3.5" />
                          <span>Credit</span>
                        </button>
                      ) : (
                        <span className="font-mono font-semibold" style={{ color: 'var(--success-color)' }}>
                          {formatCurrency(r.bonusAmount)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

/* =========================== PROMO CODES =========================== */
export const PromoCodesSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const formRef = useRef<HTMLFormElement | null>(null);
  const toLocal = (ts: number) => {
    const d = new Date(ts);
    const off = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - off).toISOString().slice(0, 16);
  };

  const [code, setCode] = useState('');
  const [validFrom, setValidFrom] = useState(toLocal(Date.now()));
  const [validUntil, setValidUntil] = useState(toLocal(Date.now() + 7 * 86_400_000));
  const [maxClaims, setMaxClaims] = useState('100');
  const [rewardMode, setRewardMode] = useState<'fixed' | 'random' | 'tiered'>('fixed');
  const [fixedAmount, setFixedAmount] = useState('10');
  const [randomMin, setRandomMin] = useState('5');
  const [randomMax, setRandomMax] = useState('50');
  const [tierRewards, setTierRewards] = useState('100,50,25,10');
  const [defaultTierAmount, setDefaultTierAmount] = useState('5');
  const [eligibility, setEligibility] = useState<'all' | 'meta'>('all');
  const [depositRequired, setDepositRequired] = useState(false);
  const [requiresTelegram, setRequiresTelegram] = useState(true);
  const [requiresWhatsapp, setRequiresWhatsapp] = useState(true);
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<PromoCodeItem | null>(null);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.savePromoCode({
        code,
        validFrom: validFrom ? new Date(validFrom).getTime() : Date.now(),
        validUntil: new Date(validUntil).getTime(),
        maxClaims: Number(maxClaims),
        rewardMode,
        fixedAmount: Number(fixedAmount),
        randomMin: Number(randomMin),
        randomMax: Number(randomMax),
        tierRewards: tierRewards.split(',').map((s) => Number(s.trim())).filter((n) => !Number.isNaN(n) && n >= 0),
        defaultTierAmount: Number(defaultTierAmount),
        eligibility,
        depositRequired,
        requiresTelegram,
        requiresWhatsapp,
        active,
      });
      setStatus({ msg: `Promo code ${code.toUpperCase()} saved.`, tone: 'success' });
      setCode('');
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (c: PromoCodeItem) => {
    setCode(c.code);
    setValidFrom(c.validFrom ? toLocal(c.validFrom) : '');
    setValidUntil(c.validUntil ? toLocal(c.validUntil) : '');
    setMaxClaims(String(c.maxClaims || 100));
    setRewardMode(c.rewardMode || 'fixed');
    setFixedAmount(String(c.fixedAmount || 0));
    setRandomMin(String(c.randomMin || 0));
    setRandomMax(String(c.randomMax || 0));
    setTierRewards((c.tierRewards || []).join(','));
    setDefaultTierAmount(String(c.defaultTierAmount || 0));
    setEligibility(c.eligibility || 'all');
    setDepositRequired(Boolean(c.depositRequired));
    setRequiresTelegram(Boolean(c.requiresTelegram));
    setRequiresWhatsapp(Boolean(c.requiresWhatsapp));
    setActive(c.active !== false);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const executeDelete = async () => {
    if (!confirmDelete) return;
    setSaving(true);
    try {
      await api.deletePromoCode(confirmDelete.code);
      setConfirmDelete(null);
      setStatus({ msg: `Promo code ${confirmDelete.code} deleted.`, tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmDelete(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold font-display">Create Promo Code</h2>
      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <form ref={formRef} onSubmit={handleSave} className="nm-card p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <FieldInput id="pc-code" label="Promo Code" value={code} onChange={(v) => setCode(v.toUpperCase())} placeholder="FIRE100" required />
          <FieldInput id="pc-from" label="Valid From" type="datetime-local" value={validFrom} onChange={setValidFrom} />
          <FieldInput id="pc-until" label="Valid Until" type="datetime-local" value={validUntil} onChange={setValidUntil} required />
          <FieldInput id="pc-max" label="Maximum Claims" type="number" min={1} value={maxClaims} onChange={setMaxClaims} />
          <div>
            <label htmlFor="pc-mode" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Reward Mode</label>
            <select
              id="pc-mode"
              value={rewardMode}
              onChange={(e) => setRewardMode(e.target.value as 'fixed' | 'random' | 'tiered')}
              className="nm-input w-full px-3.5 py-2 text-sm"
            >
              <option value="fixed">Fixed Amount</option>
              <option value="random">Random Amount</option>
              <option value="tiered">User-wise Tier Amount</option>
            </select>
          </div>
          <FieldInput id="pc-fixed" label="Fixed Amount (₹)" type="number" min={0} value={fixedAmount} onChange={setFixedAmount} />
          <FieldInput id="pc-rmin" label="Random Min (₹)" type="number" min={0} value={randomMin} onChange={setRandomMin} />
          <FieldInput id="pc-rmax" label="Random Max (₹)" type="number" min={0} value={randomMax} onChange={setRandomMax} />
          <FieldInput id="pc-tiers" label="Tier Rewards (1st, 2nd, 3rd...)" value={tierRewards} onChange={setTierRewards} placeholder="100,50,25,10" />
          <FieldInput id="pc-deftier" label="Default Tier Amount (₹)" type="number" min={0} value={defaultTierAmount} onChange={setDefaultTierAmount} />
          <div>
            <label htmlFor="pc-elig" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Eligibility</label>
            <select
              id="pc-elig"
              value={eligibility}
              onChange={(e) => setEligibility(e.target.value as 'all' | 'meta')}
              className="nm-input w-full px-3.5 py-2 text-sm"
            >
              <option value="all">All Users</option>
              <option value="meta">Meta Verify Only</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium">
          <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={depositRequired} onChange={(e) => setDepositRequired(e.target.checked)} /> Deposit Required</label>
          <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={requiresTelegram} onChange={(e) => setRequiresTelegram(e.target.checked)} /> Join Telegram</label>
          <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={requiresWhatsapp} onChange={(e) => setRequiresWhatsapp(e.target.checked)} /> Join WhatsApp</label>
          <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="nm-btn inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--success-color)' }}
        >
          <Plus className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Create / Update Code'}</span>
        </button>
      </form>

      <div className="flex items-center justify-between">
        <h3 className="text-base font-bold font-display">Created Codes</h3>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          aria-label="Refresh promo codes"
          className="nm-btn nm-btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="nm-card overflow-hidden">
        {data.promoCodes.length === 0 ? (
          <EmptyState title="No promo codes created" description="Create a promo code above to reward players." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Validity</th>
                  <th className="py-3 px-4">Reward</th>
                  <th className="py-3 px-4">Claims</th>
                  <th className="py-3 px-4">Rules</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.promoCodes.map((c) => {
                  const reward =
                    c.rewardMode === 'random'
                      ? `₹${c.randomMin}–₹${c.randomMax}`
                      : c.rewardMode === 'tiered'
                        ? `Tiered (${(c.tierRewards || []).join(',')})`
                        : `₹${c.fixedAmount}`;
                  return (
                    <tr key={c.code} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                      <td className="py-2.5 px-4 font-mono font-semibold">
                        {c.code}{' '}
                        <span
                          className="ml-2 text-xs font-sans"
                          style={{ color: c.active ? 'var(--success-color)' : 'var(--text-secondary)' }}
                        >
                          {c.active ? 'Active' : 'Off'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateTime(c.validFrom)} → {formatDateTime(c.validUntil)}
                      </td>
                      <td className="py-2.5 px-4 font-mono">{reward}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">{c.claimCount || 0} / {c.maxClaims}</td>
                      <td className="py-2.5 px-4 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {[
                          c.eligibility === 'meta' ? 'Meta Only' : 'All Users',
                          c.depositRequired ? 'Deposit' : null,
                          c.requiresTelegram ? 'TG' : null,
                          c.requiresWhatsapp ? 'WA' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleEdit(c)}
                          aria-label={`Edit promo code ${c.code}`}
                          className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1.5 text-xs"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(c)}
                          aria-label={`Delete promo code ${c.code}`}
                          className="nm-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-white"
                          style={{ backgroundColor: 'var(--danger-color)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete Promo Code"
        message={confirmDelete ? `Delete promo code "${confirmDelete.code}"?` : ''}
        confirmLabel="Delete Code"
        tone="danger"
        busy={saving}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
};

/* =========================== NOTIFICATIONS =========================== */
export const NotificationsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [targetMode, setTargetMode] = useState<'all' | 'user'>('all');
  const [targetUid, setTargetUid] = useState('');
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  const sorted = useMemo(
    () => [...data.notifications].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)),
    [data.notifications]
  );

  const fcmUsers = useMemo(
    () =>
      data.users.map((u) => ({
        user: u,
        hasToken: Boolean(
          (typeof u.fcmToken === 'string' && u.fcmToken.trim().length >= 10) ||
            (u.fcmTokens && Object.keys(u.fcmTokens).length > 0)
        ),
      })),
    [data.users]
  );

  const fcmDeviceCount = useMemo(
    () => data.push?.registeredDevicesCount ?? fcmUsers.filter((x) => x.hasToken).length,
    [data.push, fcmUsers]
  );

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (targetMode === 'user' && !targetUid) {
      setStatus({ msg: 'Please select a player to send a direct push notification.', tone: 'warning' });
      return;
    }
    setSending(true);
    setStatus(null);
    try {
      const res = await api.sendGlobalNotification({
        title: title.trim(),
        message: message.trim(),
        imageUrl: imageUrl.trim() || null,
        targetMode,
        targetUid: targetMode === 'user' ? targetUid : undefined,
        topic: targetMode === 'all' && topic.trim() ? topic.trim() : null,
      });

      const p = res.pushResult;
      const pushSummary = !p.fcmEnabled
        ? 'Saved to database (FCM SDK inactive).'
        : p.targetedTokens === 0 && !p.topicSent
          ? 'Saved in-app notification (no registered Android FCM token found).'
          : `Push sent to ${p.sentCount}/${p.targetedTokens} device(s)${
              p.topicSent ? ' + FCM topic' : ''
            }${p.failedCount > 0 ? ` (${p.failedCount} failed)` : ''}.`;

      setTitle('');
      setMessage('');
      setImageUrl('');
      setStatus({
        msg: `${targetMode === 'user' ? 'Direct notification' : 'Broadcast'} completed. ${pushSummary}`,
        tone: p.failedCount > 0 && p.sentCount === 0 && !p.topicSent ? 'warning' : 'success',
      });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSending(false);
    }
  };

  const executeDelete = async () => {
    if (!confirmDeleteId) return;
    setSending(true);
    try {
      await api.deleteGlobalNotification(confirmDeleteId);
      setConfirmDeleteId(null);
      setStatus({ msg: 'Notification deleted.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
      setConfirmDeleteId(null);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">Send Notifications</h2>
          <p className="text-xs mt-0.5 font-mono" style={{ color: 'var(--text-secondary)' }}>
            FCM Push: {data.push?.fcmReady ? 'Connected' : 'Inactive'} · App: {data.push?.androidPackageName || 'com.firexarena.app'} · Active Devices: {fcmDeviceCount}/{data.users.length}
          </p>
        </div>
      </div>

      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <form onSubmit={handleSend} className="nm-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Send Firebase Push Notification</h3>
          <div className="nm-card inline-flex p-1.5 gap-1.5" style={{ borderRadius: '14px', boxShadow: 'var(--nm-out-sm)' }}>
            <button
              type="button"
              onClick={() => setTargetMode('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium ${targetMode === 'all' ? 'nm-tab-active' : ''}`}
              style={targetMode === 'all' ? { color: 'var(--primary-button-bg)' } : { color: 'var(--text-secondary)' }}
            >
              All Users ({fcmDeviceCount})
            </button>
            <button
              type="button"
              onClick={() => setTargetMode('user')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium ${targetMode === 'user' ? 'nm-tab-active' : ''}`}
              style={targetMode === 'user' ? { color: 'var(--primary-button-bg)' } : { color: 'var(--text-secondary)' }}
            >
              Single Player
            </button>
          </div>
        </div>

        {targetMode === 'user' ? (
          <div>
            <label htmlFor="gn-target-user" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Select Player *
            </label>
            <select
              id="gn-target-user"
              value={targetUid}
              onChange={(e) => setTargetUid(e.target.value)}
              required
              className="nm-input w-full px-3.5 py-2 text-sm"
            >
              <option value="">-- Choose Registered Player --</option>
              {fcmUsers.map(({ user, hasToken }) => (
                <option key={user.uid} value={user.uid}>
                  {user.displayName || user.email || user.uid} — {hasToken ? 'FCM Ready' : 'In-App Only'}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <FieldInput
            id="gn-topic"
            label="FCM Topic (Optional, e.g. all)"
            value={topic}
            onChange={setTopic}
            placeholder="Leave blank for registered device multicast, or enter topic e.g. all"
          />
        )}

        <FieldInput id="gn-title" label="Title" value={title} onChange={setTitle} required placeholder="Tournament Room Live!" />
        <div>
          <label htmlFor="gn-msg" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>Message *</label>
          <textarea
            id="gn-msg"
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Room ID & Password are now available. Join before match start!"
            className="nm-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>
        <ImageUploadField id="gn-img" label="Upload Image (Optional)" value={imageUrl} onChange={setImageUrl} />
        <button
          type="submit"
          disabled={sending}
          className="nm-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--primary-button-bg)' }}
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? 'Sending...' : targetMode === 'user' ? 'Send Push to Player' : 'Send to All Users'}</span>
        </button>
      </form>

      <div className="nm-card overflow-hidden">
        <div className="px-5 py-3.5 border-b text-sm font-semibold" style={{ borderColor: 'var(--nm-dark)' }}>
          Global Notification History
        </div>
        {sorted.length === 0 ? (
          <EmptyState title="No notifications sent yet" description="Broadcast alerts will appear in this log." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b text-xs" style={{ borderColor: 'var(--nm-dark)', color: 'var(--text-secondary)' }}>
                  <th className="py-3 px-4">Sent</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Message</th>
                  <th className="py-3 px-4">Image</th>
                  <th className="py-3 px-4">FCM Delivery</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((n) => (
                  <tr key={n.id} className="border-b last:border-b-0 nm-row-hover" style={{ borderColor: 'var(--nm-dark)' }}>
                    <td className="py-2.5 px-4 text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
                      {formatDateTime(n.timestamp)}
                    </td>
                    <td className="py-2.5 px-4 font-medium">{n.title}</td>
                    <td className="py-2.5 px-4 text-xs max-w-md">{n.message}</td>
                    <td className="py-2.5 px-4 text-xs">
                      {n.imageUrl ? (
                        <a
                          href={n.imageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium hover:underline"
                          style={{ color: 'var(--info-color)' }}
                        >
                          View Image
                        </a>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>None</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {n.pushStats ? (
                        <span
                          style={{
                            color:
                              n.pushStats.sentCount > 0 || n.pushStats.topicSent
                                ? 'var(--success-color)'
                                : 'var(--text-secondary)',
                          }}
                        >
                          {n.pushStats.sentCount}/{n.pushStats.targetedTokens} sent
                          {n.pushStats.topicSent ? ' · topic' : ''}
                        </span>
                      ) : (
                        'In-app'
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(n.id)}
                        aria-label={`Delete notification ${n.title}`}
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

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Delete Notification"
        message="Delete this notification from global history?"
        confirmLabel="Delete"
        tone="danger"
        busy={sending}
        onCancel={() => setConfirmDeleteId(null)}
        onConfirm={executeDelete}
      />
    </div>
  );
};

/* =========================== SOCIAL LINKS =========================== */
const DEFAULT_SOCIAL_LINKS: SocialLinksMap = {
  telegram: { enabled: true, label: 'Telegram Channel', url: '' },
  youtube: { enabled: true, label: 'YouTube Channel', url: '' },
  facebook: { enabled: false, label: 'Facebook', url: '' },
  instagram: { enabled: true, label: 'Instagram', url: '' },
  whatsapp: { enabled: true, label: 'WhatsApp Community', url: '' },
  other: { enabled: false, label: 'Discord / Other', url: '' },
};

export const SocialLinksSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [communityLabel, setCommunityLabel] = useState(
    data.settings.socialCommunityLabel || 'Join Our Community'
  );
  const [links, setLinks] = useState<SocialLinksMap>({
    ...DEFAULT_SOCIAL_LINKS,
    ...(data.settings.socialLinks || {}),
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  useEffect(() => {
    setCommunityLabel(data.settings.socialCommunityLabel || 'Join Our Community');
    setLinks({
      ...DEFAULT_SOCIAL_LINKS,
      ...(data.settings.socialLinks || {}),
    });
  }, [data.settings.socialCommunityLabel, data.settings.socialLinks]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const [key, item] of Object.entries(links)) {
      if (item.enabled && item.url && !isValidHttpUrl(item.url)) {
        setStatus({ msg: `${item.label || key}: please enter a valid http/https URL.`, tone: 'warning' });
        return;
      }
    }
    setSaving(true);
    try {
      await api.updateSettings({
        socialCommunityLabel: communityLabel.trim() || 'Join Our Community',
        socialLinks: links,
      });
      setStatus({ msg: 'Social links saved successfully.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold font-display">Social Links Settings</h2>
      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <form onSubmit={handleSave} className="space-y-4">
        <div className="nm-card p-5">
          <FieldInput
            id="soc-btn-label"
            label="Profile Button Label"
            value={communityLabel}
            onChange={setCommunityLabel}
            placeholder="Join FIRE X ARENA Community"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(Object.keys(links) as Array<keyof SocialLinksMap>).map((key) => {
            const item = links[key];
            return (
              <div key={key} className="nm-card p-5 space-y-3">
                <label className="inline-flex items-center gap-2 text-sm font-semibold capitalize cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) =>
                      setLinks((prev) => ({
                        ...prev,
                        [key]: { ...prev[key], enabled: e.target.checked },
                      }))
                    }
                  />
                  <span>{key}</span>
                </label>
                <FieldInput
                  id={`soc-lbl-${key}`}
                  label="Display Label"
                  value={item.label}
                  onChange={(v) =>
                    setLinks((prev) => ({ ...prev, [key]: { ...prev[key], label: v } }))
                  }
                />
                <FieldInput
                  id={`soc-url-${key}`}
                  label="Channel URL"
                  type="url"
                  value={item.url}
                  onChange={(v) =>
                    setLinks((prev) => ({ ...prev, [key]: { ...prev[key], url: v } }))
                  }
                  placeholder="https://..."
                />
              </div>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="nm-btn px-5 py-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--primary-button-bg)' }}
        >
          {saving ? 'Saving...' : 'Save Social Links'}
        </button>
      </form>
    </div>
  );
};
