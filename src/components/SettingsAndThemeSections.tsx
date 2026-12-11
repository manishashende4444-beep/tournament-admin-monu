import React, { useEffect, useState } from 'react';
import { Palette, RotateCcw, Save, Shield } from 'lucide-react';
import { api, type BootstrapPayload } from '../services/apiClient';
import type { AppSettings, ThemeVars } from '../types/arena';
import { DEFAULT_THEME, THEME_PRESETS } from '../utils/arenaLogic';
import { ConfirmDialog, FieldInput, ImageUploadField, StatusBanner, type BannerTone } from './ui';

interface CommonProps {
  data: BootstrapPayload;
  onRefresh: () => Promise<void>;
}

/* =========================== APP THEME =========================== */
export const ThemeSection: React.FC<
  CommonProps & { onApplyTheme: (theme: ThemeVars) => void }
> = ({ data, onRefresh, onApplyTheme }) => {
  const [theme, setTheme] = useState<ThemeVars>(data.settings.theme || DEFAULT_THEME);
  const [saving, setSaving] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  useEffect(() => {
    setTheme(data.settings.theme || DEFAULT_THEME);
  }, [data.settings.theme]);

  const handleColorChange = (key: keyof ThemeVars, value: string) => {
    const next = { ...theme, [key]: value };
    setTheme(next);
    onApplyTheme(next);
  };

  const handlePreset = (presetKey: string) => {
    const preset = THEME_PRESETS[presetKey]?.vars || DEFAULT_THEME;
    setTheme(preset);
    onApplyTheme(preset);
  };

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      await api.updateSettings({ theme });
      setStatus({ msg: 'Theme saved successfully for all users!', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    try {
      await api.updateSettings({ theme: null });
      setTheme(DEFAULT_THEME);
      onApplyTheme(DEFAULT_THEME);
      setConfirmResetOpen(false);
      setStatus({ msg: 'Theme has been reset to default.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  const groups: Array<{ title: string; items: Array<{ key: keyof ThemeVars; label: string }> }> = [
    {
      title: 'Backgrounds & Cards',
      items: [
        { key: 'primary-bg', label: 'Primary Background' },
        { key: 'secondary-bg', label: 'Secondary Background' },
        { key: 'card-bg', label: 'Card Background' },
        { key: 'border-color', label: 'Border Color' },
      ],
    },
    {
      title: 'Text',
      items: [
        { key: 'text-primary', label: 'Primary Text' },
        { key: 'text-secondary', label: 'Secondary Text' },
      ],
    },
    {
      title: 'Accents & Buttons',
      items: [
        { key: 'accent-color', label: 'Accent Color' },
        { key: 'primary-button-bg', label: 'Primary Button BG' },
      ],
    },
    {
      title: 'Status Colors',
      items: [
        { key: 'success-color', label: 'Success' },
        { key: 'danger-color', label: 'Danger' },
        { key: 'warning-color', label: 'Warning' },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-bold font-display">App Theme Customization</h2>
      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card p-6 space-y-5">
        <div className="space-y-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Palette className="w-4 h-4" style={{ color: 'var(--accent-color)' }} />
            <span>Preset Themes</span>
          </h3>
          <div className="flex flex-wrap gap-2.5">
            {Object.entries(THEME_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                onClick={() => handlePreset(key)}
                className="nm-btn nm-btn-surface inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium whitespace-nowrap"
              >
                <span
                  className="w-3 h-3 rounded-full border shrink-0"
                  style={{
                    backgroundColor: preset.vars['primary-bg'],
                    borderColor: preset.vars['accent-color'],
                  }}
                />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">Custom Theme Colors</h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Changes reflect live in Admin and become the Admin Default theme in the user app.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
            {groups.map((grp) => (
              <div key={grp.title} className="space-y-2.5">
                <h4 className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {grp.title}
                </h4>
                {grp.items.map((item) => (
                  <div
                    key={item.key}
                    className="nm-input flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <label htmlFor={`theme-${item.key}`} className="text-xs font-medium cursor-pointer">
                      {item.label}
                    </label>
                    <input
                      id={`theme-${item.key}`}
                      type="color"
                      value={theme[item.key] || '#000000'}
                      onChange={(e) => handleColorChange(item.key, e.target.value)}
                      className="h-8 w-8 rounded-full cursor-pointer border-0 bg-transparent shrink-0"
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-4 border-t" style={{ borderColor: 'var(--nm-dark)' }}>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="nm-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white"
            style={{ backgroundColor: 'var(--primary-button-bg)' }}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Theme for All Users'}</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            disabled={saving}
            className="nm-btn nm-btn-surface inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold"
            style={{ color: 'var(--danger-color)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Default</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Theme"
        message="Are you sure you want to reset the theme to FIRE X ARENA default for all users?"
        confirmLabel="Reset Theme"
        tone="danger"
        busy={saving}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={handleReset}
      />
    </div>
  );
};

/* =========================== AUTH SETTINGS =========================== */
export const AuthSettingsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [googleEnabled, setGoogleEnabled] = useState(data.settings.auth?.googleEnabled !== false);
  const [emailVerification, setEmailVerification] = useState(Boolean(data.settings.auth?.emailVerification));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  useEffect(() => {
    setGoogleEnabled(data.settings.auth?.googleEnabled !== false);
    setEmailVerification(Boolean(data.settings.auth?.emailVerification));
  }, [data.settings.auth]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.updateSettings({
        auth: { googleEnabled, emailVerification, updatedAt: Date.now() },
      });
      setStatus({ msg: 'Auth settings saved successfully!', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold font-display">Auth Settings</h2>
      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <div className="nm-card p-6 space-y-5 max-w-2xl">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Shield className="w-4 h-4" style={{ color: 'var(--primary-button-bg)' }} />
          <span>Login &amp; Verification Controls</span>
        </div>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={googleEnabled}
            onChange={(e) => setGoogleEnabled(e.target.checked)}
          />
          <div>
            <div className="text-sm font-medium">Enable Google Login</div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              When OFF, the &quot;Sign in with Google&quot; button is hidden from the user app.
            </p>
          </div>
        </label>

        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={emailVerification}
            onChange={(e) => setEmailVerification(e.target.checked)}
          />
          <div>
            <div className="text-sm font-medium">Enable Firebase Email Verification</div>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              When ON, new users must verify their email before they can access the app.
            </p>
          </div>
        </label>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="nm-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--primary-button-bg)' }}
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Auth Settings'}</span>
        </button>
      </div>
    </div>
  );
};

/* =========================== APP SETTINGS =========================== */
export const AppSettingsSection: React.FC<CommonProps> = ({ data, onRefresh }) => {
  const [form, setForm] = useState<AppSettings>(data.settings);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ msg: string; tone: BannerTone } | null>(null);

  useEffect(() => {
    setForm(data.settings);
  }, [data.settings]);

  const updateField = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.signupBonus < 0 || form.minWithdraw < 0 || form.referralBonus < 0) {
      setStatus({ msg: 'Bonus and minimum withdrawal values must be non-negative.', tone: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await api.updateSettings(form);
      setStatus({ msg: 'App settings saved.', tone: 'success' });
      await onRefresh();
    } catch (err) {
      setStatus({ msg: (err as Error).message, tone: 'danger' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold font-display">App Settings</h2>
      <StatusBanner message={status?.msg ?? null} tone={status?.tone} onDismiss={() => setStatus(null)} />

      <form onSubmit={handleSave} className="nm-card p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FieldInput id="set-appname" label="App Name" value={form.appName || ''} onChange={(v) => updateField('appName', v)} />
          <ImageUploadField id="set-logo" label="App Logo" value={form.logoUrl || ''} onChange={(v) => updateField('logoUrl', v)} />
          <FieldInput id="set-signup" label="Sign Up Bonus (₹)" type="number" step="any" min={0} value={form.signupBonus ?? 0} onChange={(v) => updateField('signupBonus', Number(v))} />
          <FieldInput id="set-refbonus" label="Referral Bonus (₹)" type="number" step="any" min={0} value={form.referralBonus ?? 0} onChange={(v) => updateField('referralBonus', Number(v))} />
          <FieldInput id="set-minwd" label="Min Withdraw (₹)" type="number" step="any" min={0} value={form.minWithdraw ?? 0} onChange={(v) => updateField('minWithdraw', Number(v))} />
          <FieldInput id="set-support" label="Contact Us Number (WhatsApp, without +)" value={form.supportContact || ''} onChange={(v) => updateField('supportContact', v)} />
          <FieldInput id="set-zap" label="ZapUPI Zap Key" type="password" value={form.zapKey || ''} onChange={(v) => updateField('zapKey', v)} />
          <FieldInput id="set-refurl" label="Referral Website URL" type="url" value={form.referralWebsiteUrl || ''} onChange={(v) => updateField('referralWebsiteUrl', v)} />
          <FieldInput id="set-vbadge" label="V Badge Monthly Price (₹)" type="number" min={0} value={form.vBadgeMonthlyPrice ?? 99} onChange={(v) => updateField('vBadgeMonthlyPrice', Number(v))} />
          <FieldInput id="set-meta" label="Meta Verify Monthly Price (₹)" type="number" min={0} value={form.metaVerifyMonthlyPrice ?? 199} onChange={(v) => updateField('metaVerifyMonthlyPrice', Number(v))} />
          <FieldInput id="set-slots" label="Default Tournament Slots" type="number" min={1} value={form.defaultTournamentSlots ?? 48} onChange={(v) => updateField('defaultTournamentSlots', Number(v))} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {([
            ['policyPrivacy', 'Privacy Policy'],
            ['policyTerms', 'Terms & Conditions'],
            ['policyRefund', 'Refund Policy'],
            ['policyFairPlay', 'Fair Play Policy'],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`set-${key}`} className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {label}
              </label>
              <textarea
                id={`set-${key}`}
                rows={4}
                value={String(form[key] || '')}
                onChange={(e) => updateField(key, e.target.value)}
                className="nm-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="nm-btn inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white"
          style={{ backgroundColor: 'var(--primary-button-bg)' }}
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? 'Saving...' : 'Save Settings'}</span>
        </button>
      </form>
    </div>
  );
};
