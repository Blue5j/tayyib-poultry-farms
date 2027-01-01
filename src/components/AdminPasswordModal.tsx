import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Lock, X } from 'lucide-react';
import { useFarmStore } from '../lib/store';

interface AdminPasswordModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AdminPasswordModal: React.FC<AdminPasswordModalProps> = ({
  open,
  onClose,
  onSuccess,
}) => {
  const { unlockAdminMode, t } = useFarmStore();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPassword('');
      setError('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = unlockAdminMode(password.trim());
    if (ok) {
      setPassword('');
      setError('');
      onClose();
      onSuccess?.();
    } else {
      setError(t('wrongPassword'));
    }
  };

  const modal = (
    <div className="modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="admin-pw-title">
      <div className="modal-box">
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, fontSize: 16 }} id="admin-pw-title">
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                backgroundColor: 'var(--brand-tonal)',
                color: 'var(--brand)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Lock size={15} />
            </span>
            <span>{t('enterAdminPassword')}</span>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label={t('cancel')}
          >
            <X size={18} />
          </button>
        </div>

        <form className="modal-body" onSubmit={handleSubmit}>
          <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--ink-secondary)' }}>
            {t('adminPasswordHint')}
          </p>

          <div className="field">
            <label className="field-label" htmlFor="admin-password-input">
              {t('passwordPlaceholder')}
            </label>
            <input
              ref={inputRef}
              id="admin-password-input"
              type="password"
              className="field-input mono"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="••••••••••••••••••••"
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <div className="notice-box notice-mort" style={{ marginTop: 14, marginBottom: 0 }}>
              <span>{error}</span>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-sm btn-pill" onClick={onClose}>
              {t('cancel')}
            </button>
            <button type="submit" className="btn btn-sm btn-primary btn-pill">
              {t('unlockAdmin')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modal;
  return createPortal(modal, document.body);
};
