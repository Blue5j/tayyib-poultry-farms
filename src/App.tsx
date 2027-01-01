import React, { useState } from 'react';
import { StoreProvider, useFarmStore } from './lib/store';
import type { TabId } from './types';
import { AdminPasswordModal } from './components/AdminPasswordModal';
import { AdminView } from './components/AdminView';
import { AuthGate } from './components/AuthGate';
import { CalendarView } from './components/CalendarView';
import { CompareView } from './components/CompareView';
import { DailyLogView } from './components/DailyLogView';
import { DashboardView } from './components/DashboardView';
import { AppNavigation, Header } from './components/Header';
import { RegisterView } from './components/RegisterView';

const FarmAppShell: React.FC = () => {
  const { currentUser } = useFarmStore();
  const [activeTab, setActiveTab] = useState<TabId>('daily-log');
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [jumpDate, setJumpDate] = useState<string | null>(null);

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
          {activeTab === 'admin' && (
            <AdminView onRequestAdminUnlock={() => setShowAdminModal(true)} />
          )}
        </main>
      </div>

      <AdminPasswordModal
        open={showAdminModal}
        onClose={() => setShowAdminModal(false)}
      />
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
