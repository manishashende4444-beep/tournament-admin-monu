import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Flag,
  Gamepad2,
  Hourglass,
  Image as ImageIcon,
  Trophy,
  UserCheck,
  Users,
  XOctagon,
} from 'lucide-react';
import { api, type BootstrapPayload } from '../services/apiClient';
import { computeDashboardSummary } from '../utils/arenaLogic';
import { ConfirmDialog, StatusBanner } from './ui';

interface DashboardSectionProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
  onNavigate: (sectionId: string) => void;
}

export const DashboardSection: React.FC<DashboardSectionProps> = ({ data, onRefresh, onNavigate }) => {
  const [seeding, setSeeding] = useState(false);
  const [confirmSeedOpen, setConfirmSeedOpen] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const summary = useMemo(
    () =>
      computeDashboardSummary({
        users: data.users,
        tournaments: data.tournaments,
        withdrawals: data.withdrawals,
        gamesCount: data.games.length,
        promotionsCount: data.promotions.length,
        staffCount: data.staff.length,
      }),
    [data]
  );

  const maxCount = Math.max(1, ...summary.signupSeries.map((d) => d.count));
  const isEmptyDb = data.users.length === 0 && data.tournaments.length === 0 && data.games.length === 0;

  const executeSeed = async () => {
    setSeeding(true);
    setStatusMsg(null);
    try {
      await api.seedData();
      setConfirmSeedOpen(false);
      await onRefresh();
      setStatusMsg('Sample tournament, user, and financial records loaded.');
    } catch (err) {
      setStatusMsg((err as Error).message);
    } finally {
      setSeeding(false);
    }
  };

  const handleSeedClick = () => {
    if (isEmptyDb) {
      void executeSeed();
    } else {
      setConfirmSeedOpen(true);
    }
  };

  const kpis = [
    { label: 'Total Users', value: summary.totalUsers, icon: Users, color: 'var(--primary-button-bg)', section: 'users' },
    { label: 'Active/Upcoming Tournaments', value: summary.activeTournaments, icon: Trophy, color: 'var(--info-color)', section: 'tournaments' },
    { label: 'Pending Withdrawals', value: summary.pendingWithdrawals, icon: Hourglass, color: 'var(--warning-color)', section: 'withdrawals' },
    { label: 'Completed Withdrawals', value: summary.completedWithdrawals, icon: CheckCircle2, color: 'var(--success-color)', section: 'withdrawals' },
    { label: 'Rejected Withdrawals', value: summary.rejectedWithdrawals, icon: XOctagon, color: 'var(--danger-color)', section: 'withdrawals' },
    { label: 'Total Games', value: summary.totalGames, icon: Gamepad2, color: 'var(--text-secondary)', section: 'games' },
    { label: 'Total Promotions', value: summary.totalPromotions, icon: ImageIcon, color: 'var(--text-secondary)', section: 'promotions' },
    { label: 'Finished Tournaments', value: summary.finishedTournaments, icon: Flag, color: 'var(--text-secondary)', section: 'tournaments' },
    { label: 'Total Staff', value: summary.totalStaff, icon: UserCheck, color: 'var(--text-secondary)', section: 'staff' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight font-display">Dashboard Overview</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Project {data.backend.projectId} · {data.backend.firebaseConnected ? 'Firebase Connected' : 'Local Workspace Store'}
          </p>
        </div>
        {isEmptyDb && (
          <button
            type="button"
            onClick={handleSeedClick}
            disabled={seeding}
            className="nm-btn nm-btn-surface inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{seeding ? 'Populating...' : 'Populate Sample Data'}</span>
          </button>
        )}
      </div>

      <StatusBanner message={statusMsg} tone="info" onDismiss={() => setStatusMsg(null)} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.section)}
              className="nm-card text-left p-5 transition-transform hover:-translate-y-0.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium leading-snug" style={{ color: 'var(--text-secondary)' }}>
                  {item.label}
                </p>
                <p className="text-2xl font-bold mt-1.5 font-mono tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  {item.value}
                </p>
              </div>
              <span style={{ color: item.color }} className="shrink-0 opacity-80">
                <Icon className="w-7 h-7" />
              </span>
            </button>
          );
        })}
      </div>

      <div className="nm-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-semibold">New User Signups (Last 7 Days)</h3>
          <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            Total: {summary.signupSeries.reduce((acc, s) => acc + s.count, 0)}
          </span>
        </div>

        <div className="w-full pt-2">
          <div
            className="grid grid-cols-7 gap-3 items-end h-44 border-b pb-2"
            style={{ borderColor: 'var(--nm-dark)' }}
          >
            {summary.signupSeries.map((day) => {
              const heightPct = Math.max(8, Math.round((day.count / maxCount) * 100));
              return (
                <div key={day.dateIso} className="flex flex-col items-center justify-end h-full gap-1.5">
                  <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {day.count}
                  </span>
                  <div
                    className="w-full max-w-[44px] rounded-t-md transition-all"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: 'var(--accent-color)',
                      opacity: day.count === 0 ? 0.3 : 0.95,
                    }}
                    title={`${day.label}: ${day.count} signups`}
                  />
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-7 gap-3 pt-2 text-center">
            {summary.signupSeries.map((day) => (
              <span key={day.dateIso} className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                {day.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmSeedOpen}
        title="Populate Sample Data"
        message="Database already has records. Merge sample data anyway?"
        confirmLabel="Populate"
        tone="primary"
        busy={seeding}
        onCancel={() => setConfirmSeedOpen(false)}
        onConfirm={executeSeed}
      />
    </div>
  );
};
