import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  Coins,
  Gamepad2,
  Image as ImageIcon,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  PieChart,
  Receipt,
  RefreshCw,
  Settings,
  Share2,
  ShieldCheck,
  ShieldEllipsis,
  Ticket,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { BrandLogo, DEFAULT_LOGO_SRC } from './components/BrandLogo';
import {
  GamesSection,
  LeaderboardManagementSection,
  PromotionsSection,
  TournamentManagementSection,
  TournamentsSection,
} from './components/CatalogSections';
import { DashboardSection } from './components/DashboardSection';
import {
  NotificationsSection,
  PromoCodesSection,
  ReferralsSection,
  SocialLinksSection,
  TransactionsSection,
  UserBanksSection,
  WithdrawalsSection,
} from './components/FinanceAndMarketingSections';
import {
  AppSettingsSection,
  AuthSettingsSection,
  ThemeSection,
} from './components/SettingsAndThemeSections';
import { StatusBanner } from './components/ui';
import {
  StaffSection,
  UserAnalyticsSection,
  UsersSection,
  VerificationsSection,
} from './components/UsersAndModerationSections';
import { api, setAuthToken, type BootstrapPayload } from './services/apiClient';
import type { ThemeVars } from './types/arena';
import { adjustThemeHex, DEFAULT_THEME } from './utils/arenaLogic';

interface NavItem {
  id: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  badgeCount?: number;
  badgeTone?: 'danger' | 'info';
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [setupComplete, setSetupComplete] = useState(false);
  const [existingProjectData, setExistingProjectData] = useState(false);
  const [appName, setAppName] = useState('FIRE X ARENA');
  const [logoUrl, setLogoUrl] = useState(DEFAULT_LOGO_SRC);
  const [backendInfo, setBackendInfo] = useState({
    mode: 'firebase-rtdb',
    projectId: 'fire-x-arena-3ca32',
    firebaseConnected: false,
  });

  const [adminUser, setAdminUser] = useState<{ uid: string; email: string } | null>(null);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [activeSection, setActiveSection] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const handleToggleMenu = () => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      setDesktopSidebarOpen((v) => !v);
    } else {
      setSidebarOpen((v) => !v);
    }
  };
  const [refreshing, setRefreshing] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [inspectUserUid, setInspectUserUid] = useState<string | null>(null);

  const applyTheme = useCallback((theme: ThemeVars | null | undefined) => {
    const vars = theme || DEFAULT_THEME;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(vars)) {
      if (v) root.style.setProperty(`--${k}`, v);
    }
    const bg = vars['primary-bg'] || DEFAULT_THEME['primary-bg'];
    root.style.setProperty('--nm-bg', bg);
    root.style.setProperty('--sidebar-bg', bg);
    root.style.setProperty('--nm-dark', adjustThemeHex(bg, -32));
    root.style.setProperty('--nm-light', adjustThemeHex(bg, 32));
    root.style.setProperty(
      '--accent-gradient',
      `linear-gradient(145deg, ${vars['accent-color'] || '#f8c015'}, ${vars['primary-button-bg'] || '#3b82f6'})`
    );
  }, []);

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setSetupComplete(status.setupComplete);
      setExistingProjectData(Boolean(status.existingProjectData));
      setAppName('FIRE X ARENA');
      setLogoUrl(DEFAULT_LOGO_SRC);
      setBackendInfo(status.backend);
    } catch (err) {
      setGlobalError((err as Error).message);
    } finally {
      setBooting(false);
    }
  }, []);

  const loadBootstrap = useCallback(async () => {
    setRefreshing(true);
    setGlobalError(null);
    try {
      const payload = await api.getBootstrap();
      setData(payload);
      setAppName('FIRE X ARENA');
      setLogoUrl(DEFAULT_LOGO_SRC);
      setBackendInfo(payload.backend);
      applyTheme(payload.settings.theme);
      document.title = 'FIRE X ARENA - Admin Panel';
    } catch (err) {
      setGlobalError((err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }, [applyTheme]);

  useEffect(() => {
    applyTheme(DEFAULT_THEME);
    loadAuthStatus();
  }, [applyTheme, loadAuthStatus]);

  useEffect(() => {
    if (adminUser) {
      loadBootstrap();
    }
  }, [adminUser, loadBootstrap]);

  const handleLogout = () => {
    setAuthToken(null);
    setAdminUser(null);
    setData(null);
    setActiveSection('dashboard');
    setSidebarOpen(false);
    applyTheme(DEFAULT_THEME);
  };

  const handleInspectUser = (uid: string) => {
    setInspectUserUid(uid);
    setActiveSection('users');
    setSidebarOpen(false);
  };

  const pendingWithdrawalsCount = useMemo(
    () => (data?.withdrawals || []).filter((w) => w.status === 'pending').length,
    [data]
  );

  const pendingReferralsCount = useMemo(
    () => (data?.pendingReferrals || []).filter((r) => r.status === 'pending').length,
    [data]
  );

  const navItems: NavItem[] = useMemo(
    () => [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'theme', label: 'App Theme', icon: Palette },
      { id: 'auth-settings', label: 'Auth Settings', icon: ShieldEllipsis },
      { id: 'games', label: 'Games', icon: Gamepad2 },
      { id: 'promotions', label: 'Promotions', icon: ImageIcon },
      { id: 'tournaments', label: 'Tournaments', icon: Trophy },
      { id: 'tournament-management', label: 'Tournament Mgt', icon: Award },
      { id: 'leaderboard-mgt', label: 'Leaderboard Mgt', icon: BarChart3 },
      { id: 'users', label: 'Users', icon: Users },
      { id: 'verification-requests', label: 'Verifications', icon: ShieldCheck },
      { id: 'staff', label: 'Staff', icon: UserCheck },
      { id: 'user-analytics', label: 'User Analytics', icon: PieChart },
      { id: 'notifications', label: 'Notifications', icon: Bell },
      { id: 'telegram', label: 'Social Links', icon: Share2 },
      { id: 'transactions', label: 'Transactions', icon: Receipt },
      { id: 'withdrawals', label: 'Withdrawals', icon: Coins, badgeCount: pendingWithdrawalsCount, badgeTone: 'danger' },
      { id: 'user-banks', label: 'User Bank', icon: Landmark },
      { id: 'referrals', label: 'Referrals', icon: UserPlus, badgeCount: pendingReferralsCount, badgeTone: 'info' },
      { id: 'promo-codes', label: 'Create Code', icon: Ticket },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
    [pendingWithdrawalsCount, pendingReferralsCount]
  );

  const activeNav = navItems.find((n) => n.id === activeSection) || navItems[0];

  if (booting) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: 'var(--nm-bg)', color: 'var(--text-primary)' }}
      >
        <div className="nm-card px-8 py-6 text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
          Initializing {appName}...
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <AuthGate
        setupComplete={setupComplete}
        existingProjectData={existingProjectData}
        appName={appName}
        logoUrl={logoUrl}
        backendInfo={backendInfo}
        onSetupSuccess={() => setSetupComplete(true)}
        onLoginSuccess={(admin) => setAdminUser(admin)}
      />
    );
  }

  const renderNavLinks = (closeOnSelect: boolean) => (
    <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5" aria-label="Admin menu">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = item.id === activeSection;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setActiveSection(item.id);
              if (closeOnSelect) setSidebarOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap nm-nav-item ${
              isActive ? 'nm-nav-item-active' : ''
            }`}
            style={
              isActive
                ? { color: 'var(--primary-button-bg)' }
                : { color: 'var(--text-secondary)' }
            }
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badgeCount != null && item.badgeCount > 0 && (
              <span
                className="font-mono text-xs font-bold tabular-nums shrink-0"
                style={{
                  color: item.badgeTone === 'danger' ? 'var(--danger-color)' : 'var(--info-color)',
                }}
              >
                {item.badgeCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ backgroundColor: 'var(--nm-bg)', color: 'var(--text-primary)' }}
    >
      {/* Fixed 60px Top Header matching admin_1__5c412a03.html */}
      <header className="nm-header h-[60px] px-4 flex items-center justify-between gap-4 sticky top-0 z-40">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleToggleMenu}
            aria-label="Toggle Admin Menu"
            aria-expanded={desktopSidebarOpen || sidebarOpen}
            className="nm-btn nm-btn-surface p-2 shrink-0"
            style={{ color: 'var(--text-primary)' }}
          >
            <Menu className="w-5 h-5" />
          </button>
          <BrandLogo src={logoUrl} alt={`${appName} Logo`} size={36} className="rounded-full" />
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-display font-bold text-base tracking-tight whitespace-nowrap shrink-0">
              {appName}
            </span>
            <span className="hidden sm:inline text-xs" style={{ color: 'var(--text-secondary)' }}>
              / {activeNav.label}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <span className="hidden md:inline text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>
            {adminUser.email}
          </span>
          <button
            type="button"
            onClick={loadBootstrap}
            disabled={refreshing}
            aria-label="Refresh console data"
            className="nm-btn nm-btn-surface inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="nm-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0"
            style={{ backgroundColor: 'var(--danger-color)' }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      {/* Mobile Slide-out Admin Menu Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="nm-sidebar relative w-[260px] max-w-[82vw] h-full flex flex-col z-10">
            <div
              className="h-[60px] px-4 flex items-center justify-between border-b shrink-0"
              style={{ borderColor: 'var(--nm-dark)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo src={logoUrl} alt={`${appName} Logo`} size={32} className="rounded-full" />
                <span className="font-semibold text-sm truncate">Admin Menu</span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close Admin Menu"
                className="nm-btn nm-btn-surface p-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderNavLinks(true)}
          </aside>
        </div>
      )}

      {/* Workspace Body: Pinned collapsible desktop rail + Main Content */}
      <div className="flex-1 flex min-w-0">
        {desktopSidebarOpen && (
          <aside
            className="hidden lg:flex w-[250px] flex-col shrink-0 sticky top-[60px] h-[calc(100vh-60px)] border-r"
            style={{ backgroundColor: 'var(--nm-bg)', borderColor: 'var(--nm-dark)' }}
          >
            {renderNavLinks(false)}
          </aside>
        )}

        <main className="flex-1 min-w-0 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          <StatusBanner message={globalError} tone="danger" onDismiss={() => setGlobalError(null)} />

          {!data ? (
            <div className="py-12 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              Loading console data...
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardSection data={data} onRefresh={loadBootstrap} onNavigate={setActiveSection} />
              )}
              {activeSection === 'theme' && (
                <ThemeSection data={data} onRefresh={loadBootstrap} onApplyTheme={applyTheme} />
              )}
              {activeSection === 'auth-settings' && (
                <AuthSettingsSection data={data} onRefresh={loadBootstrap} />
              )}
              {activeSection === 'games' && <GamesSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'promotions' && <PromotionsSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'tournaments' && <TournamentsSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'tournament-management' && (
                <TournamentManagementSection data={data} onRefresh={loadBootstrap} />
              )}
              {activeSection === 'leaderboard-mgt' && (
                <LeaderboardManagementSection data={data} onRefresh={loadBootstrap} />
              )}
              {activeSection === 'users' && (
                <UsersSection
                  data={data}
                  onRefresh={loadBootstrap}
                  inspectUid={inspectUserUid}
                  onClearInspect={() => setInspectUserUid(null)}
                />
              )}
              {activeSection === 'verification-requests' && (
                <VerificationsSection data={data} onRefresh={loadBootstrap} />
              )}
              {activeSection === 'staff' && <StaffSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'user-analytics' && (
                <UserAnalyticsSection data={data} onInspectUser={handleInspectUser} />
              )}
              {activeSection === 'notifications' && (
                <NotificationsSection data={data} onRefresh={loadBootstrap} />
              )}
              {activeSection === 'telegram' && <SocialLinksSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'transactions' && (
                <TransactionsSection data={data} onRefresh={loadBootstrap} />
              )}
              {activeSection === 'withdrawals' && <WithdrawalsSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'user-banks' && <UserBanksSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'referrals' && <ReferralsSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'promo-codes' && <PromoCodesSection data={data} onRefresh={loadBootstrap} />}
              {activeSection === 'settings' && <AppSettingsSection data={data} onRefresh={loadBootstrap} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
