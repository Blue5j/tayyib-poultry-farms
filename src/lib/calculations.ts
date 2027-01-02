import type {
  AnomalyWarning,
  ComparisonPoint,
  ComputedDailyLog,
  DailyLog,
  DailyLogInput,
  Flock,
  FlockSummary,
  LogValidationResult,
  StreakInfo,
} from '../types';

const MS_PER_DAY = 86_400_000;

/**
 * Parse a YYYY-MM-DD date string into UTC midnight milliseconds.
 */
export function parseIsoDateUtc(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

/**
 * Format UTC milliseconds into YYYY-MM-DD.
 */
export function formatIsoDateUtc(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Return today's local date as YYYY-MM-DD.
 */
export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Add days to a YYYY-MM-DD string.
 */
export function addDaysIso(dateStr: string, days: number): string {
  return formatIsoDateUtc(parseIsoDateUtc(dateStr) + days * MS_PER_DAY);
}

/**
 * Round to a fixed number of decimal places cleanly without floating-point noise.
 */
export function roundTo(value: number, decimals = 3): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Compute flock age in days for a given date.
 * By default, placementDate = Day 1 (offset = 1).
 */
export function computeFlockAgeDay(
  placementDate: string,
  targetDate: string,
  placementIsDayOne = true
): number {
  const diffDays = Math.floor(
    (parseIsoDateUtc(targetDate) - parseIsoDateUtc(placementDate)) / MS_PER_DAY
  );
  return diffDays + (placementIsDayOne ? 1 : 0);
}

/**
 * Validate a daily log input before saving.
 * Distinguishes null (blank) from 0 (explicit zero), rejects negative values,
 * and flags mortality exceeding opening or initial birds.
 */
export function validateDailyLogInput(
  input: DailyLogInput,
  flock: Flock,
  existingLogs: DailyLog[],
  options: { allowPartialBags?: boolean; bagWeightKg?: number } = {}
): LogValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const allowPartialBags = options.allowPartialBags ?? true;

  if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    errors.push('Invalid date format (expected YYYY-MM-DD).');
  } else if (parseIsoDateUtc(input.date) < parseIsoDateUtc(flock.placementDate)) {
    errors.push(`Log date (${input.date}) cannot be before placement date (${flock.placementDate}).`);
  }

  if (!Number.isFinite(input.dayFeedBags) || input.dayFeedBags < 0) {
    errors.push('Day feed bags cannot be negative.');
  }
  if (!Number.isFinite(input.nightFeedBags) || input.nightFeedBags < 0) {
    errors.push('Night feed bags cannot be negative.');
  }

  if (!allowPartialBags) {
    if (!Number.isInteger(input.dayFeedBags) || !Number.isInteger(input.nightFeedBags)) {
      errors.push('Partial feed bags are disabled in Farm Settings.');
    }
  }

  if (input.dayMortality !== null) {
    if (!Number.isFinite(input.dayMortality) || input.dayMortality < 0) {
      errors.push('Day mortality cannot be negative.');
    } else if (!Number.isInteger(input.dayMortality)) {
      errors.push('Day mortality must be a whole number.');
    }
  }

  if (input.nightMortality !== null) {
    if (!Number.isFinite(input.nightMortality) || input.nightMortality < 0) {
      errors.push('Night mortality cannot be negative.');
    } else if (!Number.isInteger(input.nightMortality)) {
      errors.push('Night mortality must be a whole number.');
    }
  }

  const dayMort = input.dayMortality ?? 0;
  const nightMort = input.nightMortality ?? 0;
  const totalDayMort = dayMort + nightMort;

  // Compute cumulative mortality before this date (including any opening lump-sum mortality)
  const openingMort = Math.max(0, flock.openingMortality ?? 0);
  const priorMortality =
    openingMort +
    existingLogs
      .filter(
        (l) =>
          l.flockId === flock.id &&
          l.entryStatus !== 'rejected' &&
          l.date < input.date
      )
      .reduce((sum, l) => sum + (l.dayMortality ?? 0) + (l.nightMortality ?? 0), 0);

  const openingBirds = flock.initialBirdCount - priorMortality;

  if (totalDayMort > openingBirds) {
    warnings.push(
      `Mortality (${totalDayMort}) exceeds remaining birds (${Math.max(0, openingBirds)}) on ${input.date}.`
    );
  }

  if (priorMortality + totalDayMort > flock.initialBirdCount) {
    warnings.push(
      `Cumulative mortality (${priorMortality + totalDayMort}) exceeds initial bird count (${flock.initialBirdCount}).`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Pure, deterministic chronological calculation engine.
 * Daily log is the single source of truth: cumulative feed and cumulative mortality
 * are always recalculated from chronological logs so backdated edits automatically
 * ripple through all subsequent days.
 */
export function computeFlockLogs(
  flock: Flock,
  rawLogs: DailyLog[],
  options: {
    bagWeightKg?: number;
    placementIsDayOne?: boolean;
    includeQueued?: boolean;
  } = {}
): ComputedDailyLog[] {
  const bagWeightKg = options.bagWeightKg ?? flock.bagWeightKg ?? 50;
  const placementIsDayOne = options.placementIsDayOne ?? true;
  const includeQueued = options.includeQueued ?? true;

  const filtered = rawLogs
    .filter((log) => {
      if (log.flockId !== flock.id) return false;
      if (log.entryStatus === 'rejected') return false;
      if (!includeQueued && log.entryStatus === 'queued') return false;
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  let runningFeedBags = roundTo(Math.max(0, flock.openingFeedBags ?? 0), 3);
  let runningMortality = Math.max(0, Math.floor(flock.openingMortality ?? 0));

  return filtered.map((log) => {
    const warnings: string[] = [];

    const dayFeed = Number.isFinite(log.dayFeedBags) ? log.dayFeedBags : 0;
    const nightFeed = Number.isFinite(log.nightFeedBags) ? log.nightFeedBags : 0;
    if (dayFeed < 0 || nightFeed < 0) {
      warnings.push('Negative feed value detected.');
    }

    const dayMortVal = log.dayMortality !== null && Number.isFinite(log.dayMortality) ? log.dayMortality : 0;
    const nightMortVal = log.nightMortality !== null && Number.isFinite(log.nightMortality) ? log.nightMortality : 0;
    if (dayMortVal < 0 || nightMortVal < 0) {
      warnings.push('Negative mortality value detected.');
    }

    const dailyFeedBags = roundTo(dayFeed + nightFeed, 3);
    runningFeedBags = roundTo(runningFeedBags + dailyFeedBags, 3);

    const dailyFeedKg = roundTo(dailyFeedBags * bagWeightKg, 2);
    const cumulativeFeedKg = roundTo(runningFeedBags * bagWeightKg, 2);

    const openingBirds = flock.initialBirdCount - runningMortality;
    const dailyMortality24h = dayMortVal + nightMortVal;
    if (dailyMortality24h > openingBirds) {
      warnings.push(`Mortality (${dailyMortality24h}) exceeds opening birds (${Math.max(0, openingBirds)}).`);
    }

    runningMortality += dailyMortality24h;
    if (runningMortality > flock.initialBirdCount) {
      warnings.push(
        `Cumulative mortality (${runningMortality}) exceeds initial bird count (${flock.initialBirdCount}).`
      );
    }

    const remainingBirds = flock.initialBirdCount - runningMortality;
    const dailyMortalityPct =
      flock.initialBirdCount > 0
        ? roundTo((dailyMortality24h / flock.initialBirdCount) * 100, 3)
        : 0;
    const cumulativeMortalityPct =
      flock.initialBirdCount > 0
        ? roundTo((runningMortality / flock.initialBirdCount) * 100, 3)
        : 0;
    const feedPerBirdKg =
      flock.initialBirdCount > 0
        ? roundTo(cumulativeFeedKg / flock.initialBirdCount, 4)
        : 0;

    const flockAgeDay = computeFlockAgeDay(flock.placementDate, log.date, placementIsDayOne);

    return {
      ...log,
      flockAgeDay,
      dailyFeedBags,
      cumulativeFeedBags: runningFeedBags,
      dailyFeedKg,
      cumulativeFeedKg,
      dayMortalityVal: dayMortVal,
      nightMortalityVal: nightMortVal,
      dailyMortality24h,
      cumulativeMortality: runningMortality,
      openingBirds,
      remainingBirds,
      dailyMortalityPct,
      cumulativeMortalityPct,
      feedPerBirdKg,
      warnings,
    };
  });
}

/**
 * Detect missing dates between placementDate and YESTERDAY (strictly past days < todayIso;
 * today is NEVER flagged as missing because the day is still in progress).
 * For closed flocks, caps at min(closureDate, yesterday).
 */
export function detectMissingDates(
  flock: Flock,
  logs: DailyLog[],
  todayIso: string = getTodayIso()
): string[] {
  const yesterdayIso = addDaysIso(todayIso, -1);
  const endDate =
    flock.status === 'closed' && flock.closureDate && flock.closureDate < yesterdayIso
      ? flock.closureDate
      : yesterdayIso;

  const startDate =
    flock.openingAsOfDate &&
    parseIsoDateUtc(flock.openingAsOfDate) >= parseIsoDateUtc(flock.placementDate)
      ? addDaysIso(flock.openingAsOfDate, 1)
      : flock.placementDate;

  const startMs = parseIsoDateUtc(startDate);
  const endMs = parseIsoDateUtc(endDate);
  if (endMs < startMs) return [];

  const loggedSet = new Set(
    logs
      .filter((l) => l.flockId === flock.id && l.entryStatus !== 'rejected')
      .map((l) => l.date)
  );

  const missing: string[] = [];
  for (let ms = startMs; ms <= endMs; ms += MS_PER_DAY) {
    const iso = formatIsoDateUtc(ms);
    if (!loggedSet.has(iso)) {
      missing.push(iso);
    }
  }
  return missing;
}

/**
 * Summarize a flock's current KPIs from its computed logs.
 */
export function computeFlockSummary(
  flock: Flock,
  rawLogs: DailyLog[],
  options: {
    bagWeightKg?: number;
    placementIsDayOne?: boolean;
    todayIso?: string;
    includeQueued?: boolean;
  } = {}
): FlockSummary {
  const todayIso = options.todayIso ?? getTodayIso();
  const placementIsDayOne = options.placementIsDayOne ?? true;
  const computed = computeFlockLogs(flock, rawLogs, options);
  const missingDates = detectMissingDates(flock, rawLogs, todayIso);

  const endDate =
    flock.status === 'closed' && flock.closureDate ? flock.closureDate : todayIso;
  const expectedDays = Math.max(
    1,
    computeFlockAgeDay(flock.placementDate, endDate, placementIsDayOne)
  );
  const loggedDays = computed.length;
  const dataCompletenessPct = roundTo(
    Math.min(100, (loggedDays / expectedDays) * 100),
    1
  );

  const latest = computed[computed.length - 1] ?? null;
  const bagWeightKg = options.bagWeightKg ?? flock.bagWeightKg ?? 50;
  const openingFeedBags = roundTo(Math.max(0, flock.openingFeedBags ?? 0), 3);
  const openingFeedKg = roundTo(openingFeedBags * bagWeightKg, 2);
  const openingMortality = Math.max(0, Math.floor(flock.openingMortality ?? 0));

  const cumulativeFeedBags = latest ? latest.cumulativeFeedBags : openingFeedBags;
  const cumulativeFeedKg = latest ? latest.cumulativeFeedKg : openingFeedKg;
  const cumulativeMortality = latest ? latest.cumulativeMortality : openingMortality;
  const remainingBirds = latest
    ? latest.remainingBirds
    : flock.initialBirdCount - openingMortality;
  const cumulativeMortalityPct = latest
    ? latest.cumulativeMortalityPct
    : flock.initialBirdCount > 0
    ? roundTo((openingMortality / flock.initialBirdCount) * 100, 3)
    : 0;
  const feedPerBirdKg = latest
    ? latest.feedPerBirdKg
    : flock.initialBirdCount > 0
    ? roundTo(openingFeedKg / flock.initialBirdCount, 4)
    : 0;

  return {
    flock,
    loggedDays,
    expectedDays,
    dataCompletenessPct,
    currentAgeDay: expectedDays,
    latestLogDate: latest ? latest.date : null,
    latestLoggedAgeDay: latest ? latest.flockAgeDay : 0,
    cumulativeFeedBags,
    cumulativeFeedKg,
    feedPerBirdKg,
    cumulativeMortality,
    cumulativeMortalityPct,
    remainingBirds,
    missingDates,
  };
}

/**
 * Build an age-based flock comparison dataset aligning Day 1, Day 2, ... across flocks
 * regardless of their calendar placement dates.
 */
export function buildAgeComparisonDataset(
  flocks: Flock[],
  allLogs: DailyLog[],
  options: {
    bagWeightKg?: number;
    placementIsDayOne?: boolean;
    includeQueued?: boolean;
  } = {}
): ComparisonPoint[] {
  const dayMap = new Map<number, ComparisonPoint>();

  for (const flock of flocks) {
    const computed = computeFlockLogs(flock, allLogs, {
      bagWeightKg: options.bagWeightKg ?? flock.bagWeightKg,
      placementIsDayOne: options.placementIsDayOne,
      includeQueued: options.includeQueued,
    });

    for (const row of computed) {
      if (row.flockAgeDay < 1) continue;
      let point = dayMap.get(row.flockAgeDay);
      if (!point) {
        point = { day: row.flockAgeDay, flocks: {} };
        dayMap.set(row.flockAgeDay, point);
      }
      point.flocks[flock.id] = {
        feedPerBirdKg: row.feedPerBirdKg,
        cumMortalityPct: row.cumulativeMortalityPct,
        dailyFeedBags: row.dailyFeedBags,
        cumFeedBags: row.cumulativeFeedBags,
        cumFeedKg: row.cumulativeFeedKg,
        remainingBirds: row.remainingBirds,
        dailyMortality24h: row.dailyMortality24h,
        cumMortality: row.cumulativeMortality,
        date: row.date,
      };
    }
  }

  return Array.from(dayMap.values()).sort((a, b) => a.day - b.day);
}

/**
 * Compute Duolingo-style logging streak across all non-rejected logs
 * (optionally filtered to a specific supervisor UID).
 * Full-Week Reset Rule: If >= 7 days have passed since the last log, streak resets to 0 (isReset = true).
 * Otherwise, every logged day in the active run (gaps < 7 days) grows the streak infinitely.
 */
export function computeLoggingStreak(
  logs: DailyLog[],
  todayIso: string = getTodayIso(),
  filterByUid?: string
): StreakInfo {
  const uniqueDates = Array.from(
    new Set(
      logs
        .filter(
          (l) =>
            l.entryStatus !== 'rejected' &&
            l.date <= todayIso &&
            (!filterByUid || l.submittedByUid === filterByUid)
        )
        .map((l) => l.date)
    )
  ).sort((a, b) => a.localeCompare(b));

  if (uniqueDates.length === 0) {
    return {
      currentStreak: 0,
      bestStreak: 0,
      lastLogDate: null,
      daysSinceLastLog: null,
      isReset: false,
      tier: 0,
      tierNameEn: 'Ready to Start',
      tierNameUr: 'آغاز کے لیے تیار',
      daysUntilReset: null,
      loggedDates: [],
    };
  }

  // Calculate best streak across all history (a gap >= 7 days breaks a run)
  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const gap = Math.floor(
      (parseIsoDateUtc(uniqueDates[i]) - parseIsoDateUtc(uniqueDates[i - 1])) / MS_PER_DAY
    );
    if (gap < 7) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 1;
    }
  }

  const lastLogDate = uniqueDates[uniqueDates.length - 1];
  const daysSinceLastLog = Math.max(
    0,
    Math.floor((parseIsoDateUtc(todayIso) - parseIsoDateUtc(lastLogDate)) / MS_PER_DAY)
  );

  // Full-Week Reset Rule
  if (daysSinceLastLog >= 7) {
    return {
      currentStreak: 0,
      bestStreak,
      lastLogDate,
      daysSinceLastLog,
      isReset: true,
      tier: 0,
      tierNameEn: 'Streak Reset',
      tierNameUr: 'سلسلہ ٹوٹ گیا',
      daysUntilReset: 0,
      loggedDates: uniqueDates,
    };
  }

  // Count active streak backwards from lastLogDate (breaking only on gap >= 7 days)
  let currentStreak = 1;
  for (let i = uniqueDates.length - 1; i > 0; i--) {
    const gap = Math.floor(
      (parseIsoDateUtc(uniqueDates[i]) - parseIsoDateUtc(uniqueDates[i - 1])) / MS_PER_DAY
    );
    if (gap < 7) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  if (currentStreak > bestStreak) bestStreak = currentStreak;
  const daysUntilReset = Math.max(0, 7 - daysSinceLastLog);

  let tier = 1;
  let tierNameEn = 'Fresh Hatch';
  let tierNameUr = 'نیا آغاز';
  if (currentStreak >= 30) {
    tier = 5;
    tierNameEn = 'Royal Farm Champion';
    tierNameUr = 'شاہی فارم چیمپئن';
  } else if (currentStreak >= 14) {
    tier = 4;
    tierNameEn = 'Golden Flock Master';
    tierNameUr = 'گولڈن فلاک ماسٹر';
  } else if (currentStreak >= 7) {
    tier = 3;
    tierNameEn = 'Weekly Star Logger';
    tierNameUr = 'ہفتہ وار اسٹار لاگر';
  } else if (currentStreak >= 3) {
    tier = 2;
    tierNameEn = 'Rising Streak';
    tierNameUr = 'بڑھتا ہوا سلسلہ';
  }

  return {
    currentStreak,
    bestStreak,
    lastLogDate,
    daysSinceLastLog,
    isReset: false,
    tier,
    tierNameEn,
    tierNameUr,
    daysUntilReset,
    loggedDates: uniqueDates,
  };
}

/**
 * Detect potential typo spikes (3x+ recent average) in feed bags or mortality
 * before saving a daily log.
 */
export function detectLogAnomalies(
  input: DailyLogInput,
  flock: Flock,
  existingLogs: DailyLog[]
): AnomalyWarning[] {
  const warnings: AnomalyWarning[] = [];

  const recentLogs = existingLogs
    .filter(
      (l) =>
        l.flockId === flock.id &&
        l.entryStatus !== 'rejected' &&
        l.date !== input.date
    )
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);

  const recentFeedAvg =
    recentLogs.length > 0
      ? recentLogs.reduce((s, l) => s + (l.dayFeedBags || 0) + (l.nightFeedBags || 0), 0) /
        recentLogs.length
      : 0;

  const recentMortAvg =
    recentLogs.length > 0
      ? recentLogs.reduce((s, l) => s + (l.dayMortality ?? 0) + (l.nightMortality ?? 0), 0) /
        recentLogs.length
      : 0;

  const enteredFeed = roundTo((input.dayFeedBags || 0) + (input.nightFeedBags || 0), 3);
  if (enteredFeed > 0) {
    if (recentLogs.length > 0 && recentFeedAvg > 0 && enteredFeed >= recentFeedAvg * 3) {
      warnings.push({
        field: 'feed',
        enteredValue: enteredFeed,
        recentAverage: roundTo(recentFeedAvg, 2),
        multiplier: roundTo(enteredFeed / recentFeedAvg, 1),
        unit: 'bags',
      });
    } else if (recentLogs.length === 0 && enteredFeed >= 200) {
      warnings.push({
        field: 'feed',
        enteredValue: enteredFeed,
        recentAverage: 0,
        multiplier: roundTo(enteredFeed / 50, 1),
        unit: 'bags',
      });
    }
  }

  const enteredMort = (input.dayMortality ?? 0) + (input.nightMortality ?? 0);
  if (enteredMort > 0) {
    if (recentLogs.length > 0 && recentMortAvg >= 1 && enteredMort >= recentMortAvg * 3) {
      warnings.push({
        field: 'mortality',
        enteredValue: enteredMort,
        recentAverage: roundTo(recentMortAvg, 2),
        multiplier: roundTo(enteredMort / recentMortAvg, 1),
        unit: 'birds',
      });
    } else if (
      (recentLogs.length === 0 || recentMortAvg < 1) &&
      enteredMort >= Math.max(15, flock.initialBirdCount * 0.03)
    ) {
      warnings.push({
        field: 'mortality',
        enteredValue: enteredMort,
        recentAverage: roundTo(recentMortAvg, 2),
        multiplier:
          recentMortAvg > 0
            ? roundTo(enteredMort / recentMortAvg, 1)
            : roundTo((enteredMort / Math.max(1, flock.initialBirdCount)) * 100, 1),
        unit: 'birds',
      });
    }
  }

  return warnings;
}
