import type {
  AuditLog,
  DailyLog,
  Farm,
  FarmSettings,
  Flock,
  Shed,
  UserProfile,
} from '../types';
import { addDaysIso, getTodayIso } from './calculations';

export const DEFAULT_FARM: Farm = {
  id: 'tayyib-vehari',
  name: 'Tayyib Poultry Farms',
  nameUr: 'طیب پولٹری فارمز',
  location: 'Vehari, Punjab, Pakistan',
  locationUr: 'وہاڑی، پنجاب، پاکستان',
};

export const DEFAULT_SETTINGS: FarmSettings = {
  farmName: 'Tayyib Poultry Farms',
  farmNameUr: 'طیب پولٹری فارمز',
  location: 'Vehari, Punjab, Pakistan',
  locationUr: 'وہاڑی، پنجاب، پاکستان',
  feedBagWeightKg: 50,
  supervisorEditWindowHours: 24,
  allowPartialBags: true,
  placementIsDayOne: true,
  mortalityLabels: {
    col1En: 'Day Mort.',
    col1Ur: 'دن اموات',
    col2En: 'Night Mort.',
    col2Ur: 'رات اموات',
    col3En: '24h Mort.',
    col3Ur: '24 گھنٹے اموات',
    col4En: 'Cum. Mort.',
    col4Ur: 'کل اموات',
  },
};

export const SAMPLE_SHEDS: Shed[] = [
  {
    id: 'shed-1',
    farmId: DEFAULT_FARM.id,
    name: 'Shed 1',
    nameUr: 'شیڈ 1',
    capacity: 12000,
    active: true,
  },
  {
    id: 'shed-2',
    farmId: DEFAULT_FARM.id,
    name: 'Shed 2',
    nameUr: 'شیڈ 2',
    capacity: 10000,
    active: true,
  },
];

export const SAMPLE_USERS: UserProfile[] = [
  {
    uid: 'user-numan',
    displayName: 'Numan (Owner / Admin)',
    email: 'numan@tayyibpoultry.pk',
    role: 'Manager',
    permitted: true,
    permittedAt: '2026-01-01T06:00:00.000Z',
    permittedBy: 'system',
    isAdmin: true,
    createdAt: '2026-01-01T06:00:00.000Z',
    lastSeenAt: new Date().toISOString(),
  },
  {
    uid: 'user-ashraf',
    displayName: 'Ashraf (Shed Supervisor)',
    email: 'ashraf@tayyibpoultry.pk',
    role: 'Supervisor',
    permitted: true,
    permittedAt: '2026-01-02T06:00:00.000Z',
    permittedBy: 'user-numan',
    isAdmin: false,
    createdAt: '2026-01-02T06:00:00.000Z',
    lastSeenAt: new Date().toISOString(),
  },
];

/**
 * Generate realistic Tayyib Poultry Farms seed data matching SRS Section 19:
 * - FLK-2026-04 (Active, Shed 1, 10,000 Ross 308 birds, 8 logged days):
 *   Day 1 = 1+2 = 3 bags (150 kg), Day 2 = 2+2 = 4 bags -> cum 7 bags (350 kg)
 *   Total across 8 logged days = EXACTLY 68 bags (3,400 kg) and 71 cumulative mortality.
 * - FLK-2026-02 (Closed, Shed 1, 10,000 Ross 308 birds)
 * - FLK-2026-01 (Closed, Shed 2, 9,500 Cobb 500 birds)
 */
export function buildSampleData(todayIso: string = getTodayIso()): {
  sheds: Shed[];
  flocks: Flock[];
  logs: DailyLog[];
  users: UserProfile[];
  auditLogs: AuditLog[];
} {
  // Place FLK-2026-04 8 days ago so Days 1..8 are logged up to yesterday and today (Day 9) is ready to log
  const activePlacement = addDaysIso(todayIso, -8);

  const flocks: Flock[] = [
    {
      id: 'flk-2026-04',
      flockNumber: 'FLK-2026-04',
      shedId: 'shed-1',
      shedName: 'Shed 1',
      placementDate: activePlacement,
      initialBirdCount: 10000,
      breed: 'Ross 308',
      docSupplier: 'Sadiq Poultry Breeders',
      supervisorName: 'Ashraf',
      status: 'active',
      bagWeightKg: 50,
      notes: 'Active spring broiler batch in Shed 1',
      createdAt: `${activePlacement}T06:00:00.000Z`,
      updatedAt: `${addDaysIso(activePlacement, 7)}T19:00:00.000Z`,
    },
    {
      id: 'flk-2026-02',
      flockNumber: 'FLK-2026-02',
      shedId: 'shed-1',
      shedName: 'Shed 1',
      placementDate: '2026-01-10',
      closureDate: '2026-01-19',
      initialBirdCount: 10000,
      breed: 'Ross 308',
      docSupplier: 'Sadiq Poultry Breeders',
      supervisorName: 'Ashraf',
      status: 'closed',
      bagWeightKg: 50,
      notes: 'Winter batch — strong FCR and low mortality',
      createdAt: '2026-01-10T06:00:00.000Z',
      updatedAt: '2026-01-19T19:00:00.000Z',
    },
    {
      id: 'flk-2026-01',
      flockNumber: 'FLK-2026-01',
      shedId: 'shed-2',
      shedName: 'Shed 2',
      placementDate: '2025-11-15',
      closureDate: '2025-11-24',
      initialBirdCount: 9500,
      breed: 'Cobb 500',
      docSupplier: 'Big Bird Hatcheries',
      supervisorName: 'Ashraf',
      status: 'closed',
      bagWeightKg: 50,
      notes: 'Late autumn batch — mild respiratory dip on Day 5',
      createdAt: '2025-11-15T06:00:00.000Z',
      updatedAt: '2025-11-24T19:00:00.000Z',
    },
  ];

  // FLK-2026-04: 8 logged days -> Feed = 3+4+6+8+10+11+12+14 = 68 bags (3,400 kg); Mortality = 14+12+9+8+9+7+7+5 = 71 birds
  const activeRows: Array<{
    offset: number;
    dayFeed: number;
    nightFeed: number;
    dayMort: number;
    nightMort: number;
    tags: DailyLog['healthTags'];
    remarks: string;
  }> = [
    {
      offset: 0,
      dayFeed: 1,
      nightFeed: 2,
      dayMort: 8,
      nightMort: 6,
      tags: ['normal'],
      remarks: 'چوزے شیڈ میں پہنچ گئے، بروڈنگ درجہ حرارت 33°C مکمل',
    },
    {
      offset: 1,
      dayFeed: 2,
      nightFeed: 2,
      dayMort: 7,
      nightMort: 5,
      tags: ['normal'],
      remarks: 'پانی اور فیڈ کی کھپت معمول کے مطابق',
    },
    {
      offset: 2,
      dayFeed: 3,
      nightFeed: 3,
      dayMort: 5,
      nightMort: 4,
      tags: ['normal'],
      remarks: 'بچھالی خشک، چوزے متحرک ہیں',
    },
    {
      offset: 3,
      dayFeed: 4,
      nightFeed: 4,
      dayMort: 4,
      nightMort: 4,
      tags: ['vaccine'],
      remarks: 'این ڈی آئی بی (ND+IB) ویکسین پانی میں پلائی گئی',
    },
    {
      offset: 4,
      dayFeed: 5,
      nightFeed: 5,
      dayMort: 5,
      nightMort: 4,
      tags: ['illness', 'medicine'],
      remarks: 'ہلکی سانس کی تکلیف دیکھی گئی، ڈاکٹر کے مشورے سے دوائی شروع',
    },
    {
      offset: 5,
      dayFeed: 5,
      nightFeed: 6,
      dayMort: 4,
      nightMort: 3,
      tags: ['medicine'],
      remarks: 'دوائی جاری، چوزوں کی حالت میں بہتری آ رہی ہے',
    },
    {
      offset: 6,
      dayFeed: 6,
      nightFeed: 6,
      dayMort: 4,
      nightMort: 3,
      tags: ['weather'],
      remarks: 'رات کو تیز ہوا اور گرد، پردے بند رکھے گئے',
    },
    {
      offset: 7,
      dayFeed: 7,
      nightFeed: 7,
      dayMort: 3,
      nightMort: 2,
      tags: ['normal'],
      remarks: 'مکمل بحالی، فیڈ کی کھپت بہترین جا رہی ہے',
    },
  ];

  // FLK-2026-02: 10 logged days (strong baseline)
  const flk2Rows: Array<[number, number, number, number, DailyLog['healthTags'], string]> = [
    [1.5, 2, 6, 5, ['normal'], 'چوزوں کی آمد، بروڈنگ نارمل'],
    [2, 2.5, 5, 4, ['normal'], 'معمول کے مطابق'],
    [3, 3.5, 4, 4, ['normal'], ''],
    [4, 4.5, 4, 3, ['vaccine'], 'ND+IB ویکسین مکمل'],
    [5, 5.5, 3, 3, ['normal'], 'وزن میں اچھا اضافہ'],
    [6, 6, 3, 2, ['normal'], ''],
    [6.5, 6.5, 3, 2, ['normal'], ''],
    [7, 7.5, 2, 2, ['normal'], 'بہترین کارکردگی'],
    [8, 8, 2, 2, ['normal'], ''],
    [8.5, 9, 2, 1, ['normal'], 'شیڈ صفائی مکمل'],
  ];

  // FLK-2026-01: 10 logged days (Shed 2, 9,500 birds, slightly higher mortality)
  const flk1Rows: Array<[number, number, number, number, DailyLog['healthTags'], string]> = [
    [1, 2, 9, 7, ['normal'], 'چوزے شیڈ 2 میں رکھے گئے'],
    [2, 2, 8, 6, ['normal'], ''],
    [2.5, 3, 7, 5, ['weather'], 'سردی کی لہر، ہیٹر چلایا گیا'],
    [3.5, 3.5, 6, 5, ['vaccine'], 'ویکسین مکمل'],
    [4, 4.5, 9, 8, ['illness', 'medicine'], 'نزلہ اور کھانسی، اینٹی بائیوٹک شروع'],
    [4.5, 5, 7, 6, ['medicine'], 'دوائی جاری'],
    [5.5, 5.5, 5, 4, ['medicine'], 'بہتری شروع'],
    [6, 6.5, 4, 4, ['normal'], 'بحالی'],
    [7, 7, 4, 3, ['normal'], ''],
    [7.5, 8, 3, 3, ['normal'], ''],
  ];

  const logs: DailyLog[] = [];

  for (const r of activeRows) {
    const date = addDaysIso(activePlacement, r.offset);
    logs.push({
      id: `flk-2026-04_${date}`,
      flockId: 'flk-2026-04',
      shedId: 'shed-1',
      date,
      dayFeedBags: r.dayFeed,
      nightFeedBags: r.nightFeed,
      dayMortality: r.dayMort,
      nightMortality: r.nightMort,
      remarks: r.remarks,
      healthTags: r.tags,
      entryStatus: 'approved',
      isBackdated: false,
      isEdited: false,
      submittedByUid: 'user-ashraf',
      submittedByName: 'Ashraf (Shed Supervisor)',
      submittedByEmail: 'ashraf@tayyibpoultry.pk',
      createdAt: `${date}T18:30:00.000Z`,
      updatedAt: `${date}T18:30:00.000Z`,
      approvedByUid: 'user-numan',
      approvedAt: `${date}T18:30:00.000Z`,
    });
  }

  flk2Rows.forEach(([dayFeed, nightFeed, dayMort, nightMort, tags, remarks], idx) => {
    const date = addDaysIso('2026-01-10', idx);
    logs.push({
      id: `flk-2026-02_${date}`,
      flockId: 'flk-2026-02',
      shedId: 'shed-1',
      date,
      dayFeedBags: dayFeed,
      nightFeedBags: nightFeed,
      dayMortality: dayMort,
      nightMortality: nightMort,
      remarks,
      healthTags: tags,
      entryStatus: 'approved',
      isBackdated: false,
      isEdited: false,
      submittedByUid: 'user-ashraf',
      submittedByName: 'Ashraf (Shed Supervisor)',
      submittedByEmail: 'ashraf@tayyibpoultry.pk',
      createdAt: `${date}T18:30:00.000Z`,
      updatedAt: `${date}T18:30:00.000Z`,
      approvedByUid: 'user-numan',
      approvedAt: `${date}T18:30:00.000Z`,
    });
  });

  flk1Rows.forEach(([dayFeed, nightFeed, dayMort, nightMort, tags, remarks], idx) => {
    const date = addDaysIso('2025-11-15', idx);
    logs.push({
      id: `flk-2026-01_${date}`,
      flockId: 'flk-2026-01',
      shedId: 'shed-2',
      date,
      dayFeedBags: dayFeed,
      nightFeedBags: nightFeed,
      dayMortality: dayMort,
      nightMortality: nightMort,
      remarks,
      healthTags: tags,
      entryStatus: 'approved',
      isBackdated: false,
      isEdited: false,
      submittedByUid: 'user-ashraf',
      submittedByName: 'Ashraf (Shed Supervisor)',
      submittedByEmail: 'ashraf@tayyibpoultry.pk',
      createdAt: `${date}T18:30:00.000Z`,
      updatedAt: `${date}T18:30:00.000Z`,
      approvedByUid: 'user-numan',
      approvedAt: `${date}T18:30:00.000Z`,
    });
  });

  const auditLogs: AuditLog[] = [
    {
      id: 'audit-seed-1',
      action: 'FLOCK_CREATE',
      entityType: 'flock',
      entityId: 'flk-2026-04',
      actorUid: 'user-numan',
      actorName: 'Numan (Owner / Admin)',
      timestamp: `${activePlacement}T06:00:00.000Z`,
      summary: 'Created active flock FLK-2026-04 in Shed 1 (10,000 Ross 308 birds).',
      previousValue: null,
      newValue: { flockNumber: 'FLK-2026-04', initialBirdCount: 10000, shedId: 'shed-1' },
    },
    {
      id: 'audit-seed-2',
      action: 'USER_PERMIT',
      entityType: 'user',
      entityId: 'user-ashraf',
      actorUid: 'user-numan',
      actorName: 'Numan (Owner / Admin)',
      timestamp: '2026-01-02T06:00:00.000Z',
      summary: 'Permanently permitted Ashraf (Shed Supervisor) for direct daily logging.',
      previousValue: { permitted: false },
      newValue: { permitted: true },
    },
  ];

  return {
    sheds: SAMPLE_SHEDS,
    flocks,
    logs,
    users: SAMPLE_USERS,
    auditLogs,
  };
}
