export type Language = 'en' | 'ur';
export type UnitDisplay = 'bags' | 'kg' | 'both';
export type SyncStatus = 'synced' | 'pending' | 'offline';
export type EntryStatus = 'approved' | 'queued' | 'rejected';
export type FlockStatus = 'active' | 'closed';
export type HealthTag =
  | 'normal'
  | 'illness'
  | 'medicine'
  | 'vaccine'
  | 'weather'
  | 'power'
  | 'supply'
  | 'other';
export type UserRole = 'Supervisor' | 'Manager' | 'Undefined';
export type TabId =
  | 'daily-log'
  | 'calendar'
  | 'register'
  | 'charts'
  | 'chat'
  | 'admin';

export type ChatAttachmentType =
  | 'log'
  | 'flock'
  | 'chart'
  | 'comparison'
  | 'day'
  | 'register';

export type ChatChartKind =
  | 'feed'
  | 'mortality'
  | 'survival'
  | 'feedPerBird'
  | 'cumMortalityPct'
  | 'dailyFeed'
  | 'cumFeed';

export interface ChatAttachment {
  type: ChatAttachmentType;
  label: string;
  flockId?: string;
  date?: string; // YYYY-MM-DD for 'log' | 'day'
  logId?: string; // for 'log'
  flockIds?: string[]; // for 'comparison'
  chartKind?: ChatChartKind;
}

export interface ChatMessage {
  id: string;
  text: string;
  senderUid: string;
  senderName: string;
  senderRole?: UserRole;
  senderPhotoURL?: string | null;
  createdAt: string; // ISO-8601 timestamp
  attachment?: ChatAttachment | null;
}

export interface MortalityColumnLabels {
  col1En: string;
  col1Ur: string;
  col2En: string;
  col2Ur: string;
  col3En: string;
  col3Ur: string;
  col4En: string;
  col4Ur: string;
}

export interface Farm {
  id: string;
  name: string;
  nameUr: string;
  location: string;
  locationUr: string;
}

export interface Shed {
  id: string;
  farmId: string;
  name: string;
  nameUr: string;
  capacity: number;
  active: boolean;
}

export interface Flock {
  id: string;
  flockNumber: string;
  shedId: string;
  shedName: string;
  placementDate: string; // YYYY-MM-DD
  closureDate?: string; // YYYY-MM-DD
  initialBirdCount: number;
  breed: string;
  docSupplier: string;
  supervisorName: string;
  status: FlockStatus;
  bagWeightKg: number;
  openingFeedBags?: number;
  openingMortality?: number;
  openingAsOfDate?: string; // YYYY-MM-DD up to which the lump sum covers
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyLog {
  id: string; // `${flockId}_${date}`
  flockId: string;
  shedId: string;
  date: string; // YYYY-MM-DD
  dayFeedBags: number;
  nightFeedBags: number;
  dayMortality: number | null; // null = blank/unentered; 0 = explicit zero
  nightMortality: number | null;
  remarks: string;
  healthTags: HealthTag[];
  entryStatus: EntryStatus;
  isBackdated: boolean;
  isEdited: boolean;
  submittedByUid: string;
  submittedByName: string;
  submittedByEmail: string;
  createdAt: string;
  updatedAt: string;
  approvedByUid?: string;
  approvedAt?: string;
}

export interface DailyLogInput {
  flockId: string;
  date: string; // YYYY-MM-DD
  dayFeedBags: number;
  nightFeedBags: number;
  dayMortality: number | null;
  nightMortality: number | null;
  remarks: string;
  healthTags: HealthTag[];
}

export interface ComputedDailyLog extends DailyLog {
  flockAgeDay: number;
  dailyFeedBags: number;
  cumulativeFeedBags: number;
  dailyFeedKg: number;
  cumulativeFeedKg: number;
  dayMortalityVal: number;
  nightMortalityVal: number;
  dailyMortality24h: number;
  cumulativeMortality: number;
  openingBirds: number;
  remainingBirds: number;
  dailyMortalityPct: number;
  cumulativeMortalityPct: number;
  feedPerBirdKg: number;
  warnings: string[];
}

export interface FlockSummary {
  flock: Flock;
  loggedDays: number;
  expectedDays: number;
  dataCompletenessPct: number;
  currentAgeDay: number;
  latestLogDate: string | null;
  latestLoggedAgeDay: number;
  cumulativeFeedBags: number;
  cumulativeFeedKg: number;
  feedPerBirdKg: number;
  cumulativeMortality: number;
  cumulativeMortalityPct: number;
  remainingBirds: number;
  missingDates: string[];
}

export interface ComparisonFlockMetrics {
  feedPerBirdKg: number;
  cumMortalityPct: number;
  dailyFeedBags: number;
  cumFeedBags: number;
  cumFeedKg: number;
  remainingBirds: number;
  dailyMortality24h: number;
  cumMortality: number;
  date: string;
}

export interface ComparisonPoint {
  day: number;
  flocks: Record<string, ComparisonFlockMetrics>;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  photoURL?: string;
  permitted: boolean;
  permittedAt?: string;
  permittedBy?: string;
  isAdmin?: boolean;
  createdAt: string;
  lastSeenAt: string;
  chatLastReadAt?: string;
}

export interface FarmSettings {
  farmName: string;
  farmNameUr: string;
  location: string;
  locationUr: string;
  feedBagWeightKg: number;
  supervisorEditWindowHours: number;
  allowPartialBags: boolean;
  placementIsDayOne: boolean;
  mortalityLabels: MortalityColumnLabels;
  fcmVapidKey?: string;
}

export type AuditAction =
  | 'LOG_CREATE'
  | 'LOG_EDIT'
  | 'LOG_BACKDATE'
  | 'LOG_DELETED'
  | 'USER_PERMIT'
  | 'USER_REJECT'
  | 'FLOCK_CREATE'
  | 'FLOCK_CLOSE'
  | 'FLOCK_REOPEN'
  | 'FLOCK_DELETED'
  | 'SETTINGS_UPDATE';

export interface AuditLog {
  id: string;
  action: AuditAction;
  entityType: 'dailyLog' | 'user' | 'flock' | 'settings';
  entityId: string;
  actorUid: string;
  actorName: string;
  timestamp: string;
  summary: string;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
}

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export interface LogValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface StreakInfo {
  currentStreak: number;
  bestStreak: number;
  lastLogDate: string | null;
  daysSinceLastLog: number | null;
  isReset: boolean;
  tier: number;
  tierNameEn: string;
  tierNameUr: string;
  daysUntilReset: number | null;
  loggedDates: string[];
}

export interface AnomalyWarning {
  field: 'feed' | 'mortality';
  enteredValue: number;
  recentAverage: number;
  multiplier: number;
  unit: string;
}
