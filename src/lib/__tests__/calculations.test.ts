import { describe, expect, it } from 'vitest';
import type { DailyLog, DailyLogInput, Flock } from '../../types';
import {
  addDaysIso,
  buildAgeComparisonDataset,
  computeFlockAgeDay,
  computeFlockLogs,
  computeFlockSummary,
  computeLoggingStreak,
  detectLogAnomalies,
  detectMissingDates,
  validateDailyLogInput,
} from '../calculations';
import { buildSampleData, DEFAULT_SETTINGS } from '../sampleData';
import {
  buildFullFlockReportExportData,
  buildManagementWhatsAppDigest,
  buildSingleChartExportData,
  buildSingleLogExportData,
  exportToGoogleSheets,
} from '../exports';
import {
  APP_VERSION,
  CHANGELOG,
  getLatestRelease,
  hasUnseenUpdate,
  LAST_SEEN_VERSION_KEY,
  markCurrentVersionSeen,
} from '../changelog';

function makeFlock(overrides: Partial<Flock> = {}): Flock {
  return {
    id: 'flk-test',
    flockNumber: 'FLK-TEST-01',
    shedId: 'shed-1',
    shedName: 'Shed 1',
    placementDate: '2026-03-01',
    initialBirdCount: 10000,
    breed: 'Ross 308',
    docSupplier: 'Sadiq Poultry Breeders',
    supervisorName: 'Ashraf',
    status: 'active',
    bagWeightKg: 50,
    createdAt: '2026-03-01T06:00:00.000Z',
    updatedAt: '2026-03-01T06:00:00.000Z',
    ...overrides,
  };
}

function makeLog(overrides: Partial<DailyLog> & { flockId: string; date: string }): DailyLog {
  return {
    id: `${overrides.flockId}_${overrides.date}`,
    shedId: 'shed-1',
    dayFeedBags: 0,
    nightFeedBags: 0,
    dayMortality: 0,
    nightMortality: 0,
    remarks: '',
    healthTags: ['normal'],
    entryStatus: 'approved',
    isBackdated: false,
    isEdited: false,
    submittedByUid: 'user-ashraf',
    submittedByName: 'Ashraf',
    submittedByEmail: 'ashraf@tayyibpoultry.pk',
    createdAt: `${overrides.date}T18:00:00.000Z`,
    updatedAt: `${overrides.date}T18:00:00.000Z`,
    ...overrides,
  };
}

describe('SRS Section 19 — Feed & Register Calculations', () => {
  it('Feed Calculation Test: Day 1 (1+2=3 bags / 150 kg) and Day 2 (+4 bags -> Cum 7 bags / 350 kg)', () => {
    const flock = makeFlock({ placementDate: '2026-03-01', bagWeightKg: 50 });
    const logs: DailyLog[] = [
      makeLog({ flockId: flock.id, date: '2026-03-01', dayFeedBags: 1, nightFeedBags: 2 }),
      makeLog({ flockId: flock.id, date: '2026-03-02', dayFeedBags: 2, nightFeedBags: 2 }),
    ];

    const computed = computeFlockLogs(flock, logs);
    expect(computed).toHaveLength(2);

    // Day 1
    expect(computed[0].flockAgeDay).toBe(1);
    expect(computed[0].dailyFeedBags).toBe(3);
    expect(computed[0].dailyFeedKg).toBe(150);
    expect(computed[0].cumulativeFeedBags).toBe(3);
    expect(computed[0].cumulativeFeedKg).toBe(150);

    // Day 2
    expect(computed[1].flockAgeDay).toBe(2);
    expect(computed[1].dailyFeedBags).toBe(4);
    expect(computed[1].dailyFeedKg).toBe(200);
    expect(computed[1].cumulativeFeedBags).toBe(7);
    expect(computed[1].cumulativeFeedKg).toBe(350);
  });

  it('8-Day Sample Register Test: Cumulative feed ends at EXACTLY 68 bags / 3,400 kg', () => {
    const todayIso = '2026-03-20';
    const sample = buildSampleData(todayIso);
    const activeFlock = sample.flocks.find((f) => f.id === 'flk-2026-04');
    expect(activeFlock).toBeDefined();

    const computed = computeFlockLogs(activeFlock!, sample.logs);
    expect(computed).toHaveLength(8);

    // Day 1 and Day 2 match SRS sample
    expect(computed[0].dailyFeedBags).toBe(3);
    expect(computed[0].cumulativeFeedBags).toBe(3);
    expect(computed[0].cumulativeFeedKg).toBe(150);
    expect(computed[1].dailyFeedBags).toBe(4);
    expect(computed[1].cumulativeFeedBags).toBe(7);
    expect(computed[1].cumulativeFeedKg).toBe(350);

    // Day 8 cumulative feed is EXACTLY 68 bags / 3,400 kg
    const lastDay = computed[computed.length - 1];
    expect(lastDay.flockAgeDay).toBe(8);
    expect(lastDay.cumulativeFeedBags).toBe(68);
    expect(lastDay.cumulativeFeedKg).toBe(3400);
    expect(lastDay.cumulativeMortality).toBe(71);
    expect(lastDay.remainingBirds).toBe(9929);

    const summary = computeFlockSummary(activeFlock!, sample.logs, { todayIso });
    expect(summary.cumulativeFeedBags).toBe(68);
    expect(summary.cumulativeFeedKg).toBe(3400);
    expect(summary.cumulativeMortality).toBe(71);
    expect(summary.latestLoggedAgeDay).toBe(8);
  });

  it('Backdated Edit Recalculation Test: Editing Day 2 recalculates Day 3..Day 8 cumulative feed & mortality automatically', () => {
    const todayIso = '2026-03-20';
    const sample = buildSampleData(todayIso);
    const activeFlock = sample.flocks.find((f) => f.id === 'flk-2026-04')!;

    const before = computeFlockLogs(activeFlock, sample.logs);
    const day2Date = addDaysIso(activeFlock.placementDate, 1);

    // Edit Day 2: add +2.5 bags to dayFeedBags (so +2.5 bags / +125 kg) and +5 to dayMortality
    const editedLogs = sample.logs.map((log) => {
      if (log.flockId === activeFlock.id && log.date === day2Date) {
        return {
          ...log,
          dayFeedBags: log.dayFeedBags + 2.5,
          dayMortality: (log.dayMortality ?? 0) + 5,
          isEdited: true,
        };
      }
      return log;
    });

    const after = computeFlockLogs(activeFlock, editedLogs);
    expect(after).toHaveLength(8);

    // Day 1 unchanged
    expect(after[0].cumulativeFeedBags).toBe(before[0].cumulativeFeedBags);
    expect(after[0].cumulativeMortality).toBe(before[0].cumulativeMortality);

    // Day 2..Day 8 all shifted by +2.5 bags (+125 kg) and +5 mortality (-5 remaining birds)
    for (let i = 1; i < 8; i++) {
      expect(after[i].cumulativeFeedBags).toBeCloseTo(before[i].cumulativeFeedBags + 2.5, 3);
      expect(after[i].cumulativeFeedKg).toBeCloseTo(before[i].cumulativeFeedKg + 125, 2);
      expect(after[i].cumulativeMortality).toBe(before[i].cumulativeMortality + 5);
      expect(after[i].remainingBirds).toBe(before[i].remainingBirds - 5);
    }

    // Day 8 final values
    expect(after[7].cumulativeFeedBags).toBe(70.5);
    expect(after[7].cumulativeFeedKg).toBe(3525);
    expect(after[7].cumulativeMortality).toBe(76);
    expect(after[7].remainingBirds).toBe(9924);
  });

  it('Mortality Test: 4 columns preserved independently, negative values rejected, overflow flagged, zero vs blank distinguished', () => {
    const flock = makeFlock({ initialBirdCount: 100, placementDate: '2026-03-01' });

    // 1) 4 columns preserved independently & zero distinguished from blank (null)
    const logs: DailyLog[] = [
      makeLog({
        flockId: flock.id,
        date: '2026-03-01',
        dayMortality: 4,
        nightMortality: 6,
      }),
      makeLog({
        flockId: flock.id,
        date: '2026-03-02',
        dayMortality: 0, // explicit zero
        nightMortality: null, // blank / unentered
      }),
    ];

    const computed = computeFlockLogs(flock, logs);
    // Day 1: 4 columns (day=4, night=6, 24h=10, cum=10)
    expect(computed[0].dayMortality).toBe(4);
    expect(computed[0].nightMortality).toBe(6);
    expect(computed[0].dayMortalityVal).toBe(4);
    expect(computed[0].nightMortalityVal).toBe(6);
    expect(computed[0].dailyMortality24h).toBe(10);
    expect(computed[0].cumulativeMortality).toBe(10);
    expect(computed[0].remainingBirds).toBe(90);

    // Day 2: explicit 0 preserved as 0, blank preserved as null
    expect(computed[1].dayMortality).toBe(0);
    expect(computed[1].nightMortality).toBeNull();
    expect(computed[1].dayMortalityVal).toBe(0);
    expect(computed[1].nightMortalityVal).toBe(0);
    expect(computed[1].dailyMortality24h).toBe(0);
    expect(computed[1].cumulativeMortality).toBe(10);

    // 2) Negative values rejected by validateDailyLogInput
    const negativeInput: DailyLogInput = {
      flockId: flock.id,
      date: '2026-03-03',
      dayFeedBags: -1,
      nightFeedBags: 2,
      dayMortality: -3,
      nightMortality: -1,
      remarks: '',
      healthTags: ['normal'],
    };
    const negResult = validateDailyLogInput(negativeInput, flock, logs);
    expect(negResult.valid).toBe(false);
    expect(negResult.errors.some((e) => e.toLowerCase().includes('day feed'))).toBe(true);
    expect(negResult.errors.some((e) => e.toLowerCase().includes('day mortality'))).toBe(true);
    expect(negResult.errors.some((e) => e.toLowerCase().includes('night mortality'))).toBe(true);

    // 3) Mortality > remaining / initial birds flagged as warnings
    const overflowInput: DailyLogInput = {
      flockId: flock.id,
      date: '2026-03-03',
      dayFeedBags: 2,
      nightFeedBags: 2,
      dayMortality: 60,
      nightMortality: 40, // total 100 > 90 remaining, cumulative 110 > 100 initial
      remarks: '',
      healthTags: ['illness'],
    };
    const overflowResult = validateDailyLogInput(overflowInput, flock, logs);
    expect(overflowResult.valid).toBe(true); // warning flag, not hard error
    expect(overflowResult.warnings.length).toBeGreaterThanOrEqual(2);
    expect(overflowResult.warnings.some((w) => w.includes('exceeds remaining birds'))).toBe(true);
    expect(overflowResult.warnings.some((w) => w.includes('exceeds initial bird count'))).toBe(true);

    // Also flagged in computeFlockLogs warnings
    const computedOverflow = computeFlockLogs(flock, [
      ...logs,
      makeLog({
        flockId: flock.id,
        date: '2026-03-03',
        dayMortality: 60,
        nightMortality: 40,
      }),
    ]);
    expect(computedOverflow[2].warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('Age-Based Comparison Test: Two flocks placed on different calendar dates align accurately on Day 1..N with exact Feed / Bird (kg) and Cum. Mortality (%)', () => {
    const flockA = makeFlock({
      id: 'flk-a',
      flockNumber: 'FLK-A',
      placementDate: '2025-11-15',
      initialBirdCount: 10000,
      bagWeightKg: 50,
    });
    const flockB = makeFlock({
      id: 'flk-b',
      flockNumber: 'FLK-B',
      placementDate: '2026-02-01',
      initialBirdCount: 5000,
      bagWeightKg: 50,
    });

    const logs: DailyLog[] = [
      // Flock A: Day 1 (Nov 15) = 4 bags (200 kg), 10 mort; Day 2 (Nov 16) = 6 bags (cum 10 bags = 500 kg), 15 mort (cum 25)
      makeLog({ flockId: 'flk-a', date: '2025-11-15', dayFeedBags: 2, nightFeedBags: 2, dayMortality: 6, nightMortality: 4 }),
      makeLog({ flockId: 'flk-a', date: '2025-11-16', dayFeedBags: 3, nightFeedBags: 3, dayMortality: 8, nightMortality: 7 }),
      // Flock B: Day 1 (Feb 01) = 3 bags (150 kg), 10 mort; Day 2 (Feb 02) = 5 bags (cum 8 bags = 400 kg), 10 mort (cum 20)
      makeLog({ flockId: 'flk-b', date: '2026-02-01', dayFeedBags: 1, nightFeedBags: 2, dayMortality: 5, nightMortality: 5 }),
      makeLog({ flockId: 'flk-b', date: '2026-02-02', dayFeedBags: 2, nightFeedBags: 3, dayMortality: 5, nightMortality: 5 }),
    ];

    const points = buildAgeComparisonDataset([flockA, flockB], logs);
    expect(points).toHaveLength(2);

    // Day 1 aligned despite ~2.5 month calendar gap
    expect(points[0].day).toBe(1);
    expect(points[0].flocks['flk-a'].date).toBe('2025-11-15');
    expect(points[0].flocks['flk-b'].date).toBe('2026-02-01');
    // Flock A Day 1: 200 kg / 10,000 birds = 0.02 kg/bird; 10 / 10,000 = 0.1%
    expect(points[0].flocks['flk-a'].feedPerBirdKg).toBe(0.02);
    expect(points[0].flocks['flk-a'].cumMortalityPct).toBe(0.1);
    // Flock B Day 1: 150 kg / 5,000 birds = 0.03 kg/bird; 10 / 5,000 = 0.2%
    expect(points[0].flocks['flk-b'].feedPerBirdKg).toBe(0.03);
    expect(points[0].flocks['flk-b'].cumMortalityPct).toBe(0.2);

    // Day 2 aligned
    expect(points[1].day).toBe(2);
    // Flock A Day 2: 500 kg / 10,000 = 0.05 kg/bird; 25 / 10,000 = 0.25%
    expect(points[1].flocks['flk-a'].feedPerBirdKg).toBe(0.05);
    expect(points[1].flocks['flk-a'].cumMortalityPct).toBe(0.25);
    // Flock B Day 2: 400 kg / 5,000 = 0.08 kg/bird; 20 / 5,000 = 0.4%
    expect(points[1].flocks['flk-b'].feedPerBirdKg).toBe(0.08);
    expect(points[1].flocks['flk-b'].cumMortalityPct).toBe(0.4);
  });

  it('detectMissingDates and computeFlockAgeDay work accurately', () => {
    const flock = makeFlock({ placementDate: '2026-03-01' });
    expect(computeFlockAgeDay('2026-03-01', '2026-03-01', true)).toBe(1);
    expect(computeFlockAgeDay('2026-03-01', '2026-03-03', true)).toBe(3);

    const logs = [
      makeLog({ flockId: flock.id, date: '2026-03-01' }),
      makeLog({ flockId: flock.id, date: '2026-03-03' }),
    ];
    // Today (2026-03-04) is NEVER flagged as missing — only strictly past days (< todayIso)
    const missing = detectMissingDates(flock, logs, '2026-03-04');
    expect(missing).toEqual(['2026-03-02']);
    expect(missing).not.toContain('2026-03-04');
  });

  it('Per-Log Export Test: buildSingleLogExportData exports ANY historical (non-latest) log accurately', () => {
    const todayIso = '2026-03-20';
    const sample = buildSampleData(todayIso);
    const flock = sample.flocks.find((f) => f.id === 'flk-2026-04')!;
    const computed = computeFlockLogs(flock, sample.logs);
    // Pick Day 2 (historical, non-latest log)
    const day2 = computed[1];
    expect(day2.flockAgeDay).toBe(2);

    const exported = buildSingleLogExportData(flock, day2, DEFAULT_SETTINGS, 'en');
    expect(exported.title).toContain(flock.flockNumber);
    expect(exported.title).toContain(day2.date);
    expect(exported.headers.length).toBeGreaterThanOrEqual(8);
    expect(exported.rows).toHaveLength(1);
    const row = exported.rows[0];
    expect(row).toContain(day2.date);
    expect(row).toContain(day2.flockAgeDay);
    expect(row).toContain(day2.dailyFeedBags); // 4
    expect(row).toContain(day2.cumulativeFeedBags); // 7
    expect(row).toContain(day2.cumulativeFeedKg); // 350
    expect(row).toContain(day2.dailyMortality24h); // 12
    expect(row).toContain(day2.cumulativeMortality); // 26
  });

  it('Streak Engine Test: daily growth (1->2->3), full-week 7+ day reset (isReset: true), and escalating tiers (1, 3, 7, 14, 30+)', () => {
    const today = '2027-01-31';

    // Empty logs -> streak 0, not reset
    const empty = computeLoggingStreak([], today);
    expect(empty.currentStreak).toBe(0);
    expect(empty.isReset).toBe(false);
    expect(empty.tier).toBe(0);

    // 1 -> 2 -> 3 consecutive days
    const log1 = [makeLog({ flockId: 'f1', date: '2027-01-31' })];
    expect(computeLoggingStreak(log1, today).currentStreak).toBe(1);
    expect(computeLoggingStreak(log1, today).tier).toBe(1);

    const log2 = [
      makeLog({ flockId: 'f1', date: '2027-01-30' }),
      makeLog({ flockId: 'f1', date: '2027-01-31' }),
    ];
    expect(computeLoggingStreak(log2, today).currentStreak).toBe(2);
    expect(computeLoggingStreak(log2, today).tier).toBe(1);

    const log3 = [
      makeLog({ flockId: 'f1', date: '2027-01-29' }),
      ...log2,
    ];
    const s3 = computeLoggingStreak(log3, today);
    expect(s3.currentStreak).toBe(3);
    expect(s3.isReset).toBe(false);
    expect(s3.tier).toBe(2); // 3-6d
    expect(s3.daysUntilReset).toBe(7);

    // Full-week (7+ days) gap -> resets to 0 with isReset: true
    const staleLogs = [
      makeLog({ flockId: 'f1', date: '2027-01-22' }),
      makeLog({ flockId: 'f1', date: '2027-01-23' }),
      makeLog({ flockId: 'f1', date: '2027-01-24' }), // 7 days before 2027-01-31
    ];
    const resetInfo = computeLoggingStreak(staleLogs, today);
    expect(resetInfo.currentStreak).toBe(0);
    expect(resetInfo.isReset).toBe(true);
    expect(resetInfo.bestStreak).toBe(3);
    expect(resetInfo.tier).toBe(0);

    // Escalating tiers: 7 -> tier 3, 14 -> tier 4, 30 -> tier 5
    const makeConsecutive = (n: number) =>
      Array.from({ length: n }, (_, i) =>
        makeLog({ flockId: 'f1', date: addDaysIso(today, -(n - 1 - i)) })
      );
    expect(computeLoggingStreak(makeConsecutive(7), today).tier).toBe(3);
    expect(computeLoggingStreak(makeConsecutive(14), today).tier).toBe(4);
    expect(computeLoggingStreak(makeConsecutive(30), today).tier).toBe(5);
  });

  it('Typo / Anomaly Guard Test: catches 3x+ feed or mortality spikes and allows normal entries', () => {
    const flock = makeFlock({ id: 'flk-anom', placementDate: '2026-03-01', initialBirdCount: 10000 });
    const history: DailyLog[] = [
      makeLog({ flockId: flock.id, date: '2026-03-01', dayFeedBags: 5, nightFeedBags: 5, dayMortality: 4, nightMortality: 4 }), // 10 bags, 8 mort
      makeLog({ flockId: flock.id, date: '2026-03-02', dayFeedBags: 6, nightFeedBags: 6, dayMortality: 5, nightMortality: 5 }), // 12 bags, 10 mort
      makeLog({ flockId: flock.id, date: '2026-03-03', dayFeedBags: 6, nightFeedBags: 5, dayMortality: 4, nightMortality: 5 }), // 11 bags, 9 mort
    ];

    // Normal entry (12 bags, 10 mort) -> zero warnings
    const normalWarnings = detectLogAnomalies(
      {
        flockId: flock.id,
        date: '2026-03-04',
        dayFeedBags: 6,
        nightFeedBags: 6,
        dayMortality: 5,
        nightMortality: 5,
        remarks: '',
        healthTags: ['normal'],
      },
      flock,
      history
    );
    expect(normalWarnings).toHaveLength(0);

    // 3x+ typo spike (100 bags vs avg 11 bags, 50 mort vs avg 9 mort) -> flags both
    const spikeWarnings = detectLogAnomalies(
      {
        flockId: flock.id,
        date: '2026-03-04',
        dayFeedBags: 50,
        nightFeedBags: 50,
        dayMortality: 30,
        nightMortality: 20,
        remarks: '',
        healthTags: ['normal'],
      },
      flock,
      history
    );
    expect(spikeWarnings.some((w) => w.field === 'feed' && w.multiplier >= 3)).toBe(true);
    expect(spikeWarnings.some((w) => w.field === 'mortality' && w.multiplier >= 3)).toBe(true);
  });

  it('Management WhatsApp Digest Test: formats active flocks cleanly in EN and UR', () => {
    const todayIso = '2026-03-20';
    const sample = buildSampleData(todayIso);

    const enDigest = buildManagementWhatsAppDigest(
      sample.flocks,
      sample.logs,
      sample.sheds,
      DEFAULT_SETTINGS,
      'en'
    );
    expect(enDigest).toContain('Tayyib Poultry Farms');
    expect(enDigest).toContain('FLK-2026-04');
    expect(enDigest).toContain('68');
    expect(enDigest).toContain('9,929');

    const urDigest = buildManagementWhatsAppDigest(
      sample.flocks,
      sample.logs,
      sample.sheds,
      DEFAULT_SETTINGS,
      'ur'
    );
    expect(urDigest).toContain('طیب پولٹری فارمز');
    expect(urDigest).toContain('FLK-2026-04');
  });

  it('Opening Lump Sum Test: mid-cycle flock reflects prior feed/mortality before logs, adds digital logs on top, and skips covered missing dates', () => {
    const flock = makeFlock({
      id: 'flk-lump',
      flockNumber: 'FLK-LUMP-01',
      placementDate: '2026-12-20',
      initialBirdCount: 10000,
      bagWeightKg: 50,
      openingFeedBags: 40,
      openingMortality: 25,
      openingAsOfDate: '2026-12-28',
    });

    // 1. Before any digital logs exist
    const summaryBefore = computeFlockSummary(flock, [], { todayIso: '2026-12-30' });
    expect(summaryBefore.loggedDays).toBe(0);
    expect(summaryBefore.cumulativeFeedBags).toBe(40);
    expect(summaryBefore.cumulativeFeedKg).toBe(2000);
    expect(summaryBefore.cumulativeMortality).toBe(25);
    expect(summaryBefore.remainingBirds).toBe(9975);
    expect(summaryBefore.feedPerBirdKg).toBe(0.2);

    // detectMissingDates skips dates <= openingAsOfDate AND never includes todayIso (2026-12-30)
    const missingBefore = detectMissingDates(flock, [], '2026-12-30');
    expect(missingBefore).toEqual(['2026-12-29']);

    // 2. Logging first digital entry (5 bags, 3 mort) on 2026-12-29 adds cleanly on top
    const logs: DailyLog[] = [
      makeLog({
        flockId: flock.id,
        date: '2026-12-29',
        dayFeedBags: 2,
        nightFeedBags: 3,
        dayMortality: 2,
        nightMortality: 1,
      }),
    ];

    const computed = computeFlockLogs(flock, logs);
    expect(computed).toHaveLength(1);
    expect(computed[0].dailyFeedBags).toBe(5);
    expect(computed[0].cumulativeFeedBags).toBe(45);
    expect(computed[0].cumulativeFeedKg).toBe(2250);
    expect(computed[0].dailyMortality24h).toBe(3);
    expect(computed[0].cumulativeMortality).toBe(28);
    expect(computed[0].remainingBirds).toBe(9972);

    const summaryAfter = computeFlockSummary(flock, logs, { todayIso: '2026-12-30' });
    expect(summaryAfter.cumulativeFeedBags).toBe(45);
    expect(summaryAfter.cumulativeFeedKg).toBe(2250);
    expect(summaryAfter.cumulativeMortality).toBe(28);
    expect(summaryAfter.remainingBirds).toBe(9972);
    expect(summaryAfter.missingDates).toEqual([]);
  });

  it('Google Sheets Export Builders & Empty-Sheet Guard: produces non-empty rows + native addChart specs and rejects 0-row exports', async () => {
    const todayIso = '2026-03-20';
    const sample = buildSampleData(todayIso);
    const flock = sample.flocks.find((f) => f.id === 'flk-2026-04')!;
    const computed = computeFlockLogs(flock, sample.logs);
    const summary = computeFlockSummary(flock, sample.logs, { todayIso });

    // 1. buildSingleChartExportData produces non-empty rows + 1 native chart spec
    const chartExport = buildSingleChartExportData({
      title: 'FLK-2026-04 Feed Trend',
      metricLabel: 'Cumulative Feed (Bags)',
      xAxisLabel: 'Day',
      seriesLabels: ['Daily Feed (Bags)', 'Cumulative Feed (Bags)'],
      rows: computed.map((c) => [`Day ${c.flockAgeDay}`, c.dailyFeedBags, c.cumulativeFeedBags]),
      chartType: 'LINE',
    });
    expect(chartExport.rows.length).toBe(8);
    expect(chartExport.charts).toBeDefined();
    expect(chartExport.charts!.length).toBe(1);
    expect(chartExport.charts![0].chartType).toBe('LINE');

    // 2. buildFullFlockReportExportData produces 3 tabs + 2 native Google Sheets charts
    const fullReport = buildFullFlockReportExportData(flock, computed, summary, DEFAULT_SETTINGS, 'en');
    expect(fullReport.sheets).toBeDefined();
    expect(fullReport.sheets!.length).toBe(3);
    expect(fullReport.sheets!.every((s) => s.rows.length > 0)).toBe(true);
    expect(fullReport.charts).toBeDefined();
    expect(fullReport.charts!.length).toBe(2);

    // 3. exportToGoogleSheets rejects 0-row exports with a clear human-friendly minimum-logs message
    await expect(
      exportToGoogleSheets({
        payload: {
          title: 'Empty Export',
          sheetName: 'Daily Register',
          headers: ['Date', 'Feed'],
          rows: [],
        },
        accessToken: 'fake-token',
      })
    ).rejects.toThrow(/at least 1 daily log/i);
  });

  it('Semantic Changelog & Updates Bell Test: spans 0.0.0..APP_VERSION, hasUnseenUpdate starts true and flips false after markCurrentVersionSeen', () => {
    window.localStorage.removeItem(LAST_SEEN_VERSION_KEY);

    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(CHANGELOG[0].version).toBe(APP_VERSION);
    expect(CHANGELOG[CHANGELOG.length - 1].version).toBe('0.0.0');
    expect(CHANGELOG.some((r) => r.version === '1.0.0')).toBe(true);
    expect(getLatestRelease().version).toBe(APP_VERSION);

    expect(hasUnseenUpdate()).toBe(true);
    markCurrentVersionSeen();
    expect(window.localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe(APP_VERSION);
    expect(hasUnseenUpdate()).toBe(false);
  });
});
