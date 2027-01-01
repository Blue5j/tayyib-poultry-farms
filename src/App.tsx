import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, MessageCircle, X } from 'lucide-react';
import { StoreProvider, useFarmStore } from './lib/store';
import { AdminPasswordModal } from './components/AdminPasswordModal';
import { AdminView } from './components/AdminView';
import { AuthGate } from './components/AuthGate';
import { CalendarView } from './components/CalendarView';
import { ChatView } from './components/ChatView';
import { CompareView } from './components/CompareView';
import { DailyLogView } from './components/DailyLogView';
import { DashboardView } from './components/DashboardView';
import { AppNavigation, Header } from './components/Header';
import { ReferenceViewer } from './components/ReferenceViewer';
import { RegisterView } from './components/RegisterView';

const FarmAppShell: React.FC = () => {
  const {
    currentUser,
    activeTab,
    setActiveTab,
    latestIncomingMessage,
    dismissIncomingToast,
    lastSyncError,
    dismissSyncError,
    t,
  } = useFarmStore();

  const [showAdminModal, setShowAdminModal] = useState(false);
  const [jumpDate, setJumpDate] = useState<string | null>(null);

  // Auto-dismiss incoming chat toast after ~5s
  useEffect(() => {
    if (!latestIncomingMessage) return;
    if (activeTab === 'chat') {
      dismissIncomingToast();
      return;
    }
    const timer = setTimeout(() => {
      dismissIncomingToast();
    }, 5200);
    return () => clearTimeout(timer);
  }, [latestIncomingMessage, activeTab, dismissIncomingToast]);

  if (!currentUser) {
    return <AuthGate />;
  }

  const handleJumpToDate = (date: string) => {
    setJumpDate(date);
    setActiveTab('daily-log');
  };

  return (
    <div className="app-shell">
      <AppNavigation activeTab={activeTab} onSelectTab={setActiveTab} />

      <div className="app-content-col">
        <Header onRequestAdminUnlock={() => setShowAdminModal(true)} />

        {lastSyncError && (
          <div className="sync-error-banner no-print" role="alert">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AlertTriangle size={18} style={{ flexShrink: 0 }} />
              <span>{lastSyncError}</span>
            </div>
            <button
              type="button"
              className="modal-close-btn"
              onClick={dismissSyncError}
              aria-label={t('cancel')}
              style={{ width: 28, height: 28 }}
            >
              <X size={16} />
            </button>
          </div>
        )}

        <main className="main-container">
          {activeTab === 'daily-log' && (
            <DailyLogView
              initialDate={jumpDate}
              onClearInitialDate={() => setJumpDate(null)}
              onGoToAdmin={() => setActiveTab('admin')}
            />
          )}
          {activeTab === 'calendar' && (
            <CalendarView onSelectDateForLog={handleJumpToDate} />
          )}
          {activeTab === 'register' && (
            <RegisterView
              onSelectDateForLog={handleJumpToDate}
              onGoToAdmin={() => setActiveTab('admin')}
            />
          )}
          {activeTab === 'dashboard' && <DashboardView />}
          {activeTab === 'compare' && <CompareView />}
          {activeTab === 'chat' && <ChatView />}
          {activeTab === 'admin' && (
            <AdminView onRequestAdminUnlock={() => setShowAdminModal(true)} />
          )}
        </main>
      </div>

      <AdminPasswordModal
        open={showAdminModal}
        onClose={() => setShowAdminModal(false)}
      />

      <ReferenceViewer />

      {/* In-app Incoming Message Toast when off-tab */}
      {latestIncomingMessage &&
        activeTab !== 'chat' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="chat-toast no-print"
            role="status"
            onClick={() => {
              dismissIncomingToast();
              setActiveTab('chat');
            }}
          >
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                backgroundColor: 'var(--forest-mint)',
                color: '#052e23',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <MessageCircle size={17} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                {latestIncomingMessage.senderName}
              </div>
              {latestIncomingMessage.attachment && (
                <div style={{ fontSize: 11, color: 'var(--forest-mint)', fontWeight: 600 }}>
                  {latestIncomingMessage.attachment.label}
                </div>
              )}
              {latestIncomingMessage.text && (
                <div
                  dir="auto"
                  style={{
                    fontSize: 12,
                    opacity: 0.92,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginTop: 2,
                  }}
                >
                  {latestIncomingMessage.text}
                </div>
              )}
            </div>
            <button
              type="button"
              className="modal-close-btn"
              style={{ color: '#ffffff', width: 26, height: 26 }}
              onClick={(e) => {
                e.stopPropagation();
                dismissIncomingToast();
              }}
              aria-label={t('cancel')}
            >
              <X size={14} />
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <StoreProvider>
      <FarmAppShell />
    </StoreProvider>
  );
};

export default App;
