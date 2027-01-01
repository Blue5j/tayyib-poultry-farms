import React, { useState } from 'react';
import { AlertTriangle, Globe, Settings, UserCheck, UserPlus } from 'lucide-react';
import { useFarmStore } from '../lib/store';
import type { FirebaseWebConfig } from '../types';

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.39 14.33a7.21 7.21 0 0 1 0-4.66V6.58H1.4a12 12 0 0 0 0 10.84l3.99-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.58l3.99 3.09A7.16 7.16 0 0 1 12 4.75z"
    />
  </svg>
);

export const AuthGate: React.FC = () => {
  const {
    isFirebaseLive,
    language,
    toggleLanguage,
    t,
    signInWithGoogle,
    signInDemoUser,
    updateDisplayName,
    updateFirebaseConfig,
  } = useFarmStore();

  const [preferredName, setPreferredName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showConfigForm, setShowConfigForm] = useState(false);
  const [cfg, setCfg] = useState<FirebaseWebConfig>({
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
  });

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
      if (preferredName.trim()) {
        await updateDisplayName(preferredName.trim());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg.apiKey.trim() || !cfg.projectId.trim()) {
      setError('API Key and Project ID are required.');
      return;
    }
    updateFirebaseConfig({
      apiKey: cfg.apiKey.trim(),
      authDomain: cfg.authDomain.trim() || `${cfg.projectId.trim()}.firebaseapp.com`,
      projectId: cfg.projectId.trim(),
      storageBucket: cfg.storageBucket.trim() || `${cfg.projectId.trim()}.appspot.com`,
      messagingSenderId: cfg.messagingSenderId.trim(),
      appId: cfg.appId.trim(),
    });
    setShowConfigForm(false);
    setError('');
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card-inner">
          <div className="auth-card-head">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div className="m3-rail-brand" style={{ marginBottom: 0 }} aria-hidden="true">
                TPF
              </div>
              <button type="button" className="hdr-pill" onClick={toggleLanguage}>
                <Globe size={14} />
                <span>{t('languageToggle')}</span>
              </button>
            </div>
            <h1 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 700, color: 'var(--md-sys-color-on-surface)' }}>
              {t('farmTitle')}
            </h1>
            <div style={{ fontSize: 13, color: 'var(--md-sys-color-on-surface-variant)' }}>
              {t('farmFullLocation')} · {t('appSubtitle')}
            </div>
          </div>

          <div className="auth-card-body">
            <p style={{ margin: 0, fontSize: 13, color: 'var(--md-sys-color-on-surface-variant)' }}>
              {t('signInSubtitle')}
            </p>

            {/* Optional preferred display name on sign-up / sign-in */}
            <div className="field">
              <label className="field-label" htmlFor="auth-preferred-name">
                {t('optionalNameOnSignUp')}
              </label>
              <input
                id="auth-preferred-name"
                type="text"
                className="field-input"
                value={preferredName}
                onChange={(e) => setPreferredName(e.target.value)}
                placeholder={t('displayNamePlaceholder')}
                maxLength={60}
              />
              <span style={{ fontSize: 11, color: 'var(--md-sys-color-on-surface-variant)' }}>
                {language === 'ur'
                  ? 'گوگل سے سائن ان کرنے پر آپ کا نام خودکار محفوظ ہو جاتا ہے، جسے آپ کسی بھی وقت تبدیل کر سکتے ہیں۔'
                  : 'Google Sign-In auto-fills your Google name; you can edit it anytime from the top bar.'}
              </span>
            </div>

            {error && (
              <div className="notice-box notice-mort" style={{ marginBottom: 0 }}>
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              className="google-signin-btn"
              onClick={handleGoogleSignIn}
              disabled={loading || !isFirebaseLive}
            >
              <GoogleMark />
              <span>{loading ? '...' : t('signInWithGoogle')}</span>
            </button>

            {!isFirebaseLive && (
              <>
                <div className="auth-divider">
                  <span>{language === 'ur' ? 'لوکل موڈ' : 'Local ledger mode'}</span>
                </div>

                <div className="notice-box notice-warn" style={{ marginBottom: 0 }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <div style={{ fontWeight: 700 }}>{t('demoModeNotice')}</div>
                    <div style={{ fontSize: 12, marginTop: 2 }}>
                      {language === 'ur'
                        ? 'آپ فوری طور پر لوکل رجسٹر موڈ میں کام کر سکتے ہیں یا نیچے فائر بیس ویب کنفیگ درج کر سکتے ہیں۔'
                        : 'Sign in with a local profile below, or configure Firebase Web App settings to enable cloud sync.'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => signInDemoUser('supervisor', preferredName.trim() || undefined)}
                  style={{ width: '100%' }}
                >
                  <UserCheck size={17} />
                  <span>{t('continueDemoSupervisor')}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-tonal"
                  onClick={() => signInDemoUser('new-employee', preferredName.trim() || undefined)}
                  style={{ width: '100%' }}
                >
                  <UserPlus size={17} />
                  <span>{t('continueDemoNewUser')}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setShowConfigForm((v) => !v)}
                  style={{ width: '100%' }}
                >
                  <Settings size={14} />
                  <span>{t('configureFirebase')}</span>
                </button>
              </>
            )}

            {showConfigForm && (
              <form
                onSubmit={handleSaveConfig}
                style={{
                  borderRadius: 'var(--md-shape-lg)',
                  padding: 16,
                  backgroundColor: 'var(--md-sys-color-surface-container)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div className="field">
                  <label className="field-label">apiKey *</label>
                  <input
                    className="field-input mono"
                    value={cfg.apiKey}
                    onChange={(e) => setCfg({ ...cfg, apiKey: e.target.value })}
                    placeholder="AIzaSy..."
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">projectId *</label>
                  <input
                    className="field-input mono"
                    value={cfg.projectId}
                    onChange={(e) => setCfg({ ...cfg, projectId: e.target.value })}
                    placeholder="tayyib-poultry-farms"
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label">authDomain</label>
                  <input
                    className="field-input mono"
                    value={cfg.authDomain}
                    onChange={(e) => setCfg({ ...cfg, authDomain: e.target.value })}
                    placeholder="project.firebaseapp.com"
                  />
                </div>
                <div className="field">
                  <label className="field-label">appId</label>
                  <input
                    className="field-input mono"
                    value={cfg.appId}
                    onChange={(e) => setCfg({ ...cfg, appId: e.target.value })}
                    placeholder="1:...:web:..."
                  />
                </div>
                <button type="submit" className="btn btn-sm btn-primary">
                  {t('saveFirebaseConfig')}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
