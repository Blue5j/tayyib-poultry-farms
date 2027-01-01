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

export interface NativeSheetChartSpec {
  title: string;
  sheetName: string;
  targetSheetName?: string;
  chartType: 'LINE' | 'COLUMN' | 'COMBO';
  xAxisTitle: string;
  yAxisTitle: string;
  headerRowIndex?: number;
  rowCount: number; // total rows including header
  domainColumnIndex?: number;
  seriesColumnIndices: number[];
  anchorRowIndex?: number;
  anchorColumnIndex?: number;
}

export interface SheetTabPayload {
  name: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export interface SheetExportPayload {
  title: string;
  sheetName?: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  sheets?: SheetTabPayload[];
  charts?: NativeSheetChartSpec[];
}

function sanitizeSheetTabName(name: string, fallback = 'Sheet1'): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim();
  return (cleaned || fallback).slice(0, 31);
}

function sanitizeCellValue(val: unknown): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  return String(val);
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

  const rows: Array<Array<string | number>> = [];

  const openingFeed = Math.max(0, flock.openingFeedBags ?? 0);
  const openingMort = Math.max(0, Math.floor(flock.openingMortality ?? 0));
  if (openingFeed > 0 || openingMort > 0) {
    const bagKg = settings.feedBagWeightKg || flock.bagWeightKg || 50;
    const openingKg = roundTo(openingFeed * bagKg, 2);
    const openingRem = flock.initialBirdCount - openingMort;
    const openingMortPct =
      flock.initialBirdCount > 0 ? roundTo((openingMort / flock.initialBirdCount) * 100, 3) : 0;
    rows.push([
      flock.openingAsOfDate || flock.placementDate,
      0,
      0,
      0,
      0,
      0,
      openingFeed,
      openingKg,
      0,
      0,
      0,
      openingMort,
      openingRem,
      openingMortPct,
      lang === 'ur' ? 'ابتدائی مجموعی اندراج' : 'Opening Lump Sum',
      lang === 'ur'
        ? 'ڈیجیٹل لاگز سے پہلے کا ریکارڈ'
        : 'Prior feed & mortality lump sum before digital logs',
    ]);
  }

  for (const row of computedLogs) {
    rows.push([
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
  }

  return {
    title: `Tayyib Poultry Farms — ${flock.flockNumber} (${flock.shedName}) Register`,
    sheetName: sanitizeSheetTabName(flock.flockNumber, 'Register'),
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
  points: ComparisonPoint[],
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

  const sheets: SheetTabPayload[] = [{ name: 'Flock Comparison', headers, rows }];
  const charts: NativeSheetChartSpec[] = [];

  if (points.length > 0 && summaries.length > 0) {
    const ageHeaders = [
      lang === 'ur' ? 'دن' : 'Age Day',
      ...summaries.map((s) => `${s.flock.flockNumber} Feed/Bird (kg)`),
    ];
    const ageRows = points.map((pt) => [
      pt.day,
      ...summaries.map((s) => pt.flocks[s.flock.id]?.feedPerBirdKg ?? ''),
    ]);
    sheets.push({ name: 'Age Comparison', headers: ageHeaders, rows: ageRows });
    if (ageRows.length >= 2) {
      charts.push({
        title: 'Flock Comparison — Feed / Bird (kg) by Age',
        sheetName: 'Age Comparison',
        chartType: 'LINE',
        xAxisTitle: 'Flock Age (Day)',
        yAxisTitle: 'Feed / Bird (kg)',
        rowCount: ageRows.length + 1,
        domainColumnIndex: 0,
        seriesColumnIndices: summaries.map((_, idx) => idx + 1),
        anchorRowIndex: 1,
        anchorColumnIndex: summaries.length + 2,
      });
    }
  }

  return {
    title: 'Tayyib Poultry Farms — Flock Comparison Summary',
    sheetName: 'Flock Comparison',
    headers,
    rows,
    sheets,
    charts,
  };
}

/**
 * Build export payload for a single interactive chart (data + native Google Sheets chart).
 */
export function buildSingleChartExportData(params: {
  title: string;
  metricLabel: string;
  xAxisLabel: string;
  seriesLabels: string[];
  rows: Array<Array<string | number>>;
  chartType?: 'LINE' | 'COLUMN' | 'COMBO';
  sheetName?: string;
}): SheetExportPayload {
  const sheetName = sanitizeSheetTabName(params.sheetName || 'Chart Data', 'Chart Data');
  const headers = [params.xAxisLabel, ...params.seriesLabels];
  const chartType = params.chartType ?? 'LINE';
  const charts: NativeSheetChartSpec[] =
    params.rows.length >= 2 && params.seriesLabels.length > 0
      ? [
          {
            title: params.title,
            sheetName,
            chartType,
            xAxisTitle: params.xAxisLabel,
            yAxisTitle: params.metricLabel,
            rowCount: params.rows.length + 1,
            domainColumnIndex: 0,
            seriesColumnIndices: params.seriesLabels.map((_, idx) => idx + 1),
            anchorRowIndex: 1,
            anchorColumnIndex: headers.length + 1,
          },
        ]
      : [];

  return {
    title: `Tayyib Poultry Farms — ${params.title}`,
    sheetName,
    headers,
    rows: params.rows,
    sheets: [{ name: sheetName, headers, rows: params.rows }],
    charts,
  };
}

/**
 * Build a full multi-tab flock report (Summary + Daily Register + Chart Data + Native Feed & Mortality Charts).
 */
export function buildFullFlockReportExportData(
  flock: Flock,
  computedLogs: ComputedDailyLog[],
  summary: FlockSummary,
  settings: FarmSettings,
  lang: Language
): SheetExportPayload {
  const register = buildRegisterExportData(flock, computedLogs, settings, lang);
  const survivalPct =
    flock.initialBirdCount > 0
      ? roundTo((summary.remainingBirds / flock.initialBirdCount) * 100, 2)
      : 100;

  const summaryHeaders = lang === 'ur' ? ['تفصیل', 'قدر'] : ['Metric', 'Value'];
  const summaryRows: Array<Array<string | number>> = [
    ['Farm', settings.farmName],
    ['Flock Number', flock.flockNumber],
    ['Shed', flock.shedName],
    ['Breed', flock.breed],
    ['DOC Supplier', flock.docSupplier],
    ['Supervisor', flock.supervisorName],
    ['Placement Date', flock.placementDate],
    ['Status', flock.status],
    ['Birds Placed', flock.initialBirdCount],
    ['Logged Days', summary.loggedDays],
    ['Cumulative Feed (Bags)', summary.cumulativeFeedBags],
    ['Cumulative Feed (kg)', summary.cumulativeFeedKg],
    ['Feed / Bird (kg)', summary.feedPerBirdKg],
    ['Cumulative Mortality (Birds)', summary.cumulativeMortality],
    ['Cumulative Mortality (%)', summary.cumulativeMortalityPct],
    ['Remaining Birds', summary.remainingBirds],
    ['Survival (%)', survivalPct],
    ['Missing Log Dates', summary.missingDates.length],
  ];

  const chartHeaders = [
    'Day',
    'Date',
    '24h Feed (Bags)',
    'Cum. Feed (Bags)',
    '24h Mortality',
    'Cum. Mortality',
    'Remaining Birds',
  ];
  const chartRows: Array<Array<string | number>> = computedLogs.map((r) => [
    r.flockAgeDay,
    r.date,
    r.dailyFeedBags,
    r.cumulativeFeedBags,
    r.dailyMortality24h,
    r.cumulativeMortality,
    r.remainingBirds,
  ]);

  const sheets: SheetTabPayload[] = [
    { name: 'Summary', headers: summaryHeaders, rows: summaryRows },
    { name: 'Daily Register', headers: register.headers, rows: register.rows },
    { name: 'Charts', headers: chartHeaders, rows: chartRows },
  ];

  const charts: NativeSheetChartSpec[] = [];
  if (chartRows.length >= 2) {
    charts.push(
      {
        title: `${flock.flockNumber} — Feed Consumption (Bags)`,
        sheetName: 'Charts',
        chartType: 'COMBO',
        xAxisTitle: 'Flock Age (Day)',
        yAxisTitle: 'Feed (Bags)',
        rowCount: chartRows.length + 1,
        domainColumnIndex: 0,
        seriesColumnIndices: [2, 3],
        anchorRowIndex: 1,
        anchorColumnIndex: 8,
      },
      {
        title: `${flock.flockNumber} — Mortality (Birds)`,
        sheetName: 'Charts',
        chartType: 'COMBO',
        xAxisTitle: 'Flock Age (Day)',
        yAxisTitle: 'Mortality (Birds)',
        rowCount: chartRows.length + 1,
        domainColumnIndex: 0,
        seriesColumnIndices: [4, 5],
        anchorRowIndex: 20,
        anchorColumnIndex: 8,
      }
    );
  }

  return {
    title: `Tayyib Poultry Farms — ${flock.flockNumber} Full Flock Report`,
    sheetName: 'Daily Register',
    headers: register.headers,
    rows: register.rows,
    sheets,
    charts,
  };
}

/**
 * Direct Google Sheets export using the reliable 3-step Google Sheets API v4 flow:
 * 1. Validate minimum data (>= 1 data row across tabs).
 * 2. Create spreadsheet & tabs.
 * 3. Write values via values:batchUpdate (USER_ENTERED).
 * 4. Style headers, auto-resize columns, and embed native Google Sheets charts via :batchUpdate.
 */
export async function exportToGoogleSheets(params: {
  payload: SheetExportPayload;
  accessToken: string | null;
  onTokenRefreshed?: (token: string) => void;
}): Promise<{ spreadsheetUrl: string; spreadsheetId: string }> {
  const tabs: SheetTabPayload[] =
    params.payload.sheets && params.payload.sheets.length > 0
      ? params.payload.sheets.map((t, i) => ({
          name: sanitizeSheetTabName(t.name, `Sheet ${i + 1}`),
          headers: t.headers,
          rows: t.rows,
        }))
      : [
          {
            name: sanitizeSheetTabName(params.payload.sheetName || 'Ledger', 'Ledger'),
            headers: params.payload.headers,
            rows: params.payload.rows,
          },
        ];

  const totalDataRows = tabs.reduce((sum, tab) => sum + tab.rows.length, 0);
  if (totalDataRows === 0) {
    throw new Error(
      'No daily logs to export yet. Add at least 1 daily log first (2+ logs recommended for charts).'
    );
  }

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

  const authedFetch = async (url: string, body: unknown, bearer: string) =>
    fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${bearer}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

  // Step 1: Create spreadsheet and empty tabs
  const createBody = {
    properties: { title: params.payload.title },
    sheets: tabs.map((tab, idx) => ({
      properties: {
        sheetId: idx + 1,
        title: tab.name,
        gridProperties: { frozenRowCount: 1 },
      },
    })),
  };

  let createRes = await authedFetch('https://sheets.googleapis.com/v4/spreadsheets', createBody, token);
  if (createRes.status === 401 && isFirebaseConfigured()) {
    token = await requestGoogleSheetsAccessToken();
    params.onTokenRefreshed?.(token);
    createRes = await authedFetch('https://sheets.googleapis.com/v4/spreadsheets', createBody, token);
  }

  if (!createRes.ok) {
    const errBody = await createRes.text().catch(() => '');
    throw new Error(
      `Google Sheets API error (${createRes.status}). Ensure Google Sheets API is enabled in your Google Cloud project. ${errBody.slice(0, 140)}`
    );
  }

  const created = (await createRes.json()) as {
    spreadsheetUrl: string;
    spreadsheetId: string;
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };

  const sheetIdByName = new Map<string, number>();
  (created.sheets ?? []).forEach((s, idx) => {
    const title = s.properties?.title ?? tabs[idx]?.name ?? `Sheet ${idx + 1}`;
    const sid = s.properties?.sheetId ?? idx + 1;
    sheetIdByName.set(title, sid);
  });

  // Step 2: Populate every tab's header + data rows via values:batchUpdate
  const valueData = tabs.map((tab) => ({
    range: `'${tab.name.replace(/'/g, "''")}'!A1`,
    majorDimension: 'ROWS',
    values: [
      tab.headers.map((h) => sanitizeCellValue(h)),
      ...tab.rows.map((r) => r.map((cell) => sanitizeCellValue(cell))),
    ],
  }));

  const valuesRes = await authedFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}/values:batchUpdate`,
    {
      valueInputOption: 'USER_ENTERED',
      data: valueData,
    },
    token
  );
  if (!valuesRes.ok) {
    const errBody = await valuesRes.text().catch(() => '');
    throw new Error(`Failed to write rows to Google Sheet (${valuesRes.status}): ${errBody.slice(0, 140)}`);
  }

  // Step 3: Style header rows, auto-resize columns, and embed native Google Sheets charts
  const requests: Array<Record<string, unknown>> = [];

  tabs.forEach((tab, idx) => {
    const sheetId = sheetIdByName.get(tab.name) ?? idx + 1;
    requests.push(
      {
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 0,
            endRowIndex: 1,
            startColumnIndex: 0,
            endColumnIndex: Math.max(1, tab.headers.length),
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.91, green: 0.94, blue: 0.92 },
              textFormat: { bold: true },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      },
      {
        autoResizeDimensions: {
          dimensions: {
            sheetId,
            dimension: 'COLUMNS',
            startIndex: 0,
            endIndex: Math.max(1, tab.headers.length),
          },
        },
      }
    );
  });

  for (const chart of params.payload.charts ?? []) {
    if (chart.rowCount < 2 || chart.seriesColumnIndices.length === 0) continue;
    const dataSheetName = sanitizeSheetTabName(chart.sheetName, tabs[0].name);
    const dataSheetId = sheetIdByName.get(dataSheetName) ?? sheetIdByName.get(tabs[0].name) ?? 1;
    const targetSheetId = chart.targetSheetName
      ? sheetIdByName.get(sanitizeSheetTabName(chart.targetSheetName, dataSheetName)) ?? dataSheetId
      : dataSheetId;
    const startRow = chart.headerRowIndex ?? 0;
    const domainCol = chart.domainColumnIndex ?? 0;

    requests.push({
      addChart: {
        chart: {
          spec: {
            title: chart.title,
            basicChart: {
              chartType: chart.chartType,
              legendPosition: 'BOTTOM_LEGEND',
              headerCount: 1,
              axis: [
                { position: 'BOTTOM_AXIS', title: chart.xAxisTitle },
                { position: 'LEFT_AXIS', title: chart.yAxisTitle },
              ],
              domains: [
                {
                  domain: {
                    sourceRange: {
                      sources: [
                        {
                          sheetId: dataSheetId,
                          startRowIndex: startRow,
                          endRowIndex: startRow + chart.rowCount,
                          startColumnIndex: domainCol,
                          endColumnIndex: domainCol + 1,
                        },
                      ],
                    },
                  },
                },
              ],
              series: chart.seriesColumnIndices.map((colIdx, sIdx) => ({
                series: {
                  sourceRange: {
                    sources: [
                      {
                        sheetId: dataSheetId,
                        startRowIndex: startRow,
                        endRowIndex: startRow + chart.rowCount,
                        startColumnIndex: colIdx,
                        endColumnIndex: colIdx + 1,
                      },
                    ],
                  },
                },
                targetAxis: 'LEFT_AXIS',
                ...(chart.chartType === 'COMBO'
                  ? { type: sIdx === 0 ? 'COLUMN' : 'LINE' }
                  : {}),
              })),
            },
          },
          position: {
            overlayPosition: {
              anchorCell: {
                sheetId: targetSheetId,
                rowIndex: chart.anchorRowIndex ?? 1,
                columnIndex: chart.anchorColumnIndex ?? 8,
              },
              widthPixels: 620,
              heightPixels: 360,
            },
          },
        },
      },
    });
  }

  if (requests.length > 0) {
    await authedFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${created.spreadsheetId}:batchUpdate`,
      { requests },
      token
    ).catch((err) => {
      console.error('[Google Sheets Formatting/Chart Warning]:', err);
    });
  }

  if (typeof window !== 'undefined' && created.spreadsheetUrl) {
    window.open(created.spreadsheetUrl, '_blank', 'noopener,noreferrer');
  }
  return {
    spreadsheetUrl: created.spreadsheetUrl,
    spreadsheetId: created.spreadsheetId,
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
