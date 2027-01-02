import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Globe,
  Lock,
  LogOut,
  Pencil,
  Unlock,
  X,
} from 'lucide-react';
import { useFarmStore } from '../lib/store';
import type { TabId } from '../types';
import { BrandIcon } from './BrandIcon';
import {
  AdminLockIcon,
  CalendarIcon,
  ChartsBarIcon,
  ChatBubbleIcon,
  DailyLogIcon,
  RegisterBookIcon,
} from './NavTabIcons';

interface NavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}

export const AppNavigation: React.FC<NavProps> = ({ activeTab, onSelectTab }) => {
  const { t, unreadChatCount, isAdminMode } = useFarmStore();

  // Per-tab pulse counter so clicking any tab (even if already active!) re-triggers its quirky animation
  const [pulse, setPulse] = useState<Record<TabId, number>>({
    'daily-log': 0,
    calendar: 0,
    register: 0,
    charts: 0,
    chat: 0,
    admin: 0,
  });

  // Track false -> true transition of isAdminMode to fire elastic boing + sparks!
  const prevAdminRef = useRef<boolean>(isAdminMode);
  const [unlockBurstKey, setUnlockBurstKey] = useState<number>(0);

  useEffect(() => {
    if (!prevAdminRef.current && isAdminMode) {
      setUnlockBurstKey((k) => k + 1);
    }
    prevAdminRef.current = isAdminMode;
  }, [isAdminMode]);

  const handleTabClick = (tabId: TabId) => {
    setPulse((prev) => ({ ...prev, [tabId]: prev[tabId] + 1 }));
    onSelectTab(tabId);
  };

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: string | number }> = [
    {
      id: 'daily-log',
      label: t('tabDailyLog'),
      icon: <DailyLogIcon triggerKey={pulse['daily-log']} />,
    },
    {
      id: 'calendar',
      label: t('tabCalendar'),
      icon: <CalendarIcon triggerKey={pulse.calendar} />,
    },
    {
      id: 'register',
      label: t('tabRegister'),
      icon: <RegisterBookIcon isOpen={activeTab === 'register'} />,
    },
    {
      id: 'charts',
      label: t('tabCharts'),
      icon: <ChartsBarIcon triggerKey={pulse.charts} />,
    },
    {
      id: 'chat',
      label: t('tabChat'),
      icon: <ChatBubbleIcon triggerKey={pulse.chat} />,
      badge:
        unreadChatCount > 0
          ? unreadChatCount > 99
            ? '99+'
            : unreadChatCount
          : undefined,
    },
    {
      id: 'admin',
      label: t('tabAdmin'),
      icon: (
        <AdminLockIcon
          isUnlocked={isAdminMode}
          rattleKey={pulse.admin}
          unlockBurstKey={unlockBurstKey}
        />
      ),
    },
  ];

  const renderDestinations = () =>
    tabs.map((tab) => {
      const active = activeTab === tab.id;
      return (
        <button
          key={tab.id}
          type="button"
          className={`m3-nav-dest ${active ? 'm3-nav-dest-active' : ''}`}
          onClick={() => handleTabClick(tab.id)}
          aria-current={active ? 'page' : undefined}
        >
          <span className="m3-nav-indicator">
            {tab.icon}
            {tab.badge !== undefined && (
              <span className="m3-nav-badge" aria-label={`${tab.badge} pending`}>
                {tab.badge}
              </span>
            )}
          </span>
          <span className="m3-nav-label">{tab.label}</span>
        </button>
      );
    });

  return (
    <>
      {/* Desktop Material 3 Navigation Rail (>= 900px) */}
      <aside className="m3-nav-rail no-print" aria-label="Primary Navigation Rail">
        <div className="m3-rail-brand" title="Tayyib Poultry Farms">
          <BrandIcon size={48} />
        </div>
        <nav className="m3-rail-items">{renderDestinations()}</nav>
      </aside>

      {/* Mobile Material 3 Bottom Navigation Bar (< 900px) */}
      <nav className="m3-bottom-nav no-print" aria-label="Mobile Navigation Bar">
        {renderDestinations()}
      </nav>
    </>
  );
};

interface HeaderProps {
  onRequestAdminUnlock: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onRequestAdminUnlock }) => {
  const {
    currentUser,
    isAdminMode,
    lockAdminMode,
    isOnline,
    syncStatus,
    pendingSyncItems,
    language,
    toggleLanguage,
    t,
    signOut,
    settings,
    updateDisplayName,
  } = useFarmStore();

  const [showPendingPopover, setShowPendingPopover] = useState(false);

  const [showNameModal, setShowNameModal] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameSavedBanner, setNameSavedBanner] = useState('');
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (showNameModal) {
      setNameDraft(currentUser?.displayName ?? '');
      setTimeout(() => nameInputRef.current?.focus(), 30);
    }
  }, [showNameModal, currentUser?.displayName]);

  const syncLabel =
    syncStatus === 'synced'
      ? t('syncSynced')
      : syncStatus === 'pending'
      ? t('syncPending')
      : t('syncOffline');

  const farmTitle = language === 'ur' ? settings.farmNameUr : settings.farmName;
  const farmLoc = language === 'ur' ? settings.locationUr : settings.location;
  const userInitial = (currentUser?.displayName || 'U').trim().charAt(0).toUpperCase();

  const handleSaveDisplayName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    setSavingName(true);
    try {
      await updateDisplayName(trimmed);
      setShowNameModal(false);
      setNameSavedBanner(t('nameUpdatedSuccess'));
      setTimeout(() => setNameSavedBanner(''), 3500);
    } finally {
      setSavingName(false);
    }
  };

  return (
    <>
      <header className="m3-top-bar no-print">
        <div className="m3-top-bar-inner">
          <div className="brand-block">
            <div className="brand-stamp-mobile" aria-hidden="true">
              <BrandIcon size={38} />
            </div>
            <div>
              <h1 className="brand-title">
                {farmTitle} · {farmLoc}
              </h1>
              <div className="brand-sub">{t('appSubtitle')}</div>
            </div>
          </div>

          <div className="header-controls">
            {!isOnline ? (
              <span className="sync-pill sync-pill-no-internet" role="status">
                <span className="sync-dot sync-dot-no-internet" />
                <span>{t('noInternetConnection')}</span>
              </span>
            ) : syncStatus === 'pending' ? (
              <div
                className="sync-popover-wrap"
                onMouseEnter={() => setShowPendingPopover(true)}
                onMouseLeave={() => setShowPendingPopover(false)}
              >
                <button
                  type="button"
                  className="sync-pill sync-pill-pending"
                  style={{ border: 'none', cursor: 'pointer' }}
                  onClick={() => setShowPendingPopover((v) => !v)}
                  aria-expanded={showPendingPopover}
                >
                  <span className="sync-dot sync-dot-pending" />
                  <span>
                    {t('syncPending')}
                    {pendingSyncItems.length > 0 ? ` (${pendingSyncItems.length})` : ''}
                  </span>
                </button>
                {showPendingPopover && (
                  <div className="sync-popover" role="tooltip">
                    <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--amber-deep)' }}>
                      {t('pendingSyncItemsTitle')}
                    </div>
                    {pendingSyncItems.length === 0 ? (
                      <div style={{ color: 'var(--ink-secondary)' }}>{t('syncingToCloud')}</div>
                    ) : (
                      <ul style={{ margin: 0, paddingInlineStart: 16, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {pendingSyncItems.map((item, idx) => (
                          <li key={idx} style={{ color: 'var(--ink)' }}>
                            {item}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <span className={`sync-pill sync-pill-${syncStatus}`} title={syncLabel}>
                <span className={`sync-dot sync-dot-${syncStatus}`} />
                <span>{syncLabel}</span>
              </span>
            )}

            <button
              type="button"
              className="hdr-pill"
              onClick={toggleLanguage}
              aria-label="Toggle Language"
            >
              <Globe size={14} />
              <span>{t('languageToggle')}</span>
            </button>

            <button
              type="button"
              className={`hdr-pill ${isAdminMode ? 'hdr-pill-admin-on' : ''}`}
              onClick={() => {
                if (isAdminMode) {
                  lockAdminMode();
                } else {
                  onRequestAdminUnlock();
                }
              }}
            >
              {isAdminMode ? <Unlock size={14} /> : <Lock size={14} />}
              <span>{isAdminMode ? t('adminOn') : t('adminOff')}</span>
            </button>

            {currentUser && (
              <>
                <button
                  type="button"
                  className="user-profile-pill"
                  onClick={() => setShowNameModal(true)}
                  title={t('editDisplayName')}
                  aria-label={t('editDisplayName')}
                >
                  <span className="user-avatar" aria-hidden="true">
                    {userInitial}
                  </span>
                  <span>{currentUser.displayName}</span>
                  <Pencil size={12} style={{ opacity: 0.75 }} />
                </button>

                <button
                  type="button"
                  className="hdr-pill"
                  onClick={() => void signOut()}
                  title={t('signOut')}
                  aria-label={t('signOut')}
                >
                  <LogOut size={14} />
                  <span>{t('signOut')}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {nameSavedBanner && (
          <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0 24px 8px' }}>
            <div className="notice-box notice-feed" role="status" style={{ marginBottom: 0, padding: '8px 14px' }}>
              <CheckCircle2 size={15} />
              <span>{nameSavedBanner}</span>
            </div>
          </div>
        )}
      </header>

      {/* Edit Display Name M3 Expressive Dialog (portaled to document.body for 100% fullscreen backdrop) */}
      {showNameModal &&
        (typeof document !== 'undefined'
          ? createPortal(
              <div
                className="modal-backdrop no-print"
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-display-name-title"
              >
                <div className="modal-box">
                  <div className="modal-head">
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 17 }}
                      id="edit-display-name-title"
                    >
                      <span className="user-avatar" style={{ width: 34, height: 34, fontSize: 14 }}>
                        {userInitial}
                      </span>
                      <span>{t('editDisplayName')}</span>
                    </div>
                    <button
                      type="button"
                      className="modal-close-btn"
                      onClick={() => setShowNameModal(false)}
                      aria-label={t('cancel')}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <form className="modal-body" onSubmit={handleSaveDisplayName}>
                    <div className="field">
                      <label className="field-label" htmlFor="edit-display-name-input">
                        {t('displayNameLabel')}
                      </label>
                      <input
                        ref={nameInputRef}
                        id="edit-display-name-input"
                        type="text"
                        className="field-input"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        placeholder={t('displayNamePlaceholder')}
                        maxLength={60}
                        required
                      />
                    </div>

                    <div className="modal-actions">
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setShowNameModal(false)}
                        disabled={savingName}
                      >
                        {t('cancel')}
                      </button>
                      <button
                        type="submit"
                        className="btn btn-sm btn-primary"
                        disabled={savingName || !nameDraft.trim()}
                      >
                        {t('saveNameBtn')}
                      </button>
                    </div>
                  </form>
                </div>
              </div>,
              document.body
            )
          : null)}
    </>
  );
};
