import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { api, setAuthToken } from '../services/apiClient';
import { BrandLogo } from './BrandLogo';
import { StatusBanner } from './ui';

interface AuthGateProps {
  setupComplete: boolean;
  existingProjectData?: boolean;
  appName: string;
  logoUrl: string;
  backendInfo: {
    mode: string;
    projectId: string;
    firebaseConnected: boolean;
  };
  onSetupSuccess: () => void;
  onLoginSuccess: (admin: { uid: string; email: string }) => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  setupComplete,
  existingProjectData = false,
  appName,
  logoUrl,
  backendInfo,
  onSetupSuccess,
  onLoginSuccess,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);

    try {
      if (!setupComplete) {
        await api.setupAdmin(email, password);
        setNotice('Primary admin account created. Sign in below to enter the console.');
        setPassword('');
        onSetupSuccess();
      } else {
        const res = await api.loginAdmin(email, password);
        setAuthToken(res.token);
        onLoginSuccess(res.admin);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-5"
      style={{ backgroundColor: 'var(--nm-bg)', color: 'var(--text-primary)' }}
    >
      <div className="nm-card w-full max-w-md p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <BrandLogo src={logoUrl} alt={`${appName} Logo`} size={72} className="rounded-full" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight font-display">{appName || 'FIRE X ARENA'}</h1>
            <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
              {setupComplete ? 'Admin Login' : 'Admin Account Setup'}
              {' · '}
              <span className="font-mono">{backendInfo.projectId}</span>
            </p>
          </div>
        </div>

        <StatusBanner message={error} tone="danger" onDismiss={() => setError(null)} />
        <StatusBanner message={notice} tone="success" onDismiss={() => setNotice(null)} />
        {!setupComplete && existingProjectData && !notice && (
          <StatusBanner
            tone="info"
            message={`Existing Firebase data found on ${backendInfo.projectId}. Create your admin login below without overwriting your data.`}
          />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {setupComplete ? 'Email' : 'Admin Email'}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@gmail.com"
              className="nm-input w-full px-4 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {setupComplete ? 'Password' : 'Admin Password (min 6 chars)'}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="nm-input w-full px-4 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="nm-btn w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap"
            style={{
              backgroundColor: setupComplete ? 'var(--primary-button-bg)' : 'var(--success-color)',
            }}
          >
            {setupComplete ? <Lock className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            <span>
              {loading
                ? 'Please wait...'
                : setupComplete
                  ? 'Login'
                  : 'Create Admin Account'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
