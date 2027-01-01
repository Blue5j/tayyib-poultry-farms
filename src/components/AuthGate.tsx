import React, { useState } from 'react';
import { AlertTriangle, Globe, LogIn, Settings, UserCheck, UserPlus } from 'lucide-react';
import { useFarmStore } from '../lib/store';
import type { FirebaseWebConfig } from '../types';

export const AuthGate: React.FC = () => {
  const {
    isFirebaseLive,
    language,
    toggleLanguage,
    t,
    signInWithGoogle,
    signInDemoUser,
    updateFirebaseConfig,
  } = useFarmStore();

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
        <div className="auth-card-head">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <div className="mono" style={{ fontSize: 11, color: '#d97706', fontWeight: 700, letterSpacing: '0.08em' }}>
                TPF · VEHARI LEDGER
              </div>
              <h1 style={{ margin: '4px 0 2px', fontSize: 20, fontWeight: 700 }}>
                {t('farmTitle')}
              </h1>
              <div style={{ fontSize: 12, color: '#d6d1c4' }}>{t('appSubtitle')}</div>
            </div>
            <button type="button" className="hdr-btn" onClick={toggleLanguage}>
              <Globe size={14} />
              <span>{t('languageToggle')}</span>
            </button>
          </div>
        </div>

        <div className="auth-card-body">
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
            {t('signInSubtitle')}
          </p>

          {error && (
            <div className="notice-box notice-mort" style={{ marginBottom: 0 }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleGoogleSignIn}
            disabled={loading || !isFirebaseLive}
            style={{ width: '100%' }}
          >
            <LogIn size={18} />
            <span>{loading ? '...' : t('signInWithGoogle')}</span>
          </button>

          {!isFirebaseLive && (
            <>
              <div className="notice-box notice-warn" style={{ marginBottom: 0 }}>
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontWeight: 700 }}>{t('demoModeNotice')}</div>
                  <div style={{ fontSize: 12, marginTop: 2 }}>
                    {language === 'ur'
                      ? 'آپ فوری طور پر لوکل رجسٹر موڈ میں کام کر سکتے ہیں یا نیچے فائر بیس ویب کنفیگ درج کر سکتے ہیں۔'
                      : 'Sign in with a local ledger profile below, or enter your Firebase Web App config to enable live Google Sign-In & cloud sync.'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-feed"
                onClick={() => signInDemoUser('supervisor')}
                style={{ width: '100%' }}
              >
                <UserCheck size={18} />
                <span>{t('continueDemoSupervisor')}</span>
              </button>

              <button
                type="button"
                className="btn"
                onClick={() => signInDemoUser('new-employee')}
                style={{ width: '100%' }}
              >
                <UserPlus size={18} />
                <span>{t('continueDemoNewUser')}</span>
              </button>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setShowConfigForm((v) => !v)}
                style={{ width: '100%', borderStyle: 'dashed' }}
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
                border: '1.5px solid var(--border-strong)',
                padding: 12,
                backgroundColor: 'var(--bg-paper)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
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
  );
};
