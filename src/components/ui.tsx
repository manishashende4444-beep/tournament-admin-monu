import React, { useEffect, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Copy, Info, Upload, X } from 'lucide-react';
import { api } from '../services/apiClient';

export type BannerTone = 'success' | 'danger' | 'warning' | 'info';

export const StatusBanner: React.FC<{
  message: string | null;
  tone?: BannerTone;
  onDismiss?: () => void;
}> = ({ message, tone = 'info', onDismiss }) => {
  if (!message) return null;

  const toneMap: Record<BannerTone, { accentVar: string; label: string; Icon: React.FC<{ className?: string }> }> = {
    success: {
      accentVar: 'var(--success-color)',
      label: 'Success',
      Icon: CheckCircle2,
    },
    danger: {
      accentVar: 'var(--danger-color)',
      label: 'Error',
      Icon: AlertCircle,
    },
    warning: {
      accentVar: 'var(--warning-color)',
      label: 'Notice',
      Icon: AlertCircle,
    },
    info: {
      accentVar: 'var(--info-color)',
      label: 'Info',
      Icon: Info,
    },
  };

  const { accentVar, label, Icon } = toneMap[tone];

  return (
    <div
      role="status"
      className="nm-card flex items-start justify-between gap-3 px-4 py-3 text-sm"
      style={{
        borderRadius: '14px',
        boxShadow: 'var(--nm-out-sm)',
        color: 'var(--text-primary)',
        border: `1px solid color-mix(in srgb, ${accentVar} 45%, transparent)`,
      }}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <span style={{ color: accentVar }} className="mt-0.5 shrink-0">
          <Icon className="w-4 h-4" />
        </span>
        <div className="min-w-0 break-words">
          <span className="font-semibold mr-1.5" style={{ color: accentVar }}>
            {label}:
          </span>
          <span>{message}</span>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss status message"
          className="p-1 rounded-lg hover:opacity-75 transition-opacity shrink-0"
          style={{ color: 'var(--text-secondary)' }}
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export const ModalDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, onClose, title, maxWidthClass = 'max-w-lg', children, footer }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`nm-modal w-full ${maxWidthClass} max-h-[90vh] flex flex-col overflow-hidden`}>
        <div
          className="flex items-center justify-between px-5 py-4 border-b shrink-0"
          style={{ borderColor: 'var(--nm-dark)' }}
        >
          <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="nm-btn nm-btn-surface p-1.5"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1 space-y-4">{children}</div>
        {footer && (
          <div
            className="flex items-center justify-end gap-2.5 px-5 py-3.5 border-t shrink-0"
            style={{ borderColor: 'var(--nm-dark)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary' | 'success';
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  onCancel,
  onConfirm,
}) => {
  const btnBg =
    tone === 'danger'
      ? 'var(--danger-color)'
      : tone === 'success'
        ? 'var(--success-color)'
        : 'var(--primary-button-bg)';

  return (
    <ModalDialog
      open={open}
      onClose={busy ? () => undefined : onCancel}
      title={title}
      maxWidthClass="max-w-md"
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="nm-btn nm-btn-surface px-4 py-2 text-xs font-medium"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="nm-btn px-4 py-2 text-xs font-semibold text-white"
            style={{ backgroundColor: btnBg }}
          >
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm whitespace-pre-line leading-relaxed" style={{ color: 'var(--text-primary)' }}>
        {message}
      </p>
    </ModalDialog>
  );
};

export const CopyButton: React.FC<{ value: string; label?: string }> = ({ value, label = 'Copy' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`${label} ${value}`}
      className="nm-btn nm-btn-surface inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0"
      style={{ color: copied ? 'var(--success-color)' : 'var(--text-secondary)' }}
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
};

export const ImageUploadField: React.FC<{
  label: string;
  value: string;
  onChange: (url: string) => void;
  id: string;
  required?: boolean;
}> = ({ label, value, onChange, id, required }) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setUploadSuccess(false);
    try {
      const url = await api.uploadImage(file);
      onChange(url);
      setUploadSuccess(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
        {label} {required && <span style={{ color: 'var(--danger-color)' }}>*</span>}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Paste image URL or upload image..."
          className="nm-input flex-1 min-w-[200px] px-3.5 py-2 text-sm"
        />
        <label
          className="nm-btn nm-btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'Uploading...' : 'Upload'}</span>
          <input type="file" accept="image/*" onChange={handleFile} className="hidden" disabled={uploading} />
        </label>
      </div>
      {uploadSuccess && (
        <p className="text-xs font-medium" style={{ color: 'var(--success-color)' }}>
          Upload complete!
        </p>
      )}
      {error && (
        <p className="text-xs font-medium" style={{ color: 'var(--danger-color)' }}>
          {error}
        </p>
      )}
      {value && (
        <div className="flex items-center gap-3 pt-1">
          <img
            src={value}
            alt={label}
            referrerPolicy="no-referrer"
            onError={(e) => {
              e.currentTarget.src = '/src/assets/images/fire_x_arena_logo_1796990476503.jpg';
            }}
            className="h-12 w-20 rounded-lg object-cover border"
            style={{ borderColor: 'var(--nm-dark)' }}
          />
          <span className="text-xs truncate max-w-xs" style={{ color: 'var(--text-secondary)' }}>
            {value}
          </span>
        </div>
      )}
    </div>
  );
};

export const FieldInput: React.FC<{
  id: string;
  label: string;
  type?: string;
  value: string | number;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  min?: number;
  max?: number;
  step?: string;
}> = ({ id, label, type = 'text', value, onChange, placeholder, required, min, max, step }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
      {label} {required && <span style={{ color: 'var(--danger-color)' }}>*</span>}
    </label>
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      min={min}
      max={max}
      step={step}
      className="nm-input w-full px-3.5 py-2 text-sm"
    />
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="py-10 px-4 text-center space-y-2">
    <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
      {title}
    </p>
    <p className="text-xs max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
      {description}
    </p>
    {action && <div className="pt-2">{action}</div>}
  </div>
);
