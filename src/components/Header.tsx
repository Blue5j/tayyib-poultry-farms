import React from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardEdit,
  GitCompare,
  Globe,
  Lock,
  LogOut,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import { useFarmStore } from '../lib/store';
import type { TabId } from '../types';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onRequestAdminUnlock: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  onRequestAdminUnlock,
}) => {
  const {
    currentUser,
    isAdminMode,
    lockAdminMode,
    syncStatus,
    language,
    toggleLanguage,
    t,
    signOut,
    pendingQueueCount,
    settings,
  } = useFarmStore();

  const syncLabel =
    syncStatus === 'synced'
      ? t('syncSynced')
      : syncStatus === 'pending'
      ? t('syncPending')
      : t('syncOffline');

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'daily-log', label: t('tabDailyLog'), icon: <ClipboardEdit size={16} /> },
    { id: 'register', label: t('tabRegister'), icon: <BookOpen size={16} /> },
    { id: 'dashboard', label: t('tabDashboard'), icon: <BarChart3 size={16} /> },
    { id: 'compare', label: t('tabCompare'), icon: <GitCompare size={16} /> },
    {
      id: 'admin',
      label: t('tabAdmin'),
      icon: <ShieldCheck size={16} />,
      badge: pendingQueueCount > 0 ? pendingQueueCount : undefined,
    },
  ];

  const farmTitle = language === 'ur' ? settings.farmNameUr : settings.farmName;
  const farmLoc = language === 'ur' ? settings.locationUr : settings.location;
  const userInitial = (currentUser?.displayName || 'U').trim().charAt(0).toUpperCase();

  return (
    <header className="app-header no-print">
      <div className="top-header-inner">
        <div className="brand-block">
          <div className="brand-stamp" aria-hidden="true">
            TPF
          </div>
          <div>
            <h1 className="brand-title">
              {farmTitle} · {farmLoc}
            </h1>
            <div className="brand-sub">{t('appSubtitle')}</div>
          </div>
        </div>

        <div className="header-controls">
          <span className={`sync-pill sync-pill-${syncStatus}`} title={`Sync: ${syncLabel}`}>
            <span className={`sync-dot sync-dot-${syncStatus}`} />
            <span>{syncLabel}</span>
          </span>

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
            <div className="user-chip">
              <span className="user-avatar" aria-hidden="true">
                {userInitial}
              </span>
              <span style={{ fontWeight: 500, color: 'var(--ink)' }}>
                {currentUser.displayName}
              </span>
              <button
                type="button"
                className="hdr-pill"
                onClick={() => void signOut()}
                title={t('signOut')}
                aria-label={t('signOut')}
                style={{ minHeight: 30, padding: '4px 10px' }}
              >
                <LogOut size={13} />
                <span>{t('signOut')}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <nav className="tab-bar" aria-label="Primary Navigation">
        <div className="tab-bar-inner">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`tab-btn ${active ? 'tab-btn-active' : ''}`}
                onClick={() => onSelectTab(tab.id)}
                aria-current={active ? 'page' : undefined}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span className="tab-badge" aria-label={`${tab.badge} pending`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
};
