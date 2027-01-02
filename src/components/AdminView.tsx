import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Database,
  History,
  Lock,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { getTodayIso } from '../lib/calculations';
import { APP_VERSION, CHANGELOG } from '../lib/changelog';
import { getStoredFirebaseConfig } from '../lib/firebase';
import { getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type {
  ComputedDailyLog,
  FirebaseWebConfig,
  Flock,
  MortalityColumnLabels,
} from '../types';
import { ExportBar } from './ExportBar';

interface AdminViewProps {
  onRequestAdminUnlock: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({ onRequestAdminUnlock }) => {
  const {
    isAdminMode,
    isFirebaseLive,
    language,
    sheds,
    flocks,
    logs,
    users,
    settings,
    auditLogs,
    t,
    getComputedLogs,
    deleteDailyLog,
    createFlock,
    closeFlock,
    reopenFlock,
    deleteFlock,
    updateSettings,
    updateFirebaseConfig,
    discussInChat,
  } = useFarmStore();

  // Delete Flock modal state
  const [deleteFlockTarget, setDeleteFlockTarget] = useState<Flock | null>(null);
  const [deleteFlockReason, setDeleteFlockReason] = useState('');
  const [deletingFlock, setDeletingFlock] = useState(false);
  const [flockDeletedBanner, setFlockDeletedBanner] = useState('');

  const renderPortal = (node: React.ReactNode) =>
    typeof document !== 'undefined' ? createPortal(node, document.body) : node;

  const handleConfirmDeleteFlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteFlockTarget) return;
    setDeletingFlock(true);
    try {
      const label = `${deleteFlockTarget.flockNumber} (${deleteFlockTarget.shedName})`;
      await deleteFlock(deleteFlockTarget.id, deleteFlockReason.trim() || undefined);
      setDeleteFlockTarget(null);
      setDeleteFlockReason('');
      setFlockDeletedBanner(`${t('flockDeletedSuccess')} (${label})`);
      setTimeout(() => setFlockDeletedBanner(''), 5000);
    } finally {
      setDeletingFlock(false);
    }
  };

  // Manage Daily Logs (Search & Delete) state
  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [logDateFilter, setLogDateFilter] = useState('');
  const [logFlockFilter, setLogFlockFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<{
    log: ComputedDailyLog;
    flock: Flock;
  } | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deletedBanner, setDeletedBanner] = useState('');

  // All computed logs across all flocks, sorted newest date first
  const allFlockLogs = useMemo(() => {
    const items: Array<{ log: ComputedDailyLog; flock: Flock }> = [];
    for (const f of flocks) {
      const computed = getComputedLogs(f.id);
      for (const row of computed) {
        items.push({ log: row, flock: f });
      }
    }
    return items.sort(
      (a, b) =>
        b.log.date.localeCompare(a.log.date) ||
        b.log.updatedAt.localeCompare(a.log.updatedAt)
    );
  }, [flocks, getComputedLogs]);

  const filteredLogs = useMemo(() => {
    const q = logSearchQuery.trim().toLowerCase();
    return allFlockLogs.filter(({ log, flock }) => {
      if (logFlockFilter !== 'all' && flock.id !== logFlockFilter) return false;
      if (logDateFilter && log.date !== logDateFilter) return false;
      if (!q) return true;
      const tagsText = log.healthTags
        .map((tg) => `${tg} ${getHealthTagLabel(tg, 'en')} ${getHealthTagLabel(tg, 'ur')}`)
        .join(' ');
      const haystack = [
        log.date,
        flock.flockNumber,
        flock.shedName,
        log.remarks,
        log.submittedByName,
        log.submittedByEmail,
        tagsText,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allFlockLogs, logFlockFilter, logDateFilter, logSearchQuery]);

  const hasLogFilters =
    logSearchQuery.trim() !== '' || logDateFilter !== '' || logFlockFilter !== 'all';

  const handleConfirmDeleteLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const label = `${deleteTarget.flock.flockNumber} · ${deleteTarget.log.date}`;
      await deleteDailyLog(deleteTarget.log.id, deleteReason.trim() || undefined);
      setDeleteTarget(null);
      setDeleteReason('');
      setDeletedBanner(`${t('logDeletedSuccess')} (${label})`);
      setTimeout(() => setDeletedBanner(''), 5000);
    } finally {
      setDeleting(false);
    }
  };

  // Mortality Labels & Farm Rules local draft
  const [mortLabels, setMortLabels] = useState<MortalityColumnLabels>(settings.mortalityLabels);
  const [bagWeightKg, setBagWeightKg] = useState<string>(String(settings.feedBagWeightKg));
  const [editWindowHrs, setEditWindowHrs] = useState<string>(
    String(settings.supervisorEditWindowHours)
  );
  const [allowPartialBags, setAllowPartialBags] = useState<boolean>(settings.allowPartialBags);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState<string>('');

  // New Flock modal state
  const [showNewFlockModal, setShowNewFlockModal] = useState(false);
  const [nfNumber, setNfNumber] = useState('');
  const [nfShedId, setNfShedId] = useState(sheds[0]?.id ?? 'shed-1');
  const [nfPlacementDate, setNfPlacementDate] = useState(getTodayIso());
  const [nfBirds, setNfBirds] = useState('12000');
  const [nfBreed, setNfBreed] = useState('Ross 308');
  const [nfSupplier, setNfSupplier] = useState('Sabirs Hatchery');
  const [nfSupervisor, setNfSupervisor] = useState('Ashraf');
  const [showLumpSum, setShowLumpSum] = useState(false);
  const [nfOpeningFeed, setNfOpeningFeed] = useState('');
  const [nfOpeningMort, setNfOpeningMort] = useState('');
  const [nfOpeningAsOfDate, setNfOpeningAsOfDate] = useState('');
  const [nfError, setNfError] = useState('');
  const [overlapFlock, setOverlapFlock] = useState<Flock | null>(null);

  // Close/Reopen Flock action state
  const [lifecycleTarget, setLifecycleTarget] = useState<{
    mode: 'close' | 'reopen';
    flock: Flock;
  } | null>(null);
  const [lifecycleDate, setLifecycleDate] = useState(getTodayIso());
  const [lifecycleReason, setLifecycleReason] = useState('');

  // Firebase Config Editor
  const existingFb = getStoredFirebaseConfig();
  const [fbCfg, setFbCfg] = useState<FirebaseWebConfig>(
    existingFb ?? {
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
    }
  );
  const [fbMsg, setFbMsg] = useState('');
  const [firebaseEditUnlocked, setFirebaseEditUnlocked] = useState(false);
  const [pendingFirebaseAction, setPendingFirebaseAction] = useState<'save' | 'clear' | null>(null);

  // Progressive disclosure accordions for secondary / rare Admin configs
  const [openEmployees, setOpenEmployees] = useState(false);
  const [openRules, setOpenRules] = useState(false);
  const [openNotifications, setOpenNotifications] = useState(false);
  const [vapidDraft, setVapidDraft] = useState(settings.fcmVapidKey ?? '');
  const [vapidSavedMsg, setVapidSavedMsg] = useState('');
  const [openFirebase, setOpenFirebase] = useState(false);
  const [openAudit, setOpenAudit] = useState(false);
  const [showVersionTracker, setShowVersionTracker] = useState(false);

  if (!isAdminMode) {
    return (
      <div className="ledger-panel" style={{ maxWidth: 480, margin: '32px auto' }}>
        <div className="ledger-panel-header">
          <h2 className="ledger-panel-title">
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
            <span>{t('adminLockedTitle')}</span>
          </h2>
        </div>
        <div className="ledger-panel-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ margin: 0, color: 'var(--ink-secondary)' }}>{t('adminLockedDesc')}</p>
          <button type="button" className="btn btn-primary btn-pill" onClick={onRequestAdminUnlock}>
            <Lock size={16} />
            <span>{t('enterAdminPassword')}</span>
          </button>
        </div>
      </div>
    );
  }

  const teamMembers = users;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const bw = Number(bagWeightKg);
    const ew = Number(editWindowHrs);
    await updateSettings({
      feedBagWeightKg: Number.isFinite(bw) && bw > 0 ? bw : 50,
      supervisorEditWindowHours: Number.isFinite(ew) && ew >= 0 ? ew : 48,
      allowPartialBags,
      mortalityLabels: mortLabels,
    });
    setSettingsSavedMsg(t('settingsSaved'));
    setTimeout(() => setSettingsSavedMsg(''), 3000);
  };

  const handleCreateFlock = async (forceOverlap = false) => {
    setNfError('');
    const birds = Number(nfBirds);
    if (!nfNumber.trim() || !Number.isFinite(birds) || birds <= 0) {
      setNfError('Flock number and positive initial bird count are required.');
      return;
    }
    const openingFeedNum = nfOpeningFeed.trim() === '' ? 0 : Number(nfOpeningFeed);
    const openingMortNum = nfOpeningMort.trim() === '' ? 0 : Number(nfOpeningMort);
    if (!Number.isFinite(openingFeedNum) || openingFeedNum < 0) {
      setNfError('Previous feed bags must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(openingMortNum) || openingMortNum < 0) {
      setNfError('Previous mortality must be 0 or greater.');
      return;
    }
    const res = await createFlock({
      flockNumber: nfNumber.trim(),
      shedId: nfShedId,
      placementDate: nfPlacementDate,
      initialBirdCount: Math.round(birds),
      breed: nfBreed,
      docSupplier: nfSupplier,
      supervisorName: nfSupervisor,
      openingFeedBags: openingFeedNum > 0 ? openingFeedNum : undefined,
      openingMortality: openingMortNum > 0 ? Math.round(openingMortNum) : undefined,
      openingAsOfDate: nfOpeningAsOfDate.trim() || undefined,
      forceOverlap,
    });
    if (!res.ok) {
      setNfError(res.error ?? 'Failed to create flock.');
      if (res.overlapFlock) {
        setOverlapFlock(res.overlapFlock);
      }
      return;
    }
    setOverlapFlock(null);
    setShowNewFlockModal(false);
    setNfNumber('');
    setShowLumpSum(false);
    setNfOpeningFeed('');
    setNfOpeningMort('');
    setNfOpeningAsOfDate('');
  };

  const handleConfirmLifecycle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lifecycleTarget) return;
    if (lifecycleTarget.mode === 'close') {
      await closeFlock(lifecycleTarget.flock.id, lifecycleDate, lifecycleReason.trim());
    } else {
      await reopenFlock(
        lifecycleTarget.flock.id,
        lifecycleReason.trim() || 'Reopened by Admin for adjustment'
      );
    }
    setLifecycleTarget(null);
    setLifecycleReason('');
  };

  const handleSaveFirebase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbCfg.apiKey.trim() || !fbCfg.projectId.trim()) {
      setFbMsg('API Key and Project ID are required.');
      return;
    }
    setPendingFirebaseAction('save');
  };

  const handleConfirmFirebaseAction = () => {
    if (pendingFirebaseAction === 'save') {
      updateFirebaseConfig({
        apiKey: fbCfg.apiKey.trim(),
        authDomain: fbCfg.authDomain.trim() || `${fbCfg.projectId.trim()}.firebaseapp.com`,
        projectId: fbCfg.projectId.trim(),
        storageBucket: fbCfg.storageBucket.trim() || `${fbCfg.projectId.trim()}.appspot.com`,
        messagingSenderId: fbCfg.messagingSenderId.trim(),
        appId: fbCfg.appId.trim(),
      });
      setFbMsg('Firebase config saved. Reload or sign in with Google to sync.');
      setFirebaseEditUnlocked(false);
    } else if (pendingFirebaseAction === 'clear') {
      updateFirebaseConfig(null);
      setFbMsg('Cleared Firebase config. Running in local demo mode.');
      setFirebaseEditUnlocked(false);
    }
    setPendingFirebaseAction(null);
  };

  return (
    <div className="view-enter">
      {/* 1. MANAGE DAILY LOGS (SEARCH & DELETE) */}
      <div className="ledger-panel">
        <div className="ledger-panel-header">
          <div>
            <h2 className="ledger-panel-title">
              <Search size={16} />
              <span>{t('manageLogsTitle')}</span>
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
              {t('manageLogsSubtitle')}
            </div>
          </div>
          <span className="badge badge-neutral mono">
            {filteredLogs.length} / {allFlockLogs.length}
          </span>
        </div>

        <div className="ledger-panel-body" style={{ paddingBottom: 14 }}>
          {deletedBanner && (
            <div className="notice-box notice-feed" role="status">
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{deletedBanner}</span>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(200px, 2fr) minmax(150px, 1fr) minmax(170px, 1fr) auto',
              gap: 10,
              alignItems: 'end',
            }}
            className="admin-log-filters"
          >
            <div className="field">
              <label className="field-label" htmlFor="admin-log-search">
                {t('manageLogsTitle')}
              </label>
              <input
                id="admin-log-search"
                type="search"
                className="field-input"
                value={logSearchQuery}
                onChange={(e) => setLogSearchQuery(e.target.value)}
                placeholder={t('searchLogsPlaceholder')}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="admin-log-date-filter">
                {t('filterByDate')}
              </label>
              <input
                id="admin-log-date-filter"
                type="date"
                className="field-input mono"
                value={logDateFilter}
                onChange={(e) => setLogDateFilter(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="admin-log-flock-filter">
                {t('filterByFlock')}
              </label>
              <select
                id="admin-log-flock-filter"
                className="field-select"
                value={logFlockFilter}
                onChange={(e) => setLogFlockFilter(e.target.value)}
              >
                <option value="all">{t('allFlocks')}</option>
                {flocks.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.flockNumber} ({f.shedName})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              className="btn btn-pill"
              disabled={!hasLogFilters}
              onClick={() => {
                setLogSearchQuery('');
                setLogDateFilter('');
                setLogFlockFilter('all');
              }}
              style={{ minHeight: 48 }}
            >
              {t('clearFilters')}
            </button>
          </div>
        </div>

        <div className="table-scroll" style={{ border: 'none' }}>
          <table className="ledger-table">
            <thead>
              <tr>
                <th>{t('colDate')}</th>
                <th>{t('colFlock')}</th>
                <th>{t('colDay')}</th>
                <th className="col-feed">{t('col24hFeed')}</th>
                <th className="col-mort">{t('colCumMort')} / 24h</th>
                <th>{t('colStatus')}</th>
                <th>{t('colRemarks')}</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    style={{ textAlign: 'center', padding: 24, color: 'var(--ink-muted)' }}
                  >
                    {t('noMatchingLogs')}
                  </td>
                </tr>
              ) : (
                filteredLogs.map(({ log, flock }) => (
                  <tr
                    key={log.id}
                    className={log.entryStatus === 'queued' ? 'row-queued' : ''}
                  >
                    <td className="mono" style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {log.date}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div className="mono" style={{ fontWeight: 600 }}>
                        {flock.flockNumber}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                        {flock.shedName}
                      </div>
                    </td>
                    <td className="num-cell">{log.flockAgeDay}</td>
                    <td className="num-cell">
                      <div style={{ fontWeight: 600, color: 'var(--feed-text)' }}>
                        {log.dailyFeedBags} {t('bagsShort')}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--ink-secondary)' }}>
                        {log.dailyFeedKg.toLocaleString()} {t('kgShort')}
                      </div>
                    </td>
                    <td className="num-cell" style={{ fontWeight: 600, color: 'var(--mort-text)' }}>
                      {log.dailyMortality24h}
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          log.entryStatus === 'approved'
                            ? 'badge-feed'
                            : log.entryStatus === 'queued'
                            ? 'badge-warn'
                            : 'badge-mort'
                        }`}
                      >
                        {log.entryStatus === 'approved'
                          ? t('approvedBadge')
                          : log.entryStatus === 'queued'
                          ? t('queuedBadge')
                          : t('rejectedBadge')}
                      </span>
                    </td>
                    <td style={{ minWidth: 160 }}>
                      <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                        {log.submittedByName}
                      </div>
                      {log.remarks && (
                        <div dir="auto" style={{ fontSize: 13, marginTop: 2 }}>
                          {log.remarks}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <ExportBar
                          mode="single-log"
                          flockId={flock.id}
                          logId={log.id}
                          compact
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-tonal btn-pill"
                          style={{ paddingInline: 10 }}
                          onClick={() =>
                            discussInChat({
                              type: 'log',
                              flockId: flock.id,
                              logId: log.id,
                              date: log.date,
                              label: `${flock.flockNumber} · Day ${log.flockAgeDay} (${log.date})`,
                            })
                          }
                          title={t('chatDiscussInChat')}
                          aria-label={t('chatDiscussInChat')}
                        >
                          <MessageCircle size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger btn-pill"
                          onClick={() => {
                            setDeleteReason('');
                            setDeleteTarget({ log, flock });
                          }}
                        >
                          <Trash2 size={14} />
                          <span>{t('deleteLogBtn')}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. TEAM MEMBERS (COLLAPSIBLE ACCORDION) */}
      <div className="accordion-card">
        <button
          type="button"
          className="accordion-trigger"
          onClick={() => setOpenEmployees((v) => !v)}
          aria-expanded={openEmployees}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={17} style={{ color: 'var(--forest)' }} />
            <h2 className="ledger-panel-title">{t('teamMembersTitle')}</h2>
            <span className="badge badge-neutral mono">{teamMembers.length}</span>
          </div>
          <ChevronDown
            size={18}
            className={`accordion-chevron ${openEmployees ? 'accordion-chevron-open' : ''}`}
          />
        </button>

        {openEmployees && (
          <div>
            <div style={{ padding: '0 22px 10px', fontSize: 12, color: 'var(--ink-secondary)' }}>
              {t('roleBackendHint')}
            </div>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {teamMembers.length === 0 ? (
                    <tr>
                      <td colSpan={3} style={{ textAlign: 'center', padding: 20, color: 'var(--ink-muted)' }}>
                        {language === 'ur'
                          ? 'ابھی تک کوئی ٹیم ممبر موجود نہیں۔'
                          : 'No team members signed in yet.'}
                      </td>
                    </tr>
                  ) : (
                    teamMembers.map((u) => {
                      const role = u.role ?? 'Undefined';
                      const roleClass =
                        role === 'Manager'
                          ? 'role-badge role-badge-manager'
                          : role === 'Supervisor'
                          ? 'role-badge role-badge-supervisor'
                          : 'role-badge role-badge-undefined';
                      const roleLabel =
                        role === 'Manager'
                          ? t('roleManager')
                          : role === 'Supervisor'
                          ? t('roleSupervisor')
                          : t('roleUndefined');
                      return (
                        <tr key={u.uid}>
                          <td style={{ fontWeight: 700 }}>{u.displayName}</td>
                          <td className="mono">{u.email}</td>
                          <td>
                            <span className={roleClass}>{roleLabel}</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 3. FLOCK LIFECYCLE */}
      <div className="ledger-panel">
        <div className="ledger-panel-header">
          <h2 className="ledger-panel-title">
            <ShieldCheck size={16} />
            <span>{t('flockLifecycleTitle')}</span>
          </h2>
          <button
            type="button"
            className="btn btn-sm btn-primary btn-pill"
            onClick={() => {
              setNfError('');
              setOverlapFlock(null);
              setShowNewFlockModal(true);
            }}
          >
            <Plus size={14} />
            <span>{t('newFlockBtn')}</span>
          </button>
        </div>

        {flockDeletedBanner && (
          <div style={{ padding: '0 22px 12px' }}>
            <div className="notice-box notice-feed" role="status" style={{ marginBottom: 0 }}>
              <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{flockDeletedBanner}</span>
            </div>
          </div>
        )}

        <div className="table-scroll" style={{ border: 'none' }}>
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Flock #</th>
                <th>Shed</th>
                <th>Placed</th>
                <th>Birds Placed</th>
                <th>Breed / Supplier</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {flocks.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 24, color: 'var(--ink-muted)' }}>
                    {language === 'ur'
                      ? 'ابھی تک کوئی فلاک نہیں بنایا گیا۔ نیا فلاک شروع کرنے کے لیے اوپر "+ نیا فلاک" پر کلک کریں۔'
                      : 'No flocks created yet. Click "+ New Flock" above to start your first batch.'}
                  </td>
                </tr>
              ) : (
                flocks.map((f) => (
                  <tr key={f.id}>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {f.flockNumber}
                    </td>
                    <td>{f.shedName}</td>
                    <td className="mono">{f.placementDate}</td>
                    <td className="num-cell">{f.initialBirdCount.toLocaleString()}</td>
                    <td>
                      {f.breed} · {f.docSupplier}
                    </td>
                    <td>
                      <span className={`badge ${f.status === 'active' ? 'badge-feed' : 'badge-neutral'}`}>
                        {f.status === 'active' ? t('statusActive') : `${t('statusClosed')} (${f.closureDate ?? ''})`}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {f.status === 'active' ? (
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => {
                              setLifecycleDate(getTodayIso());
                              setLifecycleReason('');
                              setLifecycleTarget({ mode: 'close', flock: f });
                            }}
                          >
                            {t('closeFlockBtn')}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-warn"
                            onClick={() => {
                              setLifecycleReason('');
                              setLifecycleTarget({ mode: 'reopen', flock: f });
                            }}
                          >
                            <RotateCcw size={13} />
                            <span>{t('reopenFlockBtn')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-danger btn-pill"
                          onClick={() => {
                            setDeleteFlockReason('');
                            setDeleteFlockTarget(f);
                          }}
                        >
                          <Trash2 size={14} />
                          <span>{t('deleteFlockBtn')}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. MORTALITY COLUMN LABELS & FARM RULES (COLLAPSIBLE ACCORDION) */}
      <div className="accordion-card">
        <button
          type="button"
          className="accordion-trigger"
          onClick={() => setOpenRules((v) => !v)}
          aria-expanded={openRules}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Settings size={17} style={{ color: 'var(--forest)' }} />
            <h2 className="ledger-panel-title">
              <span>
                {t('mortalityLabelsTitle')} &amp; {t('farmRulesTitle')}
              </span>
            </h2>
          </div>
          <ChevronDown
            size={18}
            className={`accordion-chevron ${openRules ? 'accordion-chevron-open' : ''}`}
          />
        </button>

        {openRules && (
          <form className="ledger-panel-body" onSubmit={handleSaveSettings}>
          <div className="field-grid-4" style={{ marginBottom: 14 }}>
            <div className="field">
              <label className="field-label">Col 1 (EN)</label>
              <input
                className="field-input"
                value={mortLabels.col1En}
                onChange={(e) => setMortLabels({ ...mortLabels, col1En: e.target.value })}
              />
              <input
                className="field-input"
                dir="rtl"
                value={mortLabels.col1Ur}
                onChange={(e) => setMortLabels({ ...mortLabels, col1Ur: e.target.value })}
              />
            </div>

            <div className="field">
              <label className="field-label">Col 2 (EN)</label>
              <input
                className="field-input"
                value={mortLabels.col2En}
                onChange={(e) => setMortLabels({ ...mortLabels, col2En: e.target.value })}
              />
              <input
                className="field-input"
                dir="rtl"
                value={mortLabels.col2Ur}
                onChange={(e) => setMortLabels({ ...mortLabels, col2Ur: e.target.value })}
              />
            </div>

            <div className="field">
              <label className="field-label">Col 3 (EN)</label>
              <input
                className="field-input"
                value={mortLabels.col3En}
                onChange={(e) => setMortLabels({ ...mortLabels, col3En: e.target.value })}
              />
              <input
                className="field-input"
                dir="rtl"
                value={mortLabels.col3Ur}
                onChange={(e) => setMortLabels({ ...mortLabels, col3Ur: e.target.value })}
              />
            </div>

            <div className="field">
              <label className="field-label">Col 4 (EN)</label>
              <input
                className="field-input"
                value={mortLabels.col4En}
                onChange={(e) => setMortLabels({ ...mortLabels, col4En: e.target.value })}
              />
              <input
                className="field-input"
                dir="rtl"
                value={mortLabels.col4Ur}
                onChange={(e) => setMortLabels({ ...mortLabels, col4Ur: e.target.value })}
              />
            </div>
          </div>

          <div className="field-grid-3" style={{ marginBottom: 14 }}>
            <div className="field">
              <label className="field-label" htmlFor="bag-weight-input">
                {t('feedBagWeightKg')}
              </label>
              <input
                id="bag-weight-input"
                type="number"
                className="field-input field-input-num"
                value={bagWeightKg}
                onChange={(e) => setBagWeightKg(e.target.value)}
                min={1}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="edit-window-input">
                {t('editWindowHours')}
              </label>
              <input
                id="edit-window-input"
                type="number"
                className="field-input field-input-num"
                value={editWindowHrs}
                onChange={(e) => setEditWindowHrs(e.target.value)}
                min={0}
              />
            </div>

            <div className="field" style={{ justifyContent: 'center' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  fontWeight: 600,
                  marginTop: 18,
                }}
              >
                <input
                  type="checkbox"
                  checked={allowPartialBags}
                  onChange={(e) => setAllowPartialBags(e.target.checked)}
                  style={{ width: 20, height: 20 }}
                />
                <span>{t('allowPartialBags')}</span>
              </label>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary btn-sm btn-pill">
              <Save size={15} />
              <span>{t('saveSettings')}</span>
            </button>
            {settingsSavedMsg && (
              <span className="badge badge-feed">{settingsSavedMsg}</span>
            )}
          </div>
        </form>
        )}
      </div>

      {/* 4b. PUSH NOTIFICATIONS (FCM VAPID KEY) COLLAPSIBLE ACCORDION */}
      <div className="accordion-card">
        <button
          type="button"
          className="accordion-trigger"
          onClick={() => setOpenNotifications((v) => !v)}
          aria-expanded={openNotifications}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Bell size={17} style={{ color: 'var(--forest)' }} />
            <h2 className="ledger-panel-title">{t('notificationsSectionTitle')}</h2>
            <span className={`badge ${settings.fcmVapidKey ? 'badge-feed' : 'badge-neutral'}`}>
              {settings.fcmVapidKey ? 'VAPID Set' : 'Not Set'}
            </span>
          </div>
          <ChevronDown
            size={18}
            className={`accordion-chevron ${openNotifications ? 'accordion-chevron-open' : ''}`}
          />
        </button>

        {openNotifications && (
          <form
            className="ledger-panel-body"
            onSubmit={async (e) => {
              e.preventDefault();
              await updateSettings({ fcmVapidKey: vapidDraft.trim() });
              setVapidSavedMsg(t('settingsSaved'));
              setTimeout(() => setVapidSavedMsg(''), 3000);
            }}
          >
            <div className="field" style={{ marginBottom: 12 }}>
              <label className="field-label" htmlFor="admin-vapid-key">
                {t('vapidKeyLabel')}
              </label>
              <input
                id="admin-vapid-key"
                type="text"
                className="field-input mono"
                value={vapidDraft}
                onChange={(e) => setVapidDraft(e.target.value)}
                placeholder="BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"
              />
              <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                {t('vapidKeyHint')}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-sm btn-primary btn-pill">
                <Save size={14} />
                <span>{t('saveVapidBtn')}</span>
              </button>
              {vapidSavedMsg && <span className="badge badge-feed">{vapidSavedMsg}</span>}
            </div>
          </form>
        )}
      </div>

      {/* 5. AUDIT TRAIL (COLLAPSIBLE ACCORDION) */}
      <div className="accordion-card">
        <button
          type="button"
          className="accordion-trigger"
          onClick={() => setOpenAudit((v) => !v)}
          aria-expanded={openAudit}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <History size={17} style={{ color: 'var(--forest)' }} />
            <h2 className="ledger-panel-title">{t('auditTrailTitle')}</h2>
            <span className="badge badge-neutral mono">{auditLogs.length} events</span>
          </div>
          <ChevronDown
            size={18}
            className={`accordion-chevron ${openAudit ? 'accordion-chevron-open' : ''}`}
          />
        </button>

        {openAudit && (
          <div className="table-scroll">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>User</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: 20, color: 'var(--ink-muted)' }}>
                      {language === 'ur'
                        ? 'ابھی تک کوئی آڈٹ ریکارڈ موجود نہیں۔'
                        : 'No audit events recorded yet.'}
                    </td>
                  </tr>
                ) : (
                  auditLogs.slice(0, 40).map((a) => (
                    <tr key={a.id}>
                      <td className="mono" style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                        {a.timestamp.replace('T', ' ').slice(0, 19)}
                      </td>
                      <td>
                        <span className="badge badge-neutral mono">{a.action}</span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{a.actorName}</td>
                      <td style={{ fontSize: 13 }}>{a.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 6. FIREBASE CONFIGURATION — COLLAPSIBLE DANGER ZONE (ALWAYS RED-BORDERED) */}
      <div className="danger-zone-panel">
        <button
          type="button"
          className="danger-zone-header"
          onClick={() => setOpenFirebase((v) => !v)}
          aria-expanded={openFirebase}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={20} />
            <div>
              <h2 className="ledger-panel-title" style={{ color: 'var(--crimson-deep)', fontSize: 16 }}>
                <span>{t('dangerZoneTitle')}</span>
              </h2>
              <div style={{ fontSize: 12, opacity: 0.9 }}>
                {t('firebaseConfigTitle')}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className={`badge ${isFirebaseLive ? 'badge-feed' : 'badge-warn'}`}>
              {isFirebaseLive ? t('firebaseConnected') : t('firebaseNotConfigured')}
            </span>
            <ChevronDown
              size={18}
              className={`accordion-chevron ${openFirebase ? 'accordion-chevron-open' : ''}`}
              style={{ color: 'var(--crimson-deep)' }}
            />
          </div>
        </button>

        {openFirebase && (
          <form className="ledger-panel-body" style={{ paddingTop: 18 }} onSubmit={handleSaveFirebase}>
            <div className="notice-box notice-mort" style={{ marginBottom: 16 }}>
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700 }}>{t('dangerZoneTitle')}</div>
                <div style={{ marginTop: 2 }}>{t('dangerZoneWarning')}</div>
              </div>
            </div>

            <div className="field-grid-3" style={{ marginBottom: 14 }}>
              <div className="field">
                <label className="field-label">apiKey</label>
                <input
                  className="field-input mono"
                  value={fbCfg.apiKey}
                  onChange={(e) => setFbCfg({ ...fbCfg, apiKey: e.target.value })}
                  placeholder="AIzaSy..."
                  disabled={!firebaseEditUnlocked}
                />
              </div>
              <div className="field">
                <label className="field-label">projectId</label>
                <input
                  className="field-input mono"
                  value={fbCfg.projectId}
                  onChange={(e) => setFbCfg({ ...fbCfg, projectId: e.target.value })}
                  placeholder="tayyib-poultry-farms"
                  disabled={!firebaseEditUnlocked}
                />
              </div>
              <div className="field">
                <label className="field-label">authDomain</label>
                <input
                  className="field-input mono"
                  value={fbCfg.authDomain}
                  onChange={(e) => setFbCfg({ ...fbCfg, authDomain: e.target.value })}
                  placeholder="project.firebaseapp.com"
                  disabled={!firebaseEditUnlocked}
                />
              </div>
              <div className="field">
                <label className="field-label">storageBucket</label>
                <input
                  className="field-input mono"
                  value={fbCfg.storageBucket}
                  onChange={(e) => setFbCfg({ ...fbCfg, storageBucket: e.target.value })}
                  disabled={!firebaseEditUnlocked}
                />
              </div>
              <div className="field">
                <label className="field-label">messagingSenderId</label>
                <input
                  className="field-input mono"
                  value={fbCfg.messagingSenderId}
                  onChange={(e) => setFbCfg({ ...fbCfg, messagingSenderId: e.target.value })}
                  disabled={!firebaseEditUnlocked}
                />
              </div>
              <div className="field">
                <label className="field-label">appId</label>
                <input
                  className="field-input mono"
                  value={fbCfg.appId}
                  onChange={(e) => setFbCfg({ ...fbCfg, appId: e.target.value })}
                  disabled={!firebaseEditUnlocked}
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {!firebaseEditUnlocked ? (
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => setFirebaseEditUnlocked(true)}
                >
                  <Database size={14} />
                  <span>{t('unlockFirebaseEditBtn')}</span>
                </button>
              ) : (
                <>
                  <button type="submit" className="btn btn-sm btn-danger-solid">
                    {t('saveFirebaseConfig')}
                  </button>
                  {isFirebaseLive && (
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setPendingFirebaseAction('clear')}
                    >
                      {t('clearFirebaseConfig')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setFirebaseEditUnlocked(false)}
                  >
                    {t('cancel')}
                  </button>
                </>
              )}
              {fbMsg && <span className="badge badge-neutral">{fbMsg}</span>}
            </div>
          </form>
        )}
      </div>

      {/* 7. VERSION TRACKER FOOTER BUTTON (AT VERY BOTTOM OF ADMIN) */}
      <div className="version-tracker-footer">
        <button
          type="button"
          className="btn btn-sm btn-pill"
          onClick={() => setShowVersionTracker(true)}
        >
          <History size={14} />
          <span>{t('versionTrackerBtn')}</span>
          <span className="badge badge-feed mono">v{APP_VERSION}</span>
        </button>
      </div>

      {/* VERSION TRACKER MODAL (v0.0.0 -> v1.13.0, portaled to document.body) */}
      {showVersionTracker &&
        renderPortal(
          <div
            className="modal-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="version-tracker-title"
            onClick={() => setShowVersionTracker(false)}
          >
            <div
              className="modal-box updates-board-box"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="updates-board-head">
                <div>
                  <span className="badge badge-feed mono" style={{ marginBottom: 6 }}>
                    v0.0.0 → v{APP_VERSION}
                  </span>
                  <h2
                    id="version-tracker-title"
                    style={{ margin: 0, fontSize: 19, fontWeight: 800, color: 'var(--ink)' }}
                  >
                    {t('versionTrackerTitle')}
                  </h2>
                </div>
                <button
                  type="button"
                  className="btn btn-pill updates-close-pill"
                  onClick={() => setShowVersionTracker(false)}
                  aria-label={t('cancel')}
                >
                  <X size={20} />
                </button>
              </div>
              <hr className="updates-board-sep" />
              <div className="updates-board-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {CHANGELOG.map((rel) => (
                  <div key={rel.version} className="version-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span
                        className={`badge mono ${
                          rel.version === APP_VERSION ? 'badge-feed' : 'badge-neutral'
                        }`}
                      >
                        v{rel.version}
                      </span>
                      <strong style={{ fontSize: 14, color: 'var(--ink)' }}>
                        {language === 'ur' ? rel.titleUr : rel.titleEn}
                      </strong>
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                      {language === 'ur' ? rel.shortSummaryUr : rel.shortSummaryEn}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      {/* NEW FLOCK MODAL (portaled to document.body) */}
      {showNewFlockModal &&
        renderPortal(
          <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
          <div className="modal-box">
            <div className="modal-head">
              <span style={{ fontWeight: 600, fontSize: 16 }}>{t('newFlockBtn')}</span>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowNewFlockModal(false)}
                aria-label={t('cancel')}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="field-grid">
                <div className="field">
                  <label className="field-label">Flock # *</label>
                  <input
                    className="field-input mono"
                    value={nfNumber}
                    onChange={(e) => setNfNumber(e.target.value)}
                    placeholder="FLK-2026-05"
                  />
                </div>
                <div className="field">
                  <label className="field-label">Shed *</label>
                  <select
                    className="field-select"
                    value={nfShedId}
                    onChange={(e) => setNfShedId(e.target.value)}
                  >
                    {sheds.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-grid">
                <div className="field">
                  <label className="field-label">Placement Date *</label>
                  <input
                    type="date"
                    className="field-input mono"
                    value={nfPlacementDate}
                    onChange={(e) => setNfPlacementDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label">Initial Birds *</label>
                  <input
                    type="number"
                    className="field-input field-input-num"
                    value={nfBirds}
                    onChange={(e) => setNfBirds(e.target.value)}
                  />
                </div>
              </div>

              <div className="field-grid">
                <div className="field">
                  <label className="field-label">Breed</label>
                  <input
                    className="field-input"
                    value={nfBreed}
                    onChange={(e) => setNfBreed(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="field-label">DOC Supplier</label>
                  <input
                    className="field-input"
                    value={nfSupplier}
                    onChange={(e) => setNfSupplier(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label className="field-label">Supervisor</label>
                <input
                  className="field-input"
                  value={nfSupervisor}
                  onChange={(e) => setNfSupervisor(e.target.value)}
                />
              </div>

              {/* Tucked Optional Lump Sum Section for Mid-Cycle Flocks */}
              <div
                style={{
                  borderRadius: 16,
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-subtle)',
                  overflow: 'hidden',
                  marginTop: 4,
                }}
              >
                <button
                  type="button"
                  className="accordion-trigger"
                  style={{ padding: '12px 14px' }}
                  onClick={() => setShowLumpSum((v) => !v)}
                  aria-expanded={showLumpSum}
                >
                  <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--forest)' }}>
                    {t('lumpSumToggle')}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`accordion-chevron ${showLumpSum ? 'accordion-chevron-open' : ''}`}
                  />
                </button>

                {showLumpSum && (
                  <div style={{ padding: '0 14px 14px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                      {t('lumpSumHint')}
                    </div>

                    <div className="field-grid">
                      <div className="field">
                        <label className="field-label" htmlFor="nf-opening-feed">
                          {t('openingFeedBagsLabel')}
                        </label>
                        <input
                          id="nf-opening-feed"
                          type="number"
                          step="any"
                          min={0}
                          className="field-input field-input-num"
                          value={nfOpeningFeed}
                          onChange={(e) => setNfOpeningFeed(e.target.value)}
                          placeholder="0"
                        />
                        <span className="mono" style={{ fontSize: 11, color: 'var(--amber-deep)' }}>
                          = {Math.round((Number(nfOpeningFeed) || 0) * settings.feedBagWeightKg).toLocaleString()} {t('kgShort')}
                        </span>
                      </div>

                      <div className="field">
                        <label className="field-label" htmlFor="nf-opening-mort">
                          {t('openingMortalityLabel')}
                        </label>
                        <input
                          id="nf-opening-mort"
                          type="number"
                          step="1"
                          min={0}
                          className="field-input field-input-num"
                          value={nfOpeningMort}
                          onChange={(e) => setNfOpeningMort(e.target.value)}
                          placeholder="0"
                        />
                        <span className="mono" style={{ fontSize: 11, color: 'var(--crimson-deep)' }}>
                          {t('remainingBirds')}:{' '}
                          {Math.max(0, (Number(nfBirds) || 0) - (Number(nfOpeningMort) || 0)).toLocaleString()} {t('birdsShort')}
                        </span>
                      </div>
                    </div>

                    <div className="field">
                      <label className="field-label" htmlFor="nf-opening-asof">
                        {t('openingAsOfDateLabel')}
                      </label>
                      <input
                        id="nf-opening-asof"
                        type="date"
                        className="field-input mono"
                        value={nfOpeningAsOfDate}
                        min={nfPlacementDate}
                        onChange={(e) => setNfOpeningAsOfDate(e.target.value)}
                      />
                      <span style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                        {t('openingAsOfDateHint')}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {nfError && (
                <div className="notice-box notice-warn" style={{ marginBottom: 0 }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{nfError}</span>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-sm btn-pill"
                  onClick={() => setShowNewFlockModal(false)}
                >
                  {t('cancel')}
                </button>
                {overlapFlock ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger btn-pill"
                    onClick={() => void handleCreateFlock(true)}
                  >
                    Confirm Overlap &amp; Create
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary btn-pill"
                    onClick={() => void handleCreateFlock(false)}
                  >
                    Create Flock
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
        )}

      {/* CLOSE / REOPEN FLOCK MODAL (portaled to document.body) */}
      {lifecycleTarget &&
        renderPortal(
          <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
          <div className="modal-box">
            <div className="modal-head">
              <span style={{ fontWeight: 600, fontSize: 16 }}>
                {lifecycleTarget.mode === 'close' ? t('closeFlockBtn') : t('reopenFlockBtn')} —{' '}
                {lifecycleTarget.flock.flockNumber}
              </span>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setLifecycleTarget(null)}
                aria-label={t('cancel')}
              >
                <X size={18} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleConfirmLifecycle}>
              {lifecycleTarget.mode === 'close' && (
                <div className="field" style={{ marginBottom: 12 }}>
                  <label className="field-label">Closure Date</label>
                  <input
                    type="date"
                    className="field-input mono"
                    value={lifecycleDate}
                    onChange={(e) => setLifecycleDate(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="field">
                <label className="field-label">Reason / Notes</label>
                <input
                  className="field-input"
                  value={lifecycleReason}
                  onChange={(e) => setLifecycleReason(e.target.value)}
                  placeholder={
                    lifecycleTarget.mode === 'close'
                      ? 'e.g. Flock sold / shed cleared'
                      : 'e.g. Backdated mortality correction'
                  }
                  required={lifecycleTarget.mode === 'reopen'}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-sm btn-pill"
                  onClick={() => setLifecycleTarget(null)}
                >
                  {t('cancel')}
                </button>
                <button type="submit" className="btn btn-sm btn-primary btn-pill">
                  Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
        )}

      {/* DELETE FLOCK CONFIRMATION MODAL (portaled to document.body) */}
      {deleteFlockTarget &&
        renderPortal(
          <div
            className="modal-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-flock-title"
          >
            <div className="modal-box" style={{ border: '2px solid var(--crimson)' }}>
              <div className="modal-head">
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 16 }}
                  id="delete-flock-title"
                >
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      backgroundColor: 'var(--crimson-bg)',
                      color: 'var(--crimson)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Trash2 size={16} />
                  </span>
                  <span>{t('confirmDeleteFlockTitle')}</span>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setDeleteFlockTarget(null)}
                  aria-label={t('cancel')}
                >
                  <X size={18} />
                </button>
              </div>
              <form className="modal-body" onSubmit={handleConfirmDeleteFlock}>
                <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                  {t('confirmDeleteFlockPrompt')}
                </p>

                <div className="notice-box notice-mort" style={{ marginBottom: 14 }}>
                  <div className="mono" style={{ fontSize: 13 }}>
                    <strong>{deleteFlockTarget.flockNumber}</strong> ({deleteFlockTarget.shedName}) ·{' '}
                    {deleteFlockTarget.initialBirdCount.toLocaleString()} {t('birdsShort')}
                    <div style={{ marginTop: 4 }}>
                      {logs.filter((l) => l.flockId === deleteFlockTarget.id).length} daily log(s) will also be permanently deleted.
                    </div>
                  </div>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="delete-flock-reason">
                    {t('deleteReasonLabel')}
                  </label>
                  <input
                    id="delete-flock-reason"
                    className="field-input"
                    value={deleteFlockReason}
                    onChange={(e) => setDeleteFlockReason(e.target.value)}
                    placeholder={t('deleteFlockReasonPlaceholder')}
                  />
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-pill"
                    onClick={() => setDeleteFlockTarget(null)}
                    disabled={deletingFlock}
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-sm btn-danger-solid btn-pill"
                    disabled={deletingFlock}
                  >
                    <Trash2 size={14} />
                    <span>{t('deleteFlockBtn')}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      {/* DELETE DAILY LOG CONFIRMATION MODAL (portaled to document.body) */}
      {deleteTarget &&
        renderPortal(
          <div className="modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="delete-log-title">
          <div className="modal-box">
            <div className="modal-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, fontSize: 16 }} id="delete-log-title">
                <span
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    backgroundColor: 'var(--mort-bg)',
                    color: 'var(--mort-text)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Trash2 size={15} />
                </span>
                <span>{t('confirmDeleteTitle')}</span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDeleteTarget(null)}
                aria-label={t('cancel')}
              >
                <X size={18} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleConfirmDeleteLog}>
              <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                {t('confirmDeletePrompt')}
              </p>

              <div className="notice-box notice-mort" style={{ marginBottom: 14 }}>
                <div className="mono" style={{ fontSize: 13 }}>
                  <strong>{deleteTarget.flock.flockNumber}</strong> ({deleteTarget.flock.shedName}) ·{' '}
                  <strong>{deleteTarget.log.date}</strong> (Day {deleteTarget.log.flockAgeDay})
                  <div style={{ marginTop: 4 }}>
                    Feed: {deleteTarget.log.dailyFeedBags} {t('bagsShort')} ({deleteTarget.log.dailyFeedKg} {t('kgShort')}) · Mort:{' '}
                    {deleteTarget.log.dailyMortality24h}
                  </div>
                </div>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="delete-log-reason">
                  {t('deleteReasonLabel')}
                </label>
                <input
                  id="delete-log-reason"
                  className="field-input"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder={t('deleteReasonPlaceholder')}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-sm btn-pill"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="btn btn-sm btn-pill"
                  disabled={deleting}
                  style={{
                    backgroundColor: 'var(--mort-text)',
                    color: '#ffffff',
                    borderColor: 'var(--mort-text)',
                    fontWeight: 600,
                  }}
                >
                  <Trash2 size={14} />
                  <span>{t('confirmDeleteBtn')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
        )}
      {/* FIREBASE DANGER ZONE CONFIRMATION MODAL (portaled to document.body) */}
      {pendingFirebaseAction &&
        renderPortal(
          <div
            className="modal-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="firebase-danger-confirm-title"
          >
          <div className="modal-box" style={{ border: '2px solid var(--md-sys-color-error)' }}>
            <div className="modal-head">
              <div
                style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 16 }}
                id="firebase-danger-confirm-title"
              >
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    backgroundColor: 'var(--md-sys-color-error-container)',
                    color: 'var(--md-sys-color-on-error-container)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AlertTriangle size={16} />
                </span>
                <span>{t('confirmFirebaseEditTitle')}</span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setPendingFirebaseAction(null)}
                aria-label={t('cancel')}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="notice-box notice-mort">
                <span>
                  {pendingFirebaseAction === 'save'
                    ? t('confirmFirebaseEditPrompt')
                    : t('confirmFirebaseClearPrompt')}
                </span>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setPendingFirebaseAction(null)}
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger-solid"
                  onClick={handleConfirmFirebaseAction}
                >
                  {pendingFirebaseAction === 'save'
                    ? t('saveFirebaseConfig')
                    : t('clearFirebaseConfig')}
                </button>
              </div>
            </div>
          </div>
        </div>
        )}
    </div>
  );
};
