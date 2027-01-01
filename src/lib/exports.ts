import * as XLSX from 'xlsx';
import type {
  ComparisonPoint,
  ComputedDailyLog,
  DailyLog,
  FarmSettings,
  Flock,
  FlockSummary,
  Language,
  Shed,
} from '../types';
import { computeFlockLogs, computeFlockSummary, getTodayIso, roundTo } from './calculations';
import { isFirebaseConfigured, requestGoogleSheetsAccessToken } from './firebase';
import { getHealthTagLabel } from './i18n';

export interface SheetExportPayload {
  title: string;
  sheetName?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export function buildRegisterExportData(
  flock: Flock,
  computedLogs: ComputedDailyLog[],
  settings: FarmSettings,
  lang: Language
): SheetExportPayload {
  const ml = settings.mortalityLabels;
  const headers =
    lang === 'ur'
      ? [
          'تاریخ',
          'دن',
          'دن فیڈ (بوریاں)',
          'رات فیڈ (بوریاں)',
          '24 گھنٹے فیڈ (بوریاں)',
          '24 گھنٹے فیڈ (کلو)',
          'کل فیڈ (بوریاں)',
          'کل فیڈ (کلو)',
          ml.col1Ur,
          ml.col2Ur,
          ml.col3Ur,
          ml.col4Ur,
          'باقی پرندے',
          'اموات %',
          'حالت / ٹیگز',
          'ریمارکس',
        ]
      : [
          'Date',
          'Day',
          'Day Feed (Bags)',
          'Night Feed (Bags)',
          '24h Feed (Bags)',
          '24h Feed (kg)',
          'Cum. Feed (Bags)',
          'Cum. Feed (kg)',
          ml.col1En,
          ml.col2En,
          ml.col3En,
          ml.col4En,
          'Remaining Birds',
          'Cum. Mort. (%)',
          'Health Tags',
          'Remarks',
        ];

  const rows = computedLogs.map((row) => [
    row.date,
    row.flockAgeDay,
    row.dayFeedBags,
    row.nightFeedBags,
    row.dailyFeedBags,
    row.dailyFeedKg,
    row.cumulativeFeedBags,
    row.cumulativeFeedKg,
    row.dayMortality === null ? '' : row.dayMortality,
    row.nightMortality === null ? '' : row.nightMortality,
    row.dailyMortality24h,
    row.cumulativeMortality,
    row.remainingBirds,
    row.cumulativeMortalityPct,
    row.healthTags.map((tg) => getHealthTagLabel(tg, lang)).join(', '),
    row.remarks,
  ]);

  return {
    title: `Tayyib Poultry Farms — ${flock.flockNumber} (${flock.shedName}) Register`,
    sheetName: flock.flockNumber.slice(0, 31),
    headers,
    rows,
  };
}

export function buildSingleLogExportData(
  flock: Flock,
  computedLog: ComputedDailyLog,
  settings: FarmSettings,
  lang: Language
): SheetExportPayload {
  const base = buildRegisterExportData(flock, [computedLog], settings, lang);
  return {
    title: `Tayyib Poultry Farms — ${flock.flockNumber} (${computedLog.date}, Day ${computedLog.flockAgeDay})`,
    sheetName: `${flock.flockNumber.slice(0, 18)}_${computedLog.date}`.slice(0, 31),
    headers: base.headers,
    rows: base.rows,
  };
}

export function buildComparisonExportData(
  summaries: FlockSummary[],
  _points: ComparisonPoint[],
  lang: Language
): SheetExportPayload {
  const headers =
    lang === 'ur'
      ? [
          'فلاک',
          'شیڈ',
          'حالت',
          'کل چوزے',
          'درج دن',
          'مکمل %',
          'کل فیڈ (بوریاں)',
          'کل فیڈ (کلو)',
          'فی پرندہ فیڈ (کلو)',
          'کل اموات',
          'اموات %',
          'باقی پرندے',
        ]
      : [
          'Flock',
          'Shed',
          'Status',
          'Birds Placed',
          'Logged Days',
          'Completeness (%)',
          'Cum. Feed (Bags)',
          'Cum. Feed (kg)',
          'Feed / Bird (kg)',
          'Cum. Mortality',
          'Mortality (%)',
          'Remaining Birds',
        ];

  const rows = summaries.map((s) => [
    s.flock.flockNumber,
    s.flock.shedName,
    s.flock.status,
    s.flock.initialBirdCount,
    s.loggedDays,
    s.dataCompletenessPct,
    s.cumulativeFeedBags,
    s.cumulativeFeedKg,
    s.feedPerBirdKg,
    s.cumulativeMortality,
    s.cumulativeMortalityPct,
    s.remainingBirds,
  ]);

  return {
    title: 'Tayyib Poultry Farms — Flock Comparison Summary',
    sheetName: 'Flock Comparison',
    headers,
    rows,
  };
}

/**
 * Direct Google Sheets export using Google Sheets API v4.
 * Uses the signed-in user's Google OAuth access token (or requests incremental OAuth popup).
 */
export async function exportToGoogleSheets(params: {
  payload: SheetExportPayload;
  accessToken: string | null;
  onTokenRefreshed?: (token: string) => void;
}): Promise<{ spreadsheetUrl: string; spreadsheetId: string }> {
  let token = params.accessToken;

  if (!token) {
    if (!isFirebaseConfigured()) {
      throw new Error(
        'Google Sheets export requires Firebase Google Sign-In. In local/demo mode, use Excel (.xlsx) or CSV export.'
      );
    }
    token = await requestGoogleSheetsAccessToken();
    params.onTokenRefreshed?.(token);
  }

  const createSheet = async (bearer: string) => {
    const rowData = [
      {
        values: params.payload.headers.map((h) => ({
          userEnteredValue: { stringValue: String(h) },
          userEnteredFormat: {
            textFormat: { bold: true },
            backgroundColor: { red: 0.94, green: 0.93, blue: 0.9 },
          },
        })),
      },
      ...params.payload.rows.map((r) => ({
        values: r.map((cell) =>
          typeof cell === 'number'
            ? { userEnteredValue: { numberValue: cell } }
            : { userEnteredValue: { stringValue: String(cell) } }
        ),
      })),
    ];

    return fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: { title: params.payload.title },
        sheets: [
          {
            properties: {
              title: params.payload.sheetName || 'Ledger',
              gridProperties: { frozenRowCount: 1 },
            },
            data: [{ startRow: 0, startColumn: 0, rowData }],
          },
        ],
      }),
    });
  };

  let res = await createSheet(token);
  if (res.status === 401 && isFirebaseConfigured()) {
    token = await requestGoogleSheetsAccessToken();
    params.onTokenRefreshed?.(token);
    res = await createSheet(token);
  }

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(
      `Google Sheets API error (${res.status}). Ensure Google Sheets API is enabled in your Google Cloud project. ${errBody.slice(0, 140)}`
    );
  }

  const json = (await res.json()) as { spreadsheetUrl: string; spreadsheetId: string };
  if (typeof window !== 'undefined' && json.spreadsheetUrl) {
    window.open(json.spreadsheetUrl, '_blank', 'noopener,noreferrer');
  }
  return {
    spreadsheetUrl: json.spreadsheetUrl,
    spreadsheetId: json.spreadsheetId,
  };
}

/**
 * Generate a crisp bilingual WhatsApp message for a single daily log.
 */
export function buildWhatsAppDailyText(
  flock: Flock,
  log: ComputedDailyLog,
  settings: FarmSettings,
  lang: Language
): string {
  const tags = log.healthTags.map((tg) => getHealthTagLabel(tg, lang)).join(', ');
  if (lang === 'ur') {
    return [
      `*${settings.farmNameUr} (${settings.locationUr})*`,
      `فلاک: ${flock.flockNumber} | ${flock.shedName}`,
      `تاریخ: ${log.date} (دن ${log.flockAgeDay})`,
      `فیڈ (24 گھنٹے): ${log.dailyFeedBags} بوریاں (${log.dailyFeedKg} کلو) [دن ${log.dayFeedBags} + رات ${log.nightFeedBags}]`,
      `کل فیڈ: ${log.cumulativeFeedBags} بوریاں (${log.cumulativeFeedKg} کلو)`,
      `اموات (24 گھنٹے): ${log.dailyMortality24h} | کل اموات: ${log.cumulativeMortality} (${log.cumulativeMortalityPct}%)`,
      `باقی پرندے: ${log.remainingBirds.toLocaleString()} / ${flock.initialBirdCount.toLocaleString()}`,
      `صحت: ${tags}`,
      log.remarks ? `ریمارکس: ${log.remarks}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `*${settings.farmName} (${settings.location})*`,
    `Flock: ${flock.flockNumber} | ${flock.shedName}`,
    `Date: ${log.date} (Day ${log.flockAgeDay})`,
    `Feed (24h): ${log.dailyFeedBags} bags (${log.dailyFeedKg} kg) [Day ${log.dayFeedBags} + Night ${log.nightFeedBags}]`,
    `Cum. Feed: ${log.cumulativeFeedBags} bags (${log.cumulativeFeedKg} kg)`,
    `Mortality (24h): ${log.dailyMortality24h} | Cum. Mort.: ${log.cumulativeMortality} (${log.cumulativeMortalityPct}%)`,
    `Remaining Birds: ${log.remainingBirds.toLocaleString()} / ${flock.initialBirdCount.toLocaleString()}`,
    `Status: ${tags}`,
    log.remarks ? `Remarks: ${log.remarks}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Generate a crisp bilingual WhatsApp summary for a flock register/dashboard.
 */
export function buildWhatsAppFlockText(
  summary: FlockSummary,
  settings: FarmSettings,
  lang: Language
): string {
  const f = summary.flock;
  if (lang === 'ur') {
    return [
      `*${settings.farmNameUr} — فلاک رپورٹ*`,
      `فلاک: ${f.flockNumber} | ${f.shedName} (${f.breed})`,
      `آمد: ${f.placementDate} | درج دن: ${summary.loggedDays}`,
      `کل فیڈ: ${summary.cumulativeFeedBags} بوریاں (${summary.cumulativeFeedKg.toLocaleString()} کلو)`,
      `فی پرندہ فیڈ: ${summary.feedPerBirdKg.toFixed(3)} کلو`,
      `کل اموات: ${summary.cumulativeMortality} (${summary.cumulativeMortalityPct}%)`,
      `باقی پرندے: ${summary.remainingBirds.toLocaleString()} / ${f.initialBirdCount.toLocaleString()}`,
      summary.missingDates.length > 0 ? `غائب تاریخیں: ${summary.missingDates.length}` : 'تمام تاریخیں مکمل',
    ].join('\n');
  }

  return [
    `*${settings.farmName} — Flock Summary*`,
    `Flock: ${f.flockNumber} | ${f.shedName} (${f.breed})`,
    `Placed: ${f.placementDate} | Logged Days: ${summary.loggedDays}`,
    `Cum. Feed: ${summary.cumulativeFeedBags} bags (${summary.cumulativeFeedKg.toLocaleString()} kg)`,
    `Feed / Bird: ${summary.feedPerBirdKg.toFixed(3)} kg`,
    `Cum. Mortality: ${summary.cumulativeMortality} (${summary.cumulativeMortalityPct}%)`,
    `Remaining Birds: ${summary.remainingBirds.toLocaleString()} / ${f.initialBirdCount.toLocaleString()}`,
    summary.missingDates.length > 0
      ? `Missing Dates: ${summary.missingDates.length}`
      : 'All dates logged',
  ].join('\n');
}

export function buildWhatsAppComparisonText(
  summaries: FlockSummary[],
  settings: FarmSettings,
  lang: Language
): string {
  const header =
    lang === 'ur'
      ? `*${settings.farmNameUr} — فلاک موازنہ*`
      : `*${settings.farmName} — Flock Comparison*`;

  const lines = summaries.map(
    (s) =>
      `• ${s.flock.flockNumber} (${s.flock.shedName}): ${s.loggedDays}d | Feed ${s.cumulativeFeedBags} bags (${s.feedPerBirdKg.toFixed(3)} kg/bird) | Mort ${s.cumulativeMortality} (${s.cumulativeMortalityPct}%)`
  );
  return [header, ...lines].join('\n');
}

/**
 * 1-Tap Management WhatsApp Digest summarizing all active flocks/sheds across the farm.
 */
export function buildManagementWhatsAppDigest(
  flocks: Flock[],
  logs: DailyLog[],
  sheds: Shed[],
  settings: FarmSettings,
  lang: Language
): string {
  const today = getTodayIso();
  const activeFlocks = flocks.filter((f) => f.status === 'active');

  if (activeFlocks.length === 0) {
    return lang === 'ur'
      ? `*${settings.farmNameUr} (${settings.locationUr})*\nتاریخ: ${today}\nفی الحال کوئی فعال فلاک موجود نہیں۔`
      : `*${settings.farmName} (${settings.location})*\nDate: ${today}\nNo active flocks currently running.`;
  }

  let totalPlaced = 0;
  let totalRemaining = 0;
  let totalLatestFeedBags = 0;
  let totalLatestFeedKg = 0;
  let totalCumFeedBags = 0;
  let totalCumFeedKg = 0;
  let totalLatestMort = 0;
  let totalCumMort = 0;
  let totalMissing = 0;

  const flockBlocks: string[] = [];

  for (const flock of activeFlocks) {
    const shed = sheds.find((s) => s.id === flock.shedId);
    const shedLabel = lang === 'ur' ? shed?.nameUr ?? flock.shedName : shed?.name ?? flock.shedName;
    const summary = computeFlockSummary(flock, logs, {
      bagWeightKg: settings.feedBagWeightKg,
      placementIsDayOne: settings.placementIsDayOne,
      todayIso: today,
    });
    const computed = computeFlockLogs(flock, logs, {
      bagWeightKg: settings.feedBagWeightKg,
      placementIsDayOne: settings.placementIsDayOne,
    });
    const latest = computed[computed.length - 1] ?? null;

    totalPlaced += flock.initialBirdCount;
    totalRemaining += summary.remainingBirds;
    totalLatestFeedBags = roundTo(totalLatestFeedBags + (latest?.dailyFeedBags ?? 0), 2);
    totalLatestFeedKg = roundTo(totalLatestFeedKg + (latest?.dailyFeedKg ?? 0), 1);
    totalCumFeedBags = roundTo(totalCumFeedBags + summary.cumulativeFeedBags, 2);
    totalCumFeedKg = roundTo(totalCumFeedKg + summary.cumulativeFeedKg, 1);
    totalLatestMort += latest?.dailyMortality24h ?? 0;
    totalCumMort += summary.cumulativeMortality;
    totalMissing += summary.missingDates.length;

    const survivalPct =
      flock.initialBirdCount > 0
        ? roundTo((summary.remainingBirds / flock.initialBirdCount) * 100, 2)
        : 100;

    if (lang === 'ur') {
      const lines = [
        `• *${flock.flockNumber}* (${shedLabel} — دن ${summary.currentAgeDay})`,
        `  فیڈ (24h): ${latest ? `${latest.dailyFeedBags} بوریاں (${latest.dailyFeedKg} کلو)` : 'آج درج نہیں'} | کل: ${summary.cumulativeFeedBags} بوریاں (${summary.cumulativeFeedKg.toLocaleString()} کلو)`,
        `  اموات (24h): ${latest?.dailyMortality24h ?? 0} | کل: ${summary.cumulativeMortality} (${summary.cumulativeMortalityPct}%) | بقا: ${survivalPct}%`,
        `  باقی پرندے: ${summary.remainingBirds.toLocaleString()} / ${flock.initialBirdCount.toLocaleString()}${summary.missingDates.length > 0 ? ` | غائب لاگز: ${summary.missingDates.length}` : ''}`,
      ];
      if (latest?.remarks) {
        lines.push(`  نوٹ: ${latest.remarks}`);
      }
      flockBlocks.push(lines.join('\n'));
    } else {
      const lines = [
        `• *${flock.flockNumber}* (${shedLabel} — Day ${summary.currentAgeDay})`,
        `  Feed (24h): ${latest ? `${latest.dailyFeedBags} bags (${latest.dailyFeedKg} kg)` : 'Not logged'} | Cum: ${summary.cumulativeFeedBags} bags (${summary.cumulativeFeedKg.toLocaleString()} kg)`,
        `  Mort (24h): ${latest?.dailyMortality24h ?? 0} | Cum: ${summary.cumulativeMortality} (${summary.cumulativeMortalityPct}%) | Survival: ${survivalPct}%`,
        `  Remaining: ${summary.remainingBirds.toLocaleString()} / ${flock.initialBirdCount.toLocaleString()}${summary.missingDates.length > 0 ? ` | Missing Logs: ${summary.missingDates.length}` : ''}`,
      ];
      if (latest?.remarks) {
        lines.push(`  Note: ${latest.remarks}`);
      }
      flockBlocks.push(lines.join('\n'));
    }
  }

  const overallSurvival =
    totalPlaced > 0 ? roundTo((totalRemaining / totalPlaced) * 100, 2) : 100;

  if (lang === 'ur') {
    return [
      `*${settings.farmNameUr} — روزانہ فارم خلاصہ*`,
      `مقام: ${settings.locationUr} | تاریخ: ${today}`,
      `فعال فلاکس: ${activeFlocks.length} | کل باقی پرندے: ${totalRemaining.toLocaleString()} (${overallSurvival}% بقا)`,
      `آج کی فیڈ: ${totalLatestFeedBags} بوریاں (${totalLatestFeedKg.toLocaleString()} کلو) | مجموعی فیڈ: ${totalCumFeedBags} بوریاں (${totalCumFeedKg.toLocaleString()} کلو)`,
      `آج کی اموات: ${totalLatestMort} | مجموعی اموات: ${totalCumMort} | غائب لاگز: ${totalMissing}`,
      '',
      ...flockBlocks,
    ].join('\n');
  }

  return [
    `*${settings.farmName} — Daily Management Digest*`,
    `Location: ${settings.location} | Date: ${today}`,
    `Active Flocks: ${activeFlocks.length} | Live Birds: ${totalRemaining.toLocaleString()} (${overallSurvival}% survival)`,
    `Latest 24h Feed: ${totalLatestFeedBags} bags (${totalLatestFeedKg.toLocaleString()} kg) | Cum. Feed: ${totalCumFeedBags} bags (${totalCumFeedKg.toLocaleString()} kg)`,
    `Latest 24h Mort: ${totalLatestMort} | Cum. Mort: ${totalCumMort} | Missing Logs: ${totalMissing}`,
    '',
    ...flockBlocks,
  ].join('\n');
}

export async function shareToWhatsApp(text: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // clipboard optional
    }
  }
  if (typeof window !== 'undefined') {
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function exportToExcel(
  filename: string,
  sheets: Array<{ name: string; headers: string[]; rows: Array<Array<string | number>> }>
): void {
  const wb = XLSX.utils.book_new();
  for (const sheet of sheets) {
    const aoa = [sheet.headers, ...sheet.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM ensures Urdu text renders properly in Microsoft Excel
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
