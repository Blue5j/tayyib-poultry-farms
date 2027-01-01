import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type {
  AuditAction,
  AuditLog,
  ComputedDailyLog,
  DailyLog,
  DailyLogInput,
  EntryStatus,
  FarmSettings,
  FirebaseWebConfig,
  Flock,
  FlockSummary,
  Language,
  Shed,
  SyncStatus,
  UserProfile,
} from '../types';
import {
  computeFlockLogs,
  computeFlockSummary,
  getTodayIso,
  validateDailyLogInput,
} from './calculations';
import {
  clearFirebaseConfig,
  getFirebaseServices,
  isFirebaseConfigured,
  saveFirebaseConfig,
  signInWithGooglePopup,
  signOutFirebase,
} from './firebase';
import { translate, type TranslationKey } from './i18n';
import { DEFAULT_SETTINGS, SAMPLE_SHEDS } from './sampleData';

export const ADMIN_PASSWORD = 'muhammad1numan1ahsan';

const LOCAL_STATE_KEY = 'tpf_state_v2';
const SESSION_STORAGE_KEY = 'tpf_session_v2';
const LANG_STORAGE_KEY = 'tpf_lang_v1';

export function verifyAdminPassword(password: string): boolean {
  return password === ADMIN_PASSWORD;
}

export function determineInitialEntryStatus(user: Pick<UserProfile, 'permitted'>): EntryStatus {
  return user.permitted ? 'approved' : 'queued';
}

export function applyUserPermit(
  users: UserProfile[],
  logs: DailyLog[],
  targetUid: string,
  adminUser: Pick<UserProfile, 'uid' | 'displayName'>,
  nowIso: string = new Date().toISOString()
): {
  users: UserProfile[];
  logs: DailyLog[];
  approvedLogIds: string[];
} {
  const approvedLogIds: string[] = [];
  const nextUsers = users.map((u) =>
    u.uid === targetUid
      ? {
          ...u,
          permitted: true,
          permittedAt: nowIso,
          permittedBy: adminUser.displayName,
        }
      : u
  );

  const nextLogs = logs.map((log) => {
    if (log.submittedByUid === targetUid && log.entryStatus === 'queued') {
      approvedLogIds.push(log.id);
      return {
        ...log,
        entryStatus: 'approved' as EntryStatus,
        approvedByUid: adminUser.uid,
        approvedAt: nowIso,
        updatedAt: nowIso,
      };
    }
    return log;
  });

  return { users: nextUsers, logs: nextLogs, approvedLogIds };
}

interface PersistedLocalState {
  sheds: Shed[];
  flocks: Flock[];
  logs: DailyLog[];
  users: UserProfile[];
  settings: FarmSettings;
  auditLogs: AuditLog[];
}

interface PersistedSession {
  currentUser: UserProfile | null;
  authType: 'firebase' | 'demo' | null;
  isAdminMode: boolean;
  language: Language;
  selectedFlockId: string;
}

function createEmptyState(): PersistedLocalState {
  return {
    sheds: SAMPLE_SHEDS,
    flocks: [],
    logs: [],
    users: [],
    settings: DEFAULT_SETTINGS,
    auditLogs: [],
  };
}

function loadLocalState(): PersistedLocalState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(LOCAL_STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedLocalState>;
        if (parsed.flocks && parsed.logs && parsed.sheds) {
          return {
            sheds: parsed.sheds.length > 0 ? parsed.sheds : SAMPLE_SHEDS,
            flocks: parsed.flocks,
            logs: parsed.logs,
            users: parsed.users ?? [],
            settings: {
              ...DEFAULT_SETTINGS,
              ...(parsed.settings ?? {}),
              mortalityLabels: {
                ...DEFAULT_SETTINGS.mortalityLabels,
                ...(parsed.settings?.mortalityLabels ?? {}),
              },
            },
            auditLogs: parsed.auditLogs ?? [],
          };
        }
      }
    } catch {
      // fall through to clean empty state
    }
  }
  return createEmptyState();
}

function saveLocalState(state: PersistedLocalState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota issues
  }
}

function loadSession(): PersistedSession {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedSession>;
        return {
          currentUser: parsed.currentUser ?? null,
          authType: parsed.authType ?? (parsed.currentUser ? 'demo' : null),
          isAdminMode: Boolean(parsed.isAdminMode),
          language: parsed.language === 'ur' ? 'ur' : 'en',
          selectedFlockId: parsed.selectedFlockId ?? '',
        };
      }
      const fallbackLang = window.localStorage.getItem(LANG_STORAGE_KEY);
      return {
        currentUser: null,
        authType: null,
        isAdminMode: false,
        language: fallbackLang === 'ur' ? 'ur' : 'en',
        selectedFlockId: '',
      };
    } catch {
      // ignore malformed session
    }
  }
  return {
    currentUser: null,
    authType: null,
    isAdminMode: false,
    language: 'en',
    selectedFlockId: '',
  };
}

function saveSession(session: PersistedSession): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // ignore storage quota issues
  }
}

function clearSessionStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export interface CreateFlockInput {
  flockNumber: string;
  shedId: string;
  placementDate: string;
  initialBirdCount: number;
  breed: string;
  docSupplier: string;
  supervisorName: string;
  bagWeightKg?: number;
  openingFeedBags?: number;
  openingMortality?: number;
  openingAsOfDate?: string;
  notes?: string;
  forceOverlap?: boolean;
}

export interface FarmStoreContextValue {
  // Auth & session
  currentUser: UserProfile | null;
  authLoading: boolean;
  googleAccessToken: string | null;
  setGoogleAccessToken: (token: string | null) => void;
  isAdminMode: boolean;
  isFirebaseLive: boolean;
  syncStatus: SyncStatus;

  // Language
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;

  // Auth actions
  signInWithGoogle: () => Promise<void>;
  signInDemoUser: (role: 'supervisor' | 'new-employee' | 'admin', customName?: string) => void;
  updateDisplayName: (newName: string) => Promise<void>;
  signOut: () => Promise<void>;
  unlockAdminMode: (password: string) => boolean;
  lockAdminMode: () => void;

  // Core data
  sheds: Shed[];
  flocks: Flock[];
  logs: DailyLog[];
  users: UserProfile[];
  settings: FarmSettings;
  auditLogs: AuditLog[];
  selectedFlockId: string;
  setSelectedFlockId: (id: string) => void;
  queuedLogs: DailyLog[];
  pendingQueueCount: number;

  // Computed getters
  getComputedLogs: (flockId: string) => ComputedDailyLog[];
  getFlockSummary: (flockId: string) => FlockSummary | null;

  // Mutations
  submitDailyLog: (
    input: DailyLogInput
  ) => Promise<{ ok: boolean; log?: DailyLog; errors?: string[]; warnings?: string[] }>;
  deleteDailyLog: (logId: string, reason?: string) => Promise<void>;
  permitUser: (targetUid: string) => Promise<void>;
  rejectQueuedLog: (logId: string) => Promise<void>;
  createFlock: (
    data: CreateFlockInput
  ) => Promise<{ ok: boolean; flock?: Flock; error?: string; overlapFlock?: Flock }>;
  closeFlock: (flockId: string, closureDate: string, reason?: string) => Promise<void>;
  reopenFlock: (flockId: string, reason: string) => Promise<void>;
  deleteFlock: (flockId: string, reason?: string) => Promise<void>;
  updateSettings: (partial: Partial<FarmSettings>) => Promise<void>;
  updateFirebaseConfig: (cfg: FirebaseWebConfig | null) => void;
  resetDemoData: () => void;
}

const FarmStoreContext = createContext<FarmStoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initial = useMemo(() => loadLocalState(), []);
  const initialSession = useMemo(() => loadSession(), []);

  const [sheds, setSheds] = useState<Shed[]>(initial.sheds);
  const [flocks, setFlocks] = useState<Flock[]>(initial.flocks);
  const [logs, setLogs] = useState<DailyLog[]>(initial.logs);
  const [users, setUsers] = useState<UserProfile[]>(initial.users);
  const [settings, setSettings] = useState<FarmSettings>(initial.settings);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(initial.auditLogs);

  const [selectedFlockId, setSelectedFlockId] = useState<string>(() => {
    if (
      initialSession.selectedFlockId &&
      initial.flocks.some((f) => f.id === initialSession.selectedFlockId)
    ) {
      return initialSession.selectedFlockId;
    }
    return initial.flocks.find((f) => f.status === 'active')?.id ?? initial.flocks[0]?.id ?? '';
  });

  const [language, setLanguageState] = useState<Language>(() => initialSession.language);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(
    () => initialSession.currentUser
  );
  const [authType, setAuthType] = useState<'firebase' | 'demo' | null>(
    () => initialSession.authType
  );
  const authTypeRef = useRef<'firebase' | 'demo' | null>(initialSession.authType);
  useEffect(() => {
    authTypeRef.current = authType;
  }, [authType]);

  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => initialSession.isAdminMode);
  const [isFirebaseLive, setIsFirebaseLive] = useState<boolean>(() => isFirebaseConfigured());
  const [authLoading, setAuthLoading] = useState<boolean>(
    () => isFirebaseConfigured() && initialSession.currentUser === null
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasPendingWrites, setHasPendingWrites] = useState<boolean>(false);

  // Sync HTML dir/lang attribute for Urdu RTL support
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr';
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    }
  }, [language]);

  // Monitor browser online/offline status
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Persist local state on changes
  useEffect(() => {
    saveLocalState({ sheds, flocks, logs, users, settings, auditLogs });
  }, [sheds, flocks, logs, users, settings, auditLogs]);

  // Persist session state across page reloads
  useEffect(() => {
    if (currentUser || isAdminMode || selectedFlockId || language === 'ur') {
      saveSession({
        currentUser,
        authType,
        isAdminMode,
        language,
        selectedFlockId,
      });
    }
  }, [currentUser, authType, isAdminMode, language, selectedFlockId]);

  // Auto-select an active flock when flocks list changes and current selection is empty/missing
  useEffect(() => {
    if (flocks.length === 0) {
      if (selectedFlockId !== '') setSelectedFlockId('');
      return;
    }
    if (!selectedFlockId || !flocks.some((f) => f.id === selectedFlockId)) {
      setSelectedFlockId(flocks.find((f) => f.status === 'active')?.id ?? flocks[0].id);
    }
  }, [flocks, selectedFlockId]);

  // Keep currentUser synced with users list (e.g. when permitted changes)
  useEffect(() => {
    if (!currentUser) return;
    const latest = users.find((u) => u.uid === currentUser.uid);
    if (latest && latest.permitted !== currentUser.permitted) {
      setCurrentUser(latest);
    }
  }, [users, currentUser]);

  // Subscribe to Firebase Auth & Firestore when configured (only attach Firestore listeners after sign-in)
  useEffect(() => {
    if (!isFirebaseLive) {
      setAuthLoading(false);
      return;
    }
    const services = getFirebaseServices();
    if (!services) {
      setAuthLoading(false);
      return;
    }

    let unsubData: Array<() => void> = [];
    const clearDataSubs = () => {
      unsubData.forEach((u) => u());
      unsubData = [];
    };

    const unsubAuth = onAuthStateChanged(services.auth, async (fbUser) => {
      clearDataSubs();
      setAuthLoading(false);
      if (!fbUser) {
        // Never wipe a local demo session when Firebase Auth reports null
        if (authTypeRef.current === 'firebase') {
          setCurrentUser(null);
          setAuthType(null);
        }
        return;
      }
      const now = new Date().toISOString();
      let remoteProfile: Partial<UserProfile> | null = null;
      try {
        const snap = await getDoc(doc(services.db, 'users', fbUser.uid));
        if (snap.exists()) {
          remoteProfile = snap.data() as Partial<UserProfile>;
        }
      } catch {
        // Offline cache or transient error
      }
      const existing = users.find((u) => u.uid === fbUser.uid);
      const preservedDisplayName =
        remoteProfile?.displayName ||
        existing?.displayName ||
        fbUser.displayName ||
        fbUser.email?.split('@')[0] ||
        'Employee';
      const profile: UserProfile = {
        uid: fbUser.uid,
        displayName: preservedDisplayName,
        email: fbUser.email || remoteProfile?.email || existing?.email || '',
        photoURL: fbUser.photoURL || remoteProfile?.photoURL || existing?.photoURL,
        permitted: remoteProfile?.permitted ?? existing?.permitted ?? false,
        permittedAt: remoteProfile?.permittedAt ?? existing?.permittedAt,
        permittedBy: remoteProfile?.permittedBy ?? existing?.permittedBy,
        isAdmin: remoteProfile?.isAdmin ?? existing?.isAdmin,
        createdAt: remoteProfile?.createdAt ?? existing?.createdAt ?? now,
        lastSeenAt: now,
      };
      setAuthType('firebase');
      setCurrentUser(profile);
      setUsers((prev) =>
        prev.some((u) => u.uid === profile.uid)
          ? prev.map((u) => (u.uid === profile.uid ? profile : u))
          : [...prev, profile]
      );
      try {
        await setDoc(doc(services.db, 'users', fbUser.uid), profile, { merge: true });
      } catch {
        // Offline cache will sync when back online
      }

      const onErr = () => {
        // Ignore transient permission/offline snapshot errors
      };

      unsubData = [
        onSnapshot(
          collection(services.db, 'flocks'),
          (snap) => {
            if (!snap.empty) {
              setFlocks(snap.docs.map((d) => d.data() as Flock));
            }
            setHasPendingWrites(snap.metadata.hasPendingWrites);
          },
          onErr
        ),
        onSnapshot(
          collection(services.db, 'dailyLogs'),
          (snap) => {
            if (!snap.empty) {
              setLogs(snap.docs.map((d) => d.data() as DailyLog));
            }
            setHasPendingWrites(snap.metadata.hasPendingWrites);
          },
          onErr
        ),
        onSnapshot(
          collection(services.db, 'users'),
          (snap) => {
            if (!snap.empty) {
              setUsers(snap.docs.map((d) => d.data() as UserProfile));
            }
          },
          onErr
        ),
        onSnapshot(
          doc(services.db, 'settings', 'farm'),
          (snap) => {
            if (snap.exists()) {
              setSettings((prev) => ({ ...prev, ...(snap.data() as Partial<FarmSettings>) }));
            }
          },
          onErr
        ),
        onSnapshot(
          collection(services.db, 'auditLogs'),
          (snap) => {
            if (!snap.empty) {
              const items = snap.docs
                .map((d) => d.data() as AuditLog)
                .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
              setAuditLogs(items);
            }
          },
          onErr
        ),
      ];
    });

    return () => {
      clearDataSubs();
      unsubAuth();
    };
  }, [isFirebaseLive]);

  const syncStatus: SyncStatus = useMemo(() => {
    if (!isOnline) return 'offline';
    if (!isFirebaseLive) return 'offline';
    if (hasPendingWrites) return 'pending';
    return 'synced';
  }, [isOnline, isFirebaseLive, hasPendingWrites]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => (prev === 'en' ? 'ur' : 'en'));
  }, []);

  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);

  const appendAudit = useCallback(
    async (
      action: AuditAction,
      entityType: AuditLog['entityType'],
      entityId: string,
      summary: string,
      previousValue?: Record<string, unknown> | null,
      newValue?: Record<string, unknown> | null
    ) => {
      const now = new Date().toISOString();
      const entry: AuditLog = {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        action,
        entityType,
        entityId,
        actorUid: currentUser?.uid ?? 'system',
        actorName: currentUser?.displayName ?? 'System',
        timestamp: now,
        summary,
        previousValue: previousValue ?? null,
        newValue: newValue ?? null,
      };
      setAuditLogs((prev) => [entry, ...prev]);
      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await setDoc(doc(services.db, 'auditLogs', entry.id), entry);
        } catch {
          // persisted offline
        }
      }
    },
    [currentUser, isFirebaseLive]
  );

  const signInWithGoogle = useCallback(async () => {
    const { user, accessToken } = await signInWithGooglePopup();
    setGoogleAccessToken(accessToken);
    const now = new Date().toISOString();
    let remoteProfile: Partial<UserProfile> | null = null;
    const services = getFirebaseServices();
    if (services) {
      try {
        const snap = await getDoc(doc(services.db, 'users', user.uid));
        if (snap.exists()) {
          remoteProfile = snap.data() as Partial<UserProfile>;
        }
      } catch {
        // ignore
      }
    }
    const existing = users.find((u) => u.uid === user.uid);
    const profile: UserProfile = {
      uid: user.uid,
      displayName:
        remoteProfile?.displayName ||
        existing?.displayName ||
        user.displayName ||
        user.email?.split('@')[0] ||
        'Employee',
      email: user.email || remoteProfile?.email || existing?.email || '',
      photoURL: user.photoURL || remoteProfile?.photoURL || existing?.photoURL,
      permitted: remoteProfile?.permitted ?? existing?.permitted ?? false,
      permittedAt: remoteProfile?.permittedAt ?? existing?.permittedAt,
      permittedBy: remoteProfile?.permittedBy ?? existing?.permittedBy,
      isAdmin: remoteProfile?.isAdmin ?? existing?.isAdmin,
      createdAt: remoteProfile?.createdAt ?? existing?.createdAt ?? now,
      lastSeenAt: now,
    };
    setAuthType('firebase');
    setCurrentUser(profile);
    setUsers((prev) =>
      prev.some((u) => u.uid === profile.uid)
        ? prev.map((u) => (u.uid === profile.uid ? profile : u))
        : [...prev, profile]
    );
  }, [users]);

  const signInDemoUser = useCallback(
    (role: 'supervisor' | 'new-employee' | 'admin', customName?: string) => {
      const now = new Date().toISOString();
      const trimmedCustom = customName?.trim();
      let profile: UserProfile;
      if (role === 'admin') {
        const existing = users.find((u) => u.uid === 'user-numan');
        profile = existing
          ? { ...existing, displayName: trimmedCustom || existing.displayName, lastSeenAt: now }
          : {
              uid: 'user-numan',
              displayName: trimmedCustom || 'Numan (Owner / Admin)',
              email: 'numan@tayyibpoultry.pk',
              permitted: true,
              isAdmin: true,
              createdAt: now,
              lastSeenAt: now,
            };
      } else if (role === 'supervisor') {
        const existing = users.find((u) => u.uid === 'user-ashraf');
        profile = existing
          ? { ...existing, displayName: trimmedCustom || existing.displayName, lastSeenAt: now }
          : {
              uid: 'user-ashraf',
              displayName: trimmedCustom || 'Ashraf (Shed Supervisor)',
              email: 'ashraf@tayyibpoultry.pk',
              permitted: true,
              createdAt: now,
              lastSeenAt: now,
            };
      } else {
        const existingNew = users.find((u) => u.uid === 'user-new-staff');
        profile = existingNew
          ? { ...existingNew, displayName: trimmedCustom || existingNew.displayName, lastSeenAt: now }
          : {
              uid: 'user-new-staff',
              displayName: trimmedCustom || 'Bilal (New Shed Staff)',
              email: 'bilal@tayyibpoultry.pk',
              permitted: false,
              createdAt: now,
              lastSeenAt: now,
            };
      }
      setUsers((prev) =>
        prev.some((u) => u.uid === profile.uid)
          ? prev.map((u) => (u.uid === profile.uid ? profile : u))
          : [...prev, profile]
      );
      setAuthType('demo');
      setCurrentUser(profile);
    },
    [users]
  );

  const updateDisplayName = useCallback(
    async (newName: string) => {
      if (!currentUser) {
        throw new Error('You must be signed in to update your display name.');
      }
      const trimmed = newName.trim();
      if (!trimmed) {
        throw new Error('Display name cannot be empty.');
      }
      const now = new Date().toISOString();
      const updatedUser: UserProfile = {
        ...currentUser,
        displayName: trimmed,
        lastSeenAt: now,
      };
      setCurrentUser(updatedUser);
      setUsers((prev) =>
        prev.some((u) => u.uid === currentUser.uid)
          ? prev.map((u) => (u.uid === currentUser.uid ? updatedUser : u))
          : [...prev, updatedUser]
      );

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser && services.auth.currentUser.uid === currentUser.uid) {
        try {
          await updateDoc(doc(services.db, 'users', currentUser.uid), {
            displayName: trimmed,
            lastSeenAt: now,
          });
        } catch {
          try {
            await setDoc(
              doc(services.db, 'users', currentUser.uid),
              { ...updatedUser },
              { merge: true }
            );
          } catch {
            setHasPendingWrites(true);
          }
        }
      }
    },
    [currentUser, isFirebaseLive]
  );

  const signOut = useCallback(async () => {
    if (isFirebaseLive) {
      await signOutFirebase();
    }
    clearSessionStorage();
    setAuthType(null);
    setCurrentUser(null);
    setGoogleAccessToken(null);
    setIsAdminMode(false);
  }, [isFirebaseLive]);

  const unlockAdminMode = useCallback((password: string): boolean => {
    if (verifyAdminPassword(password)) {
      setIsAdminMode(true);
      return true;
    }
    return false;
  }, []);

  const lockAdminMode = useCallback(() => {
    setIsAdminMode(false);
  }, []);

  const queuedLogs = useMemo(
    () =>
      logs
        .filter((l) => l.entryStatus === 'queued')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [logs]
  );

  const pendingQueueCount = queuedLogs.length;

  const getComputedLogs = useCallback(
    (flockId: string): ComputedDailyLog[] => {
      const flock = flocks.find((f) => f.id === flockId);
      if (!flock) return [];
      return computeFlockLogs(flock, logs, {
        bagWeightKg: settings.feedBagWeightKg,
        placementIsDayOne: settings.placementIsDayOne,
        includeQueued: true,
      });
    },
    [flocks, logs, settings.feedBagWeightKg, settings.placementIsDayOne]
  );

  const getFlockSummary = useCallback(
    (flockId: string): FlockSummary | null => {
      const flock = flocks.find((f) => f.id === flockId);
      if (!flock) return null;
      return computeFlockSummary(flock, logs, {
        bagWeightKg: settings.feedBagWeightKg,
        placementIsDayOne: settings.placementIsDayOne,
        includeQueued: true,
      });
    },
    [flocks, logs, settings.feedBagWeightKg, settings.placementIsDayOne]
  );

  const submitDailyLog = useCallback(
    async (
      input: DailyLogInput
    ): Promise<{ ok: boolean; log?: DailyLog; errors?: string[]; warnings?: string[] }> => {
      if (!currentUser) {
        return { ok: false, errors: ['You must be signed in to submit a daily log.'] };
      }
      const flock = flocks.find((f) => f.id === input.flockId);
      if (!flock) {
        return { ok: false, errors: ['Selected flock not found.'] };
      }

      const validation = validateDailyLogInput(input, flock, logs, {
        allowPartialBags: settings.allowPartialBags,
        bagWeightKg: settings.feedBagWeightKg,
      });
      if (!validation.valid) {
        return { ok: false, errors: validation.errors, warnings: validation.warnings };
      }

      const now = new Date().toISOString();
      const todayIso = getTodayIso();
      const id = `${input.flockId}_${input.date}`;
      const existing = logs.find((l) => l.id === id);
      const isBackdated = input.date < todayIso;
      const isEdited = Boolean(existing);

      const userRecord = users.find((u) => u.uid === currentUser.uid) ?? currentUser;
      const entryStatus: EntryStatus = existing
        ? existing.entryStatus
        : determineInitialEntryStatus(userRecord);

      const newLog: DailyLog = {
        id,
        flockId: flock.id,
        shedId: flock.shedId,
        date: input.date,
        dayFeedBags: input.dayFeedBags,
        nightFeedBags: input.nightFeedBags,
        dayMortality: input.dayMortality,
        nightMortality: input.nightMortality,
        remarks: input.remarks.trim(),
        healthTags: input.healthTags.length > 0 ? input.healthTags : ['normal'],
        entryStatus,
        isBackdated: existing ? existing.isBackdated || isBackdated : isBackdated,
        isEdited,
        submittedByUid: existing ? existing.submittedByUid : currentUser.uid,
        submittedByName: existing ? existing.submittedByName : currentUser.displayName,
        submittedByEmail: existing ? existing.submittedByEmail : currentUser.email,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
        approvedByUid: entryStatus === 'approved' ? existing?.approvedByUid ?? currentUser.uid : undefined,
        approvedAt: entryStatus === 'approved' ? existing?.approvedAt ?? now : undefined,
      };

      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.id === id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = newLog;
          return copy;
        }
        return [...prev, newLog];
      });

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await setDoc(doc(services.db, 'dailyLogs', id), newLog);
        } catch {
          setHasPendingWrites(true);
        }
      }

      const auditAction: AuditAction = isEdited
        ? 'LOG_EDIT'
        : isBackdated
        ? 'LOG_BACKDATE'
        : 'LOG_CREATE';

      await appendAudit(
        auditAction,
        'dailyLog',
        id,
        `${isEdited ? 'Updated' : isBackdated ? 'Backdated' : 'Logged'} ${flock.flockNumber} (${input.date}): Feed ${input.dayFeedBags}+${input.nightFeedBags} bags, Mort ${input.dayMortality ?? '-'}+${input.nightMortality ?? '-'} [${entryStatus}]`,
        existing ? (existing as unknown as Record<string, unknown>) : null,
        newLog as unknown as Record<string, unknown>
      );

      return { ok: true, log: newLog, warnings: validation.warnings };
    },
    [currentUser, flocks, logs, settings.allowPartialBags, settings.feedBagWeightKg, users, isFirebaseLive, appendAudit]
  );

  const deleteDailyLog = useCallback(
    async (logId: string, reason?: string) => {
      if (!isAdminMode) {
        throw new Error('Admin Mode is required to delete daily logs.');
      }
      const target = logs.find((l) => l.id === logId);
      if (!target) return;

      const flock = flocks.find((f) => f.id === target.flockId);
      setLogs((prev) => prev.filter((l) => l.id !== logId));

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await deleteDoc(doc(services.db, 'dailyLogs', logId));
        } catch {
          setHasPendingWrites(true);
        }
      }

      const trimmedReason = reason?.trim();
      await appendAudit(
        'LOG_DELETED',
        'dailyLog',
        logId,
        `Deleted log ${flock?.flockNumber ?? target.flockId} (${target.date}): Feed ${target.dayFeedBags}+${target.nightFeedBags} bags, Mort ${target.dayMortality ?? '-'}+${target.nightMortality ?? '-'}${trimmedReason ? ` — Reason: ${trimmedReason}` : ''}`,
        {
          flockId: target.flockId,
          date: target.date,
          dayFeedBags: target.dayFeedBags,
          nightFeedBags: target.nightFeedBags,
          dayMortality: target.dayMortality,
          nightMortality: target.nightMortality,
          submittedByName: target.submittedByName,
          remarks: target.remarks,
        },
        trimmedReason ? { deleted: true, reason: trimmedReason } : { deleted: true }
      );
    },
    [isAdminMode, logs, flocks, isFirebaseLive, appendAudit]
  );

  const permitUser = useCallback(
    async (targetUid: string) => {
      const actor = currentUser ?? { uid: 'admin', displayName: 'Admin' };
      const now = new Date().toISOString();
      const targetUser = users.find((u) => u.uid === targetUid);
      const { users: nextUsers, logs: nextLogs, approvedLogIds } = applyUserPermit(
        users,
        logs,
        targetUid,
        actor,
        now
      );
      setUsers(nextUsers);
      setLogs(nextLogs);

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          const batch = writeBatch(services.db);
          const updatedUser = nextUsers.find((u) => u.uid === targetUid);
          if (updatedUser) {
            batch.set(doc(services.db, 'users', targetUid), updatedUser, { merge: true });
          }
          for (const lid of approvedLogIds) {
            const updatedLog = nextLogs.find((l) => l.id === lid);
            if (updatedLog) {
              batch.set(doc(services.db, 'dailyLogs', lid), updatedLog, { merge: true });
            }
          }
          await batch.commit();
        } catch {
          setHasPendingWrites(true);
        }
      }

      await appendAudit(
        'USER_PERMIT',
        'user',
        targetUid,
        `Permanently permitted ${targetUser?.displayName ?? targetUid} and approved ${approvedLogIds.length} queued log(s).`,
        { permitted: false },
        { permitted: true, approvedLogIds }
      );
    },
    [currentUser, users, logs, isFirebaseLive, appendAudit]
  );

  const rejectQueuedLog = useCallback(
    async (logId: string) => {
      const now = new Date().toISOString();
      const existing = logs.find((l) => l.id === logId);
      if (!existing) return;
      const updated: DailyLog = {
        ...existing,
        entryStatus: 'rejected',
        updatedAt: now,
      };
      setLogs((prev) => prev.map((l) => (l.id === logId ? updated : l)));

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await setDoc(doc(services.db, 'dailyLogs', logId), updated, { merge: true });
        } catch {
          setHasPendingWrites(true);
        }
      }

      await appendAudit(
        'USER_REJECT',
        'dailyLog',
        logId,
        `Rejected queued log ${logId} submitted by ${existing.submittedByName}.`,
        { entryStatus: existing.entryStatus },
        { entryStatus: 'rejected' }
      );
    },
    [logs, isFirebaseLive, appendAudit]
  );

  const createFlock = useCallback(
    async (
      data: CreateFlockInput
    ): Promise<{ ok: boolean; flock?: Flock; error?: string; overlapFlock?: Flock }> => {
      const shed = sheds.find((s) => s.id === data.shedId);
      if (!shed) return { ok: false, error: 'Selected shed not found.' };

      const overlapping = flocks.find(
        (f) => f.shedId === data.shedId && f.status === 'active'
      );
      if (overlapping && !data.forceOverlap) {
        return {
          ok: false,
          error: `${shed.name} already has an active flock (${overlapping.flockNumber}). Close it first or confirm overlap.`,
          overlapFlock: overlapping,
        };
      }

      const now = new Date().toISOString();
      const id = data.flockNumber
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `flk-${Date.now()}`;

      const openingFeedBags =
        data.openingFeedBags && Number.isFinite(data.openingFeedBags) && data.openingFeedBags > 0
          ? data.openingFeedBags
          : 0;
      const openingMortality =
        data.openingMortality && Number.isFinite(data.openingMortality) && data.openingMortality > 0
          ? Math.floor(data.openingMortality)
          : 0;
      const openingAsOfDate = data.openingAsOfDate?.trim() || undefined;

      const flock: Flock = {
        id,
        flockNumber: data.flockNumber.trim(),
        shedId: shed.id,
        shedName: shed.name,
        placementDate: data.placementDate,
        initialBirdCount: data.initialBirdCount,
        breed: data.breed.trim() || 'Ross 308',
        docSupplier: data.docSupplier.trim() || 'Standard Hatchery',
        supervisorName: data.supervisorName.trim() || 'Ashraf',
        status: 'active',
        bagWeightKg: data.bagWeightKg ?? settings.feedBagWeightKg,
        ...(openingFeedBags > 0 ? { openingFeedBags } : {}),
        ...(openingMortality > 0 ? { openingMortality } : {}),
        ...(openingAsOfDate ? { openingAsOfDate } : {}),
        notes: data.notes?.trim() || '',
        createdAt: now,
        updatedAt: now,
      };

      setFlocks((prev) => [flock, ...prev]);
      setSelectedFlockId(flock.id);

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await setDoc(doc(services.db, 'flocks', flock.id), flock);
        } catch {
          setHasPendingWrites(true);
        }
      }

      const lumpSumNote =
        openingFeedBags > 0 || openingMortality > 0
          ? ` [Opening Lump Sum: ${openingFeedBags} bags, ${openingMortality} mort${openingAsOfDate ? ` through ${openingAsOfDate}` : ''}]`
          : '';

      await appendAudit(
        'FLOCK_CREATE',
        'flock',
        flock.id,
        `Created flock ${flock.flockNumber} in ${shed.name} (${flock.initialBirdCount} ${flock.breed} birds, placed ${flock.placementDate}).${lumpSumNote}`,
        null,
        flock as unknown as Record<string, unknown>
      );

      return { ok: true, flock };
    },
    [sheds, flocks, settings.feedBagWeightKg, isFirebaseLive, appendAudit]
  );

  const closeFlock = useCallback(
    async (flockId: string, closureDate: string, reason?: string) => {
      const target = flocks.find((f) => f.id === flockId);
      if (!target) return;
      const now = new Date().toISOString();
      const updated: Flock = {
        ...target,
        status: 'closed',
        closureDate: closureDate || getTodayIso(),
        notes: reason ? `${target.notes ? target.notes + ' | ' : ''}Closed: ${reason}` : target.notes,
        updatedAt: now,
      };
      setFlocks((prev) => prev.map((f) => (f.id === flockId ? updated : f)));

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await setDoc(doc(services.db, 'flocks', flockId), updated, { merge: true });
        } catch {
          setHasPendingWrites(true);
        }
      }

      await appendAudit(
        'FLOCK_CLOSE',
        'flock',
        flockId,
        `Closed flock ${target.flockNumber} on ${updated.closureDate}.${reason ? ` Reason: ${reason}` : ''}`,
        { status: target.status },
        { status: 'closed', closureDate: updated.closureDate }
      );
    },
    [flocks, isFirebaseLive, appendAudit]
  );

  const reopenFlock = useCallback(
    async (flockId: string, reason: string) => {
      const target = flocks.find((f) => f.id === flockId);
      if (!target) return;
      const now = new Date().toISOString();
      const updated: Flock = {
        ...target,
        status: 'active',
        closureDate: undefined,
        notes: `${target.notes ? target.notes + ' | ' : ''}Reopened: ${reason}`,
        updatedAt: now,
      };
      setFlocks((prev) => prev.map((f) => (f.id === flockId ? updated : f)));

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await setDoc(doc(services.db, 'flocks', flockId), updated);
        } catch {
          setHasPendingWrites(true);
        }
      }

      await appendAudit(
        'FLOCK_REOPEN',
        'flock',
        flockId,
        `Reopened flock ${target.flockNumber}. Reason: ${reason}`,
        { status: target.status, closureDate: target.closureDate },
        { status: 'active' }
      );
    },
    [flocks, isFirebaseLive, appendAudit]
  );

  const deleteFlock = useCallback(
    async (flockId: string, reason?: string) => {
      if (!isAdminMode) {
        throw new Error('Admin Mode is required to delete a flock.');
      }
      const target = flocks.find((f) => f.id === flockId);
      if (!target) return;

      const associatedLogs = logs.filter((l) => l.flockId === flockId);
      const remainingFlocks = flocks.filter((f) => f.id !== flockId);

      setFlocks(remainingFlocks);
      setLogs((prev) => prev.filter((l) => l.flockId !== flockId));

      if (selectedFlockId === flockId) {
        const nextFlock =
          remainingFlocks.find((f) => f.status === 'active') ?? remainingFlocks[0] ?? null;
        setSelectedFlockId(nextFlock ? nextFlock.id : '');
      }

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          const batch = writeBatch(services.db);
          batch.delete(doc(services.db, 'flocks', flockId));
          for (const l of associatedLogs) {
            batch.delete(doc(services.db, 'dailyLogs', l.id));
          }
          await batch.commit();
        } catch {
          setHasPendingWrites(true);
        }
      }

      const trimmedReason = reason?.trim();
      await appendAudit(
        'FLOCK_DELETED',
        'flock',
        flockId,
        `Deleted flock ${target.flockNumber} (${target.shedName}, ${associatedLogs.length} log(s) removed)${trimmedReason ? ` — Reason: ${trimmedReason}` : ''}`,
        {
          flockNumber: target.flockNumber,
          shedId: target.shedId,
          initialBirdCount: target.initialBirdCount,
          deletedLogsCount: associatedLogs.length,
        },
        trimmedReason ? { deleted: true, reason: trimmedReason } : { deleted: true }
      );
    },
    [isAdminMode, flocks, logs, selectedFlockId, isFirebaseLive, appendAudit]
  );

  const updateSettings = useCallback(
    async (partial: Partial<FarmSettings>) => {
      const prevSettings = settings;
      const nextSettings: FarmSettings = {
        ...settings,
        ...partial,
        mortalityLabels: {
          ...settings.mortalityLabels,
          ...(partial.mortalityLabels ?? {}),
        },
      };
      setSettings(nextSettings);

      const services = isFirebaseLive ? getFirebaseServices() : null;
      if (services?.auth.currentUser) {
        try {
          await setDoc(doc(services.db, 'settings', 'farm'), nextSettings, { merge: true });
        } catch {
          setHasPendingWrites(true);
        }
      }

      await appendAudit(
        'SETTINGS_UPDATE',
        'settings',
        'farm',
        `Updated farm settings (Bag weight: ${nextSettings.feedBagWeightKg} kg, Edit window: ${nextSettings.supervisorEditWindowHours}h).`,
        prevSettings as unknown as Record<string, unknown>,
        nextSettings as unknown as Record<string, unknown>
      );
    },
    [settings, isFirebaseLive, appendAudit]
  );

  const updateFirebaseConfig = useCallback((cfg: FirebaseWebConfig | null) => {
    if (cfg) {
      saveFirebaseConfig(cfg);
      setIsFirebaseLive(true);
    } else {
      clearFirebaseConfig();
      setIsFirebaseLive(false);
    }
  }, []);

  const resetDemoData = useCallback(() => {
    const empty = createEmptyState();
    setSheds(empty.sheds);
    setFlocks(empty.flocks);
    setLogs(empty.logs);
    setUsers(empty.users);
    setSettings(empty.settings);
    setAuditLogs(empty.auditLogs);
    setSelectedFlockId('');
  }, []);

  const value: FarmStoreContextValue = {
    currentUser,
    authLoading,
    googleAccessToken,
    setGoogleAccessToken,
    isAdminMode,
    isFirebaseLive,
    syncStatus,
    language,
    setLanguage,
    toggleLanguage,
    t,
    signInWithGoogle,
    signInDemoUser,
    updateDisplayName,
    signOut,
    unlockAdminMode,
    lockAdminMode,
    sheds,
    flocks,
    logs,
    users,
    settings,
    auditLogs,
    selectedFlockId,
    setSelectedFlockId,
    queuedLogs,
    pendingQueueCount,
    getComputedLogs,
    getFlockSummary,
    submitDailyLog,
    deleteDailyLog,
    permitUser,
    rejectQueuedLog,
    createFlock,
    closeFlock,
    reopenFlock,
    deleteFlock,
    updateSettings,
    updateFirebaseConfig,
    resetDemoData,
  };

  return React.createElement(FarmStoreContext.Provider, { value }, children);
};

export function useFarmStore(): FarmStoreContextValue {
  const ctx = useContext(FarmStoreContext);
  if (!ctx) {
    throw new Error('useFarmStore must be used inside a StoreProvider.');
  }
  return ctx;
}
