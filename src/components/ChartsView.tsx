import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Award,
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  HeartPulse,
  MessageCircle,
  Wheat,
} from 'lucide-react';
import { buildAgeComparisonDataset } from '../lib/calculations';
import {
  buildManagementWhatsAppDigest,
  buildSingleChartExportData,
  shareToWhatsApp,
  type SheetExportPayload,
} from '../lib/exports';
import { getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { ChatChartKind, Flock, FlockSummary, HealthTag } from '../types';
import { ExportBar } from './ExportBar';

export interface ChartsViewProps {
  onJumpToDate?: (flockId: string, date: string) => void;
}

type StudioMetric = 'feed' | 'mortality' | 'feedPerBird' | 'mortalityPct' | 'survivalPct';
type TimeRangeMode = 'all' | '7' | '14' | '30' | 'custom';
type AlignMode = 'age' | 'date';

const FONT_MONO = "'Roboto Mono', monospace";
const FONT_DISPLAY = "'Roboto Flex', 'Plus Jakarta Sans', system-ui, sans-serif";
const SPRING_SPATIAL = '260ms cubic-bezier(0.34, 1.45, 0.64, 1)';
const SPRING_EFFECTS = '150ms cubic-bezier(0.2, 0, 0, 1)';

const FLOCK_COLORS = ['#0D6E52', '#D97706', '#2563EB', '#DC2626', '#7C3AED', '#4B5563'];

const CHARTS_STYLES = `
@keyframes tpfChartsEnter {
  from { opacity: 0; transform: translateY(10px) scale(0.992); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes tpfNumPop {
  0% { transform: scale(0.94); opacity: 0.7; }
  60% { transform: scale(1.04); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
.tpf-charts-root { animation: tpfChartsEnter 320ms cubic-bezier(0.22, 1, 0.36, 1); }
.tpf-charts-num { animation: tpfNumPop 340ms cubic-bezier(0.34, 1.45, 0.64, 1); }
.tpf-studio-pill {
  transition: transform ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}, color ${SPRING_EFFECTS};
  -webkit-tap-highlight-color: transparent;
}
.tpf-studio-pill:hover { transform: translateY(-1px); }
.tpf-studio-pill:active { transform: scale(0.95); }
.tpf-studio-pill:focus { outline: none; }
.tpf-studio-pill:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(13, 110, 82, 0.35); }
.tpf-ring-arc { transition: stroke-dashoffset 750ms cubic-bezier(0.22, 1, 0.36, 1), stroke 250ms ease; }
@media (prefers-reduced-motion: reduce) {
  .tpf-charts-root, .tpf-charts-num, .tpf-studio-pill, .tpf-ring-arc {
    animation: none !important; transition: none !important; transform: none !important;
  }
}
`;

const focalCardStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  borderRadius: 24,
  boxShadow: '0 2px 12px rgba(10, 77, 60, 0.06)',
  border: '1px solid #E6E8E2',
};

const monoStyle: React.CSSProperties = {
  fontFamily: FONT_MONO,
  fontVariantNumeric: 'tabular-nums',
};

const TAG_STYLES: Record<HealthTag, { color: string; bg: string }> = {
  normal: { color: '#15803D', bg: '#DCFCE7' },
  illness: { color: '#DC2626', bg: '#FEE2E2' },
  medicine: { color: '#2563EB', bg: '#DBEAFE' },
  vaccine: { color: '#7C3AED', bg: '#EDE9FE' },
  weather: { color: '#B45309', bg: '#FEF3C7' },
  power: { color: '#C2410C', bg: '#FFEDD5' },
  supply: { color: '#0F766E', bg: '#CCFBF1' },
  other: { color: '#4B5563', bg: '#F3F4F6' },
};

export const ChartsView: React.FC<ChartsViewProps> = ({ onJumpToDate }) => {
  const {
    sheds,
    flocks,
    logs,
    settings,
    language,
    t,
    selectedFlockId,
    setSelectedFlockId,
    getComputedLogs,
    getFlockSummary,
    discussInChat,
  } = useFarmStore();

  const [plottedIds, setPlottedIds] = useState<string[]>(() =>
    selectedFlockId ? [selectedFlockId] : flocks[0] ? [flocks[0].id] : []
  );
  const [metric, setMetric] = useState<StudioMetric>('feed');
  const [timeRange, setTimeRange] = useState<TimeRangeMode>('all');
  const [alignBy, setAlignBy] = useState<AlignMode>('age');
  const [fromDay, setFromDay] = useState<string>('');
  const [toDay, setToDay] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  const [showMissingList, setShowMissingList] = useState(false);
  const [healthOpen, setHealthOpen] = useState(false);
  const [healthEventsOnly, setHealthEventsOnly] = useState(false);
  const [digestCopied, setDigestCopied] = useState(false);
  const digestTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (digestTimerRef.current !== null) window.clearTimeout(digestTimerRef.current);
    };
  }, []);

  // Keep plottedIds synced with available flocks
  useEffect(() => {
    setPlottedIds((prev) => {
      const valid = prev.filter((id) => flocks.some((f) => f.id === id));
      if (valid.length > 0) return valid;
      if (selectedFlockId && flocks.some((f) => f.id === selectedFlockId)) {
        return [selectedFlockId];
      }
      return flocks[0] ? [flocks[0].id] : [];
    });
  }, [flocks, selectedFlockId]);

  const primaryFlock = useMemo(
    () => flocks.find((f) => f.id === selectedFlockId) ?? flocks[0] ?? null,
    [flocks, selectedFlockId]
  );

  const primarySummary = useMemo(
    () => (primaryFlock ? getFlockSummary(primaryFlock.id) : null),
    [primaryFlock, getFlockSummary]
  );

  const primaryComputedLogs = useMemo(
    () => (primaryFlock ? getComputedLogs(primaryFlock.id) : []),
    [primaryFlock, getComputedLogs]
  );

  const plottedFlocks: Flock[] = useMemo(
    () => flocks.filter((f) => plottedIds.includes(f.id)),
    [flocks, plottedIds]
  );

  const isMultiFlock = plottedFlocks.length >= 2;

  const colorMap = useMemo(() => {
    const map: Record<string, string> = {};
    flocks.forEach((f, idx) => {
      map[f.id] = FLOCK_COLORS[idx % FLOCK_COLORS.length];
    });
    return map;
  }, [flocks]);

  const toggleFlockPlot = (flockId: string) => {
    setPlottedIds((prev) => {
      if (prev.includes(flockId)) {
        if (prev.length === 1) return prev;
        return prev.filter((id) => id !== flockId);
      }
      return [...prev, flockId];
    });
  };

  const handlePrimaryFlockChange = (newId: string) => {
    setSelectedFlockId(newId);
    if (plottedIds.length <= 1) {
      setPlottedIds([newId]);
    } else if (!plottedIds.includes(newId)) {
      setPlottedIds((prev) => [newId, ...prev]);
    }
  };

  const handleFarmDigest = async () => {
    const digest = buildManagementWhatsAppDigest(flocks, logs, sheds, settings, language);
    await shareToWhatsApp(digest);
    setDigestCopied(true);
    if (digestTimerRef.current !== null) window.clearTimeout(digestTimerRef.current);
    digestTimerRef.current = window.setTimeout(() => setDigestCopied(false), 3500);
  };

  const metricOptions: Array<{ id: StudioMetric; label: string }> = [
    {
      id: 'feed',
      label: language === 'ur' ? 'فیڈ (روزانہ اور مجموعی)' : 'Feed (Daily & Cum.)',
    },
    {
      id: 'mortality',
      label: language === 'ur' ? 'اموات (روزانہ اور مجموعی)' : 'Mortality (Daily & Cum.)',
    },
    { id: 'feedPerBird', label: t('metricFeedPerBird') },
    { id: 'mortalityPct', label: t('metricCumMortPct') },
    {
      id: 'survivalPct',
      label: language === 'ur' ? 'بقا (%)' : 'Survival (%)',
    },
  ];

  const activeMetricLabel =
    metricOptions.find((m) => m.id === metric)?.label ?? metricOptions[0].label;

  // Build unified chart dataset (works for 1 flock OR 2+ flocks, aligned by Age OR Date, with full Time Range filtering!)
  const { chartRows, chartExportPayload } = useMemo<{
    chartRows: Array<Record<string, unknown>>;
    chartExportPayload: SheetExportPayload | null;
  }>(() => {
    if (plottedFlocks.length === 0) {
      return { chartRows: [], chartExportPayload: null };
    }

    // SINGLE FLOCK MODE
    if (!isMultiFlock) {
      const f = plottedFlocks[0];
      let rows = getComputedLogs(f.id);

      if (timeRange === '7') rows = rows.slice(-7);
      else if (timeRange === '14') rows = rows.slice(-14);
      else if (timeRange === '30') rows = rows.slice(-30);
      else if (timeRange === 'custom') {
        if (alignBy === 'age') {
          const minD = fromDay ? Number(fromDay) : null;
          const maxD = toDay ? Number(toDay) : null;
          rows = rows.filter((r) => {
            if (minD !== null && Number.isFinite(minD) && r.flockAgeDay < minD) return false;
            if (maxD !== null && Number.isFinite(maxD) && r.flockAgeDay > maxD) return false;
            return true;
          });
        } else {
          rows = rows.filter((r) => {
            if (fromDate && r.date < fromDate) return false;
            if (toDate && r.date > toDate) return false;
            return true;
          });
        }
      }

      const mapped = rows.map((r) => ({
        ...r,
        xLabel: alignBy === 'age' ? `${language === 'ur' ? 'دن' : 'D'}${r.flockAgeDay}` : r.date,
        survivalPct: Number((100 - r.cumulativeMortalityPct).toFixed(2)),
      }));

      const xAxisLabel =
        alignBy === 'age'
          ? language === 'ur'
            ? 'فلاک عمر (دن)'
            : 'Flock Age (Day)'
          : t('colDate');
      let seriesLabels: string[] = [];
      let exportRows: Array<Array<string | number>> = [];
      let chartType: 'LINE' | 'COLUMN' | 'COMBO' = 'LINE';

      if (metric === 'feed') {
        seriesLabels =
          language === 'ur'
            ? ['24 گھنٹے فیڈ (بوریاں)', 'مجموعی فیڈ (بوریاں)']
            : ['24h Feed (Bags)', 'Cum. Feed (Bags)'];
        exportRows = mapped.map((r) => [r.xLabel, r.dailyFeedBags, r.cumulativeFeedBags]);
        chartType = 'COLUMN';
      } else if (metric === 'mortality') {
        seriesLabels =
          language === 'ur'
            ? ['24 گھنٹے اموات', 'مجموعی اموات']
            : ['24h Mortality', 'Cum. Mortality'];
        exportRows = mapped.map((r) => [r.xLabel, r.dailyMortality24h, r.cumulativeMortality]);
        chartType = 'COLUMN';
      } else if (metric === 'feedPerBird') {
        seriesLabels = [t('metricFeedPerBird')];
        exportRows = mapped.map((r) => [r.xLabel, r.feedPerBirdKg]);
      } else if (metric === 'mortalityPct') {
        seriesLabels = [t('metricCumMortPct')];
        exportRows = mapped.map((r) => [r.xLabel, r.cumulativeMortalityPct]);
      } else {
        seriesLabels = [language === 'ur' ? 'بقا (%)' : 'Survival (%)'];
        exportRows = mapped.map((r) => [r.xLabel, r.survivalPct]);
      }

      const payload = buildSingleChartExportData({
        title: `${f.flockNumber} — ${activeMetricLabel}`,
        metricLabel: activeMetricLabel,
        xAxisLabel,
        seriesLabels,
        rows: exportRows,
        chartType,
        sheetName: f.flockNumber,
      });

      return { chartRows: mapped, chartExportPayload: payload };
    }

    // MULTI-FLOCK COMPARISON MODE
    const getSeriesVal = (m: {
      feedPerBirdKg: number;
      cumMortalityPct: number;
      cumFeedBags: number;
      cumMortality: number;
    }): number => {
      if (metric === 'feed') return m.cumFeedBags;
      if (metric === 'mortality') return m.cumMortality;
      if (metric === 'feedPerBird') return m.feedPerBirdKg;
      if (metric === 'mortalityPct') return m.cumMortalityPct;
      return Number((100 - m.cumMortalityPct).toFixed(2));
    };

    let combined: Array<{
      xKey: string | number;
      xLabel: string;
      values: Record<string, number>;
    }> = [];

    if (alignBy === 'age') {
      let pts = buildAgeComparisonDataset(plottedFlocks, logs, {
        bagWeightKg: settings.feedBagWeightKg,
        placementIsDayOne: settings.placementIsDayOne,
        includeQueued: true,
      });
      if (timeRange === '7') pts = pts.slice(-7);
      else if (timeRange === '14') pts = pts.slice(-14);
      else if (timeRange === '30') pts = pts.slice(-30);
      else if (timeRange === 'custom') {
        const minD = fromDay ? Number(fromDay) : null;
        const maxD = toDay ? Number(toDay) : null;
        pts = pts.filter((p) => {
          if (minD !== null && Number.isFinite(minD) && p.day < minD) return false;
          if (maxD !== null && Number.isFinite(maxD) && p.day > maxD) return false;
          return true;
        });
      }
      combined = pts.map((pt) => {
        const values: Record<string, number> = {};
        for (const f of plottedFlocks) {
          const m = pt.flocks[f.id];
          if (m) values[f.id] = getSeriesVal(m);
        }
        return {
          xKey: pt.day,
          xLabel: `${language === 'ur' ? 'دن' : 'Day'} ${pt.day}`,
          values,
        };
      });
    } else {
      const dateMap = new Map<string, Record<string, number>>();
      for (const f of plottedFlocks) {
        for (const r of getComputedLogs(f.id)) {
          let entry = dateMap.get(r.date);
          if (!entry) {
            entry = {};
            dateMap.set(r.date, entry);
          }
          entry[f.id] = getSeriesVal({
            feedPerBirdKg: r.feedPerBirdKg,
            cumMortalityPct: r.cumulativeMortalityPct,
            cumFeedBags: r.cumulativeFeedBags,
            cumMortality: r.cumulativeMortality,
          });
        }
      }
      let dates = Array.from(dateMap.keys()).sort();
      if (timeRange === '7') dates = dates.slice(-7);
      else if (timeRange === '14') dates = dates.slice(-14);
      else if (timeRange === '30') dates = dates.slice(-30);
      else if (timeRange === 'custom') {
        dates = dates.filter((d) => {
          if (fromDate && d < fromDate) return false;
          if (toDate && d > toDate) return false;
          return true;
        });
      }
      combined = dates.map((d) => ({
        xKey: d,
        xLabel: d,
        values: dateMap.get(d) ?? {},
      }));
    }

    const mapped = combined.map((c) => ({
      xLabel: c.xLabel,
      ...c.values,
    }));

    const seriesLabels = plottedFlocks.map((f) => `${f.flockNumber} (${f.shedName})`);
    const exportRows = combined.map((c) => [
      c.xLabel,
      ...plottedFlocks.map((f) => (c.values[f.id] !== undefined ? c.values[f.id] : '')),
    ]);

    const payload = buildSingleChartExportData({
      title: `Comparison — ${activeMetricLabel}`,
      metricLabel: activeMetricLabel,
      xAxisLabel: alignBy === 'age' ? 'Flock Age (Day)' : 'Date',
      seriesLabels,
      rows: exportRows,
      chartType: 'LINE',
      sheetName: 'Comparison Chart',
    });

    return { chartRows: mapped, chartExportPayload: payload };
  }, [
    plottedFlocks,
    isMultiFlock,
    getComputedLogs,
    logs,
    settings.feedBagWeightKg,
    settings.placementIsDayOne,
    timeRange,
    alignBy,
    fromDay,
    toDay,
    fromDate,
    toDate,
    metric,
    language,
    activeMetricLabel,
  ]);

  const plottedSummaries: FlockSummary[] = useMemo(
    () =>
      plottedFlocks
        .map((f) => getFlockSummary(f.id))
        .filter((s): s is FlockSummary => s !== null),
    [plottedFlocks, getFlockSummary]
  );

  const bestSurvivalFlockId = useMemo(() => {
    const logged = plottedSummaries.filter((s) => s.loggedDays > 0);
    if (logged.length < 2) return null;
    const sorted = [...logged].sort(
      (a, b) => a.cumulativeMortalityPct - b.cumulativeMortalityPct
    );
    return sorted[0].flock.id;
  }, [plottedSummaries]);

  const healthTimelineLogs = useMemo(() => {
    return primaryComputedLogs.filter((row) => {
      const hasNonNormalTag = row.healthTags.some((tg) => tg !== 'normal');
      const hasRemarks = row.remarks.trim().length > 0;
      if (healthEventsOnly) return hasNonNormalTag;
      return hasNonNormalTag || hasRemarks;
    });
  }, [primaryComputedLogs, healthEventsOnly]);

  const activeFlockCount = useMemo(
    () => flocks.filter((f) => f.status === 'active').length,
    [flocks]
  );
  const completedFlockCount = useMemo(
    () => flocks.filter((f) => f.status === 'closed').length,
    [flocks]
  );

  const handleDiscussChart = () => {
    if (isMultiFlock) {
      const kindMap: Record<StudioMetric, ChatChartKind> = {
        feed: 'cumFeed',
        mortality: 'cumMortalityPct',
        feedPerBird: 'feedPerBird',
        mortalityPct: 'cumMortalityPct',
        survivalPct: 'cumMortalityPct',
      };
      discussInChat({
        type: 'comparison',
        flockIds: plottedIds,
        chartKind: kindMap[metric],
        label: `${activeMetricLabel} (${plottedFlocks.map((f) => f.flockNumber).join(', ')})`,
      });
    } else if (plottedFlocks[0]) {
      const kindMap: Record<StudioMetric, ChatChartKind> = {
        feed: 'feed',
        mortality: 'mortality',
        feedPerBird: 'feedPerBird',
        mortalityPct: 'cumMortalityPct',
        survivalPct: 'survival',
      };
      discussInChat({
        type: 'chart',
        chartKind: kindMap[metric],
        flockId: plottedFlocks[0].id,
        label: `${plottedFlocks[0].flockNumber} · ${activeMetricLabel}`,
      });
    }
  };

  // Clean-start empty state
  if (!primaryFlock || !primarySummary) {
    return (
      <div className="tpf-charts-root" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <style>{CHARTS_STYLES}</style>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[
            { label: t('totalSheds'), value: sheds.length },
            { label: t('activeFlocks'), value: 0 },
            { label: t('completedFlocks'), value: 0 },
          ].map((item, idx) => (
            <span
              key={idx}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: 9999,
                backgroundColor: '#FFFFFF',
                border: '1px solid #E6E8E2',
                fontSize: 12.5,
                color: '#4B5563',
              }}
            >
              <span>{item.label}:</span>
              <strong style={{ ...monoStyle, color: '#0A4D3C' }}>{item.value}</strong>
            </span>
          ))}
        </div>

        <section
          style={{
            ...focalCardStyle,
            borderRadius: 28,
            padding: '48px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 18,
              backgroundColor: '#0A4D3C',
              color: '#A7F3D0',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BarChart3 size={28} strokeWidth={1.9} />
          </div>
          <h2 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 21, fontWeight: 700, color: '#181D1A' }}>
            {language === 'ur' ? 'ابھی تک کوئی فلاک شامل نہیں کیا گیا' : 'No flocks created yet'}
          </h2>
          <p style={{ margin: 0, maxWidth: 480, fontSize: 14, lineHeight: language === 'ur' ? 1.85 : 1.6, color: '#4B5563' }}>
            {language === 'ur'
              ? 'اپنا پہلا فلاک بنانے کے لیے ایڈمن موڈ کھولیں اور ایڈمن ٹیب میں جائیں۔ روزانہ لاگ درج ہوتے ہی چارٹس، فلاک موازنہ اور گوگل شیٹس رپورٹس یہاں تیار ہوں گی۔'
              : 'Unlock Admin Mode and open the Admin tab to create your first flock. Once daily logs are recorded, your Flock Pulse, interactive Chart Studio, and Google Sheets reports will appear here.'}
          </p>
        </section>
      </div>
    );
  }

  const missingCount = primarySummary.missingDates.length;
  const survivalPct = Math.max(0, Math.min(100, 100 - primarySummary.cumulativeMortalityPct));
  const cyclePct = Math.min(100, Math.round((primarySummary.currentAgeDay / 35) * 100));
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - survivalPct / 100);
  const ringColor = survivalPct >= 95 ? '#34D399' : survivalPct >= 90 ? '#FBBF24' : '#F87171';

  return (
    <div className="tpf-charts-root" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <style>{CHARTS_STYLES}</style>

      {/* Compact Top Farm Strip */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span style={statPillStyle}>
            <span>{t('totalSheds')}</span>
            <strong style={{ ...monoStyle, color: '#181D1A' }}>{sheds.length}</strong>
          </span>
          <span style={{ ...statPillStyle, backgroundColor: '#ECFDF5', borderColor: '#A7F3D0', color: '#065F46' }}>
            <span>{t('activeFlocks')}</span>
            <strong style={monoStyle}>{activeFlockCount}</strong>
          </span>
          <span style={statPillStyle}>
            <span>{t('completedFlocks')}</span>
            <strong style={{ ...monoStyle, color: '#181D1A' }}>{completedFlockCount}</strong>
          </span>
        </div>

        <button
          type="button"
          className="tpf-studio-pill"
          onClick={() => setShowMissingList((v) => !v)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: 9999,
            border: missingCount > 0 ? '1px solid #FDE68A' : '1px solid #A7F3D0',
            backgroundColor: missingCount > 0 ? '#FFFBEB' : '#ECFDF5',
            color: missingCount > 0 ? '#B45309' : '#065F46',
            fontSize: 12.5,
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          {missingCount > 0 && <AlertTriangle size={14} strokeWidth={2.2} />}
          <span>
            {t('missingLogs')}: <span style={monoStyle}>{missingCount}</span>
          </span>
          {showMissingList ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {showMissingList && (
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: missingCount > 0 ? '#FFFBEB' : '#ECFDF5',
            border: `1px solid ${missingCount > 0 ? '#FDE68A' : '#A7F3D0'}`,
            borderRadius: 18,
            color: missingCount > 0 ? '#92400E' : '#065F46',
            fontSize: 13,
          }}
        >
          {missingCount === 0 ? (
            <span>{t('noMissingDates')}</span>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: 12.5 }}>
                {t('missingDatesTitle')} — {primaryFlock.flockNumber}
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {primarySummary.missingDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="tpf-studio-pill"
                    onClick={() => onJumpToDate?.(primaryFlock.id, d)}
                    style={{
                      ...monoStyle,
                      padding: '5px 12px',
                      fontSize: 12,
                      fontWeight: 600,
                      backgroundColor: '#FFFFFF',
                      color: '#B45309',
                      border: '1px solid #FDE68A',
                      borderRadius: 9999,
                      cursor: onJumpToDate ? 'pointer' : 'default',
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 1: Deep-Forest Flock Pulse Hero */}
      <section
        style={{
          backgroundColor: '#0A4D3C',
          color: '#FFFFFF',
          borderRadius: 28,
          padding: '22px 24px',
          boxShadow: '0 8px 28px rgba(10, 77, 60, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <select
              id="charts-flock-select"
              aria-label={t('selectFlock')}
              value={primaryFlock.id}
              onChange={(e) => handlePrimaryFlockChange(e.target.value)}
              style={{
                ...monoStyle,
                padding: '0 14px',
                height: 40,
                backgroundColor: '#073B2E',
                color: '#FFFFFF',
                border: '1px solid rgba(167, 243, 208, 0.35)',
                borderRadius: 12,
                fontSize: 14,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {flocks.map((f) => (
                <option key={f.id} value={f.id} style={{ backgroundColor: '#0A4D3C', color: '#FFFFFF' }}>
                  {f.flockNumber} — {f.shedName} (
                  {f.status === 'active' ? t('statusActive') : t('statusClosed')})
                </option>
              ))}
            </select>

            <span
              style={{
                ...monoStyle,
                padding: '6px 14px',
                borderRadius: 9999,
                backgroundColor: '#A7F3D0',
                color: '#063B2D',
                fontSize: 13,
                fontWeight: 800,
              }}
            >
              {t('dayLabel')} {primarySummary.currentAgeDay}
            </span>
          </div>

          <button
            id="dashboard-whatsapp-digest-btn"
            type="button"
            className={`tpf-studio-pill${digestCopied ? ' tpf-charts-num' : ''}`}
            onClick={handleFarmDigest}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '0 15px',
              height: 36,
              borderRadius: 9999,
              border: 'none',
              backgroundColor: digestCopied ? '#A7F3D0' : '#10B981',
              color: '#052E16',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxShadow: '0 3px 10px rgba(16, 185, 129, 0.35)',
            }}
          >
            {digestCopied ? <Check size={15} strokeWidth={2.6} /> : <MessageCircle size={15} strokeWidth={2.3} />}
            <span>{digestCopied ? t('digestCopied') : t('whatsappFarmDigest')}</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: '1 1 300px', minWidth: 0 }}>
            <div
              key={primaryFlock.id}
              className="tpf-charts-num"
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 12 }}
            >
              <div style={{ padding: '13px 15px', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: '#FDE68A', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Wheat size={13} />
                  <span>{t('cumFeedKpi')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 28, fontWeight: 700, marginTop: 4 }}>
                  {primarySummary.cumulativeFeedBags}{' '}
                  <span style={{ fontSize: 12.5, color: '#A7F3D0' }}>{t('bagsShort')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 11.5, color: '#D1FAE5', marginTop: 3 }}>
                  {primarySummary.cumulativeFeedKg.toLocaleString()} {t('kgUnit')} · {primarySummary.feedPerBirdKg.toFixed(3)}{' '}
                  {t('kgUnit')}/{language === 'ur' ? 'پرندہ' : 'bird'}
                </div>
              </div>

              <div style={{ padding: '13px 15px', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: '#A7F3D0', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Activity size={13} />
                  <span>{t('remainingBirdsKpi')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 28, fontWeight: 700, marginTop: 4 }}>
                  {primarySummary.remainingBirds.toLocaleString()}
                </div>
                <div style={{ ...monoStyle, fontSize: 11.5, color: '#D1FAE5', marginTop: 3 }}>
                  / {primaryFlock.initialBirdCount.toLocaleString()} {t('birdsPlaced')}
                </div>
              </div>

              <div style={{ padding: '13px 15px', borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: '#FCA5A5', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Flame size={13} />
                  <span>{t('cumMortalityKpi')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 28, fontWeight: 700, color: '#FECACA', marginTop: 4 }}>
                  {primarySummary.cumulativeMortality.toLocaleString()}
                </div>
                <div style={{ ...monoStyle, fontSize: 11.5, color: '#FCA5A5', marginTop: 3 }}>
                  {primarySummary.cumulativeMortalityPct}% ({primarySummary.loggedDays}/{primarySummary.expectedDays}{' '}
                  {t('dayLabel')})
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: '#D1FAE5', flexWrap: 'wrap', gap: 6 }}>
                <span>
                  {primaryFlock.breed} · {t('placementDate')}: <strong style={monoStyle}>{primaryFlock.placementDate}</strong> · {primaryFlock.supervisorName}
                </span>
                <span style={monoStyle}>
                  {t('dayLabel')} {primarySummary.currentAgeDay} / 35 ({cyclePct}%)
                </span>
              </div>
              <div style={{ height: 6, borderRadius: 9999, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${cyclePct}%`, borderRadius: 9999, backgroundColor: '#34D399' }} />
              </div>
            </div>
          </div>

          {/* Animated SVG Survival Ring */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 6,
              padding: '10px 14px',
              borderRadius: 20,
              backgroundColor: 'rgba(255,255,255,0.08)',
              marginInline: 'auto',
            }}
          >
            <div style={{ position: 'relative', width: 118, height: 118 }}>
              <svg width={118} height={118} viewBox="0 0 118 118" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx={59} cy={59} r={radius} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={10} />
                <circle
                  cx={59}
                  cy={59}
                  r={radius}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={10}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="tpf-ring-arc"
                />
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ ...monoStyle, fontSize: 20, fontWeight: 700 }}>{survivalPct.toFixed(1)}%</span>
                <span style={{ fontSize: 10.5, color: '#A7F3D0', fontWeight: 600 }}>
                  {t('aliveLabel')}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="tpf-studio-pill no-print"
              onClick={() =>
                discussInChat({
                  type: 'chart',
                  chartKind: 'survival',
                  flockId: primaryFlock.id,
                  label: `${primaryFlock.flockNumber} · ${survivalPct.toFixed(1)}% ${t('aliveLabel')}`,
                })
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '4px 10px',
                borderRadius: 9999,
                border: '1px solid rgba(255,255,255,0.22)',
                backgroundColor: 'rgba(255,255,255,0.1)',
                color: '#E6F4EF',
                fontSize: 11,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <MessageCircle size={11} />
              <span>{t('chatDiscussInChat')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* SECTION 2: Interactive Chart Studio */}
      <section style={{ ...focalCardStyle, padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: '#181D1A' }}>
              {t('chartsTitle')}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: '#4B5563' }}>
              {t('chartsSubtitle')}
            </p>
          </div>

          {/* Crystal-Clear Action Strip */}
          <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <ExportBar
              mode="chart"
              chartExportData={chartExportPayload}
              compact
              label={t('exportThisChart')}
            />
            <ExportBar
              mode="full-report"
              flockId={primaryFlock.id}
              compact
              label={t('exportFullReport')}
            />
            <button
              type="button"
              className="tpf-studio-pill"
              onClick={handleDiscussChart}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0 13px',
                height: 34,
                borderRadius: 9999,
                border: '1px solid #A7F3D0',
                backgroundColor: '#ECFDF5',
                color: '#065F46',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <MessageCircle size={13} />
              <span>{t('chatDiscussInChat')}</span>
            </button>
          </div>
        </div>

        {/* Studio Controls Box */}
        <div
          className="no-print"
          style={{
            padding: '14px 16px',
            borderRadius: 18,
            backgroundColor: '#F4F5F0',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {/* Row 1: Flocks to Plot (1 = single flock, 2+ = comparison!) */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <span style={controlLabelStyle}>{t('selectFlocksLabel')}:</span>
            {flocks.map((flock) => {
              const active = plottedIds.includes(flock.id);
              const swatch = colorMap[flock.id];
              return (
                <button
                  key={flock.id}
                  type="button"
                  className="tpf-studio-pill"
                  onClick={() => toggleFlockPlot(flock.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '6px 13px',
                    borderRadius: 9999,
                    border: active ? `1.5px solid ${swatch}` : '1px solid #DCE0D8',
                    backgroundColor: active ? '#FFFFFF' : 'transparent',
                    color: active ? '#181D1A' : '#4B5563',
                    fontSize: 12.5,
                    fontWeight: active ? 700 : 500,
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 9999,
                      backgroundColor: swatch,
                      opacity: active ? 1 : 0.4,
                    }}
                  />
                  <span style={monoStyle}>{flock.flockNumber}</span>
                  <span style={{ fontSize: 11, color: '#6B7280' }}>{flock.shedName}</span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Metric Picker */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <span style={controlLabelStyle}>{t('metricLabel')}:</span>
            {metricOptions.map((opt) => {
              const active = metric === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className="tpf-studio-pill"
                  onClick={() => setMetric(opt.id)}
                  style={{
                    padding: '6px 13px',
                    borderRadius: 9999,
                    border: active ? '1px solid #0A4D3C' : '1px solid #DCE0D8',
                    backgroundColor: active ? '#0A4D3C' : '#FFFFFF',
                    color: active ? '#FFFFFF' : '#374151',
                    fontSize: 12,
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Row 3: Time Range + Align By */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
              <span style={{ ...controlLabelStyle, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Calendar size={13} />
                {t('timeRangeLabel')}:
              </span>
              {(
                [
                  { id: 'all', label: t('rangeAll') },
                  { id: '7', label: t('range7') },
                  { id: '14', label: t('range14') },
                  { id: '30', label: t('range30') },
                  { id: 'custom', label: t('rangeCustom') },
                ] as Array<{ id: TimeRangeMode; label: string }>
              ).map((r) => {
                const active = timeRange === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className="tpf-studio-pill"
                    onClick={() => setTimeRange(r.id)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 9999,
                      border: active ? '1px solid #0A4D3C' : '1px solid #DCE0D8',
                      backgroundColor: active ? '#0A4D3C' : '#FFFFFF',
                      color: active ? '#FFFFFF' : '#374151',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={controlLabelStyle}>{t('alignByLabel')}:</span>
              {(
                [
                  { id: 'age', label: t('alignByAge') },
                  { id: 'date', label: t('alignByDate') },
                ] as Array<{ id: AlignMode; label: string }>
              ).map((a) => {
                const active = alignBy === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    className="tpf-studio-pill"
                    onClick={() => setAlignBy(a.id)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 9999,
                      border: active ? '1px solid #0A4D3C' : '1px solid #DCE0D8',
                      backgroundColor: active ? '#ECFDF5' : '#FFFFFF',
                      color: active ? '#065F46' : '#4B5563',
                      fontSize: 12,
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Custom Range Inputs */}
          {timeRange === 'custom' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingTop: 4 }}>
              {alignBy === 'age' ? (
                <>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151' }}>
                    <span>{t('fromDay')}:</span>
                    <input
                      type="number"
                      min={1}
                      value={fromDay}
                      onChange={(e) => setFromDay(e.target.value)}
                      placeholder="1"
                      style={customInputStyle}
                    />
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151' }}>
                    <span>{t('toDay')}:</span>
                    <input
                      type="number"
                      min={1}
                      value={toDay}
                      onChange={(e) => setToDay(e.target.value)}
                      placeholder="35"
                      style={customInputStyle}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151' }}>
                    <span>{t('fromDate')}:</span>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      style={{ ...customInputStyle, width: 'auto' }}
                    />
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151' }}>
                    <span>{t('toDate')}:</span>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      style={{ ...customInputStyle, width: 'auto' }}
                    />
                  </label>
                </>
              )}
            </div>
          )}
        </div>

        {/* Main Interactive Recharts Canvas */}
        <div style={{ height: 360, direction: 'ltr' }}>
          {chartRows.length === 0 ? (
            <div
              style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                color: '#6B7280',
                fontSize: 13.5,
                textAlign: 'center',
              }}
            >
              <span>{t('noLogsYet')}</span>
              <span style={{ fontSize: 12, color: '#92400E' }}>{t('exportMinLogsHint')}</span>
            </div>
          ) : !isMultiFlock && (metric === 'feed' || metric === 'mortality') ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartRows} margin={{ top: 10, right: 12, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="xLabel"
                  tick={{ fill: '#4B5563', fontSize: 11.5, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: metric === 'feed' ? '#B45309' : '#DC2626', fontSize: 11.5, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fill: metric === 'feed' ? '#0A4D3C' : '#7F1D1D', fontSize: 11.5, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                {metric === 'feed' ? (
                  <>
                    <Bar
                      yAxisId="left"
                      dataKey="dailyFeedBags"
                      name={language === 'ur' ? '24 گھنٹے فیڈ (بوریاں)' : '24h Feed (Bags)'}
                      fill="#D97706"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                      animationDuration={450}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="cumulativeFeedBags"
                      name={language === 'ur' ? 'مجموعی فیڈ (بوریاں)' : 'Cum. Feed (Bags)'}
                      stroke="#0A4D3C"
                      strokeWidth={3}
                      dot={{ r: 3.5, fill: '#0A4D3C', strokeWidth: 0 }}
                      activeDot={{ r: 6, stroke: '#FFFFFF', strokeWidth: 2 }}
                      animationDuration={450}
                    />
                  </>
                ) : (
                  <>
                    <Bar
                      yAxisId="left"
                      dataKey="dailyMortality24h"
                      name={language === 'ur' ? '24 گھنٹے اموات' : '24h Mortality'}
                      fill="#DC2626"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={32}
                      animationDuration={450}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="cumulativeMortality"
                      name={language === 'ur' ? 'مجموعی اموات' : 'Cum. Mortality'}
                      stroke="#7F1D1D"
                      strokeWidth={3}
                      dot={{ r: 3.5, fill: '#7F1D1D', strokeWidth: 0 }}
                      activeDot={{ r: 6, stroke: '#FFFFFF', strokeWidth: 2 }}
                      animationDuration={450}
                    />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartRows} margin={{ top: 10, right: 16, bottom: 4, left: 4 }}>
                <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="xLabel"
                  tick={{ fill: '#4B5563', fontSize: 11.5, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={metric === 'survivalPct' ? ['auto', 100] : ['auto', 'auto']}
                  tick={{ fill: '#4B5563', fontSize: 11.5, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                {!isMultiFlock ? (
                  <Line
                    type="monotone"
                    dataKey={
                      metric === 'feedPerBird'
                        ? 'feedPerBirdKg'
                        : metric === 'mortalityPct'
                        ? 'cumulativeMortalityPct'
                        : 'survivalPct'
                    }
                    name={`${plottedFlocks[0].flockNumber} · ${activeMetricLabel}`}
                    stroke={metric === 'mortalityPct' ? '#DC2626' : '#0D6E52'}
                    strokeWidth={3}
                    dot={{ r: 4 }}
                    activeDot={{ r: 6.5, stroke: '#FFFFFF', strokeWidth: 2 }}
                    animationDuration={450}
                  />
                ) : (
                  plottedFlocks.map((flock) => (
                    <Line
                      key={flock.id}
                      type="monotone"
                      dataKey={flock.id}
                      name={`${flock.flockNumber} (${flock.shedName})`}
                      stroke={colorMap[flock.id]}
                      strokeWidth={2.8}
                      dot={{ r: 3.5, fill: colorMap[flock.id], strokeWidth: 0 }}
                      activeDot={{ r: 6.5, stroke: '#FFFFFF', strokeWidth: 2 }}
                      connectNulls
                      animationDuration={450}
                    />
                  ))
                )}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* SECTION 3: Side-by-Side Comparison Summary Table (when 2+ flocks selected) */}
      {isMultiFlock && (
        <section style={{ ...focalCardStyle, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <h3 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 15.5, fontWeight: 700, color: '#181D1A' }}>
              {language === 'ur' ? 'فلاک موازنہ خلاصہ' : 'Side-by-side comparison summary'}
            </h3>
            <ExportBar mode="comparison" selectedFlockIds={plottedIds} compact />
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 740 }}>
              <thead>
                <tr style={{ backgroundColor: '#F4F5F0', borderBottom: '1px solid #E6E8E2' }}>
                  <th style={thStyle}>{t('colFlock')}</th>
                  <th style={thStyle}>{t('colStatus')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colBirdsPlaced')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colLoggedDays')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colCumFeed')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colFeedPerBird')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colCumMort')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colMortPct')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colRemaining')}</th>
                </tr>
              </thead>
              <tbody>
                {plottedSummaries.map((s, idx) => {
                  const isBest = bestSurvivalFlockId === s.flock.id;
                  return (
                    <tr
                      key={s.flock.id}
                      style={{
                        backgroundColor: isBest ? '#F4FBF7' : '#FFFFFF',
                        borderBottom: idx < plottedSummaries.length - 1 ? '1px solid #F0F2ED' : 'none',
                      }}
                    >
                      <td style={tdStyle}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ width: 9, height: 9, borderRadius: 9999, backgroundColor: colorMap[s.flock.id] }} />
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, ...monoStyle, fontWeight: 700 }}>
                              <span>{s.flock.flockNumber}</span>
                              {isBest && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, padding: '1px 7px', borderRadius: 9999, backgroundColor: '#D1FAE5', color: '#065F46', fontSize: 10, fontFamily: FONT_DISPLAY }}>
                                  <Award size={10} />
                                  {t('bestBadge')}
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: '#6B7280' }}>{s.flock.shedName}</div>
                          </div>
                        </div>
                      </td>
                      <td style={tdStyle}>
                        <span style={{ padding: '2px 9px', borderRadius: 9999, fontSize: 11, fontWeight: 700, backgroundColor: s.flock.status === 'active' ? '#ECFDF5' : '#F3F4F6', color: s.flock.status === 'active' ? '#065F46' : '#4B5563' }}>
                          {s.flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end' }}>{s.flock.initialBirdCount.toLocaleString()}</td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end' }}>{s.loggedDays}/{s.expectedDays} ({s.dataCompletenessPct}%)</td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#0A4D3C', fontWeight: 700 }}>
                        {s.cumulativeFeedBags} ({s.cumulativeFeedKg.toLocaleString()} {t('kgUnit')})
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 700 }}>{s.feedPerBirdKg.toFixed(3)}</td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#DC2626', fontWeight: 700 }}>{s.cumulativeMortality.toLocaleString()}</td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#DC2626', fontWeight: 700 }}>{s.cumulativeMortalityPct}%</td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 700 }}>{s.remainingBirds.toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* SECTION 4: Collapsible Health & Illness Timeline */}
      <section style={{ ...focalCardStyle, overflow: 'hidden' }}>
        <button
          type="button"
          onClick={() => setHealthOpen((v) => !v)}
          style={{
            width: '100%',
            padding: '15px 20px',
            backgroundColor: '#FFFFFF',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            cursor: 'pointer',
            textAlign: 'start',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HeartPulse size={17} style={{ color: '#0A4D3C' }} />
            <span style={{ fontFamily: FONT_DISPLAY, fontSize: 15, fontWeight: 700, color: '#181D1A' }}>
              {t('healthTimelineTitle')} ({primaryFlock.flockNumber})
            </span>
            <span style={{ ...monoStyle, fontSize: 11.5, padding: '2px 9px', borderRadius: 9999, backgroundColor: '#F4F5F0', color: '#4B5563' }}>
              {healthTimelineLogs.length}
            </span>
          </div>
          {healthOpen ? <ChevronUp size={18} color="#4B5563" /> : <ChevronDown size={18} color="#4B5563" />}
        </button>

        {healthOpen && (
          <div style={{ padding: '0 20px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="no-print" style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="tpf-studio-pill"
                onClick={() => setHealthEventsOnly(false)}
                style={{
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  borderRadius: 9999,
                  border: !healthEventsOnly ? '1px solid #0A4D3C' : '1px solid #E2E5DF',
                  backgroundColor: !healthEventsOnly ? '#0A4D3C' : '#F4F5F0',
                  color: !healthEventsOnly ? '#FFFFFF' : '#374151',
                  cursor: 'pointer',
                }}
              >
                {language === 'ur' ? 'تمام نوٹس' : 'All notes'}
              </button>
              <button
                type="button"
                className="tpf-studio-pill"
                onClick={() => setHealthEventsOnly(true)}
                style={{
                  padding: '5px 12px',
                  fontSize: 12,
                  fontWeight: 600,
                  borderRadius: 9999,
                  border: healthEventsOnly ? '1px solid #DC2626' : '1px solid #E2E5DF',
                  backgroundColor: healthEventsOnly ? '#FEF2F2' : '#F4F5F0',
                  color: healthEventsOnly ? '#B91C1C' : '#374151',
                  cursor: 'pointer',
                }}
              >
                {language === 'ur' ? 'بیماری / دوائی / ویکسین' : 'Illness, med & vaccine'}
              </button>
            </div>

            {healthTimelineLogs.length === 0 ? (
              <div style={{ padding: 14, borderRadius: 14, backgroundColor: '#F4F5F0', fontSize: 13, color: '#4B5563' }}>
                {t('noHealthEvents')}
              </div>
            ) : (
              healthTimelineLogs.map((row) => (
                <div
                  key={row.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 14,
                    backgroundColor: '#F4F5F0',
                    display: 'grid',
                    gridTemplateColumns: 'minmax(125px, auto) 1fr auto',
                    gap: 12,
                    alignItems: 'start',
                  }}
                >
                  <div>
                    <div style={{ ...monoStyle, fontSize: 12.5, fontWeight: 700 }}>
                      {t('dayLabel')} {row.flockAgeDay} · {row.date}
                    </div>
                    <div style={{ ...monoStyle, fontSize: 11, color: '#4B5563' }}>
                      {language === 'ur' ? 'اموات' : 'Mort'}: {row.dailyMortality24h} ·{' '}
                      {language === 'ur' ? 'فیڈ' : 'Feed'}: {row.dailyFeedBags}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {row.healthTags.map((tg) => {
                        const st = TAG_STYLES[tg] ?? TAG_STYLES.normal;
                        return (
                          <span key={tg} style={{ padding: '2px 9px', borderRadius: 9999, fontSize: 11, fontWeight: 700, color: st.color, backgroundColor: st.bg }}>
                            {getHealthTagLabel(tg, language)}
                          </span>
                        );
                      })}
                    </div>
                    {row.remarks && (
                      <div dir="auto" style={{ fontSize: 13, lineHeight: 1.7 }}>
                        {row.remarks}
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#6B7280', fontWeight: 600 }}>
                    {row.submittedByName.split(' ')[0]}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  );
};

const statPillStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '6px 13px',
  borderRadius: 9999,
  backgroundColor: '#FFFFFF',
  border: '1px solid #E6E8E2',
  fontSize: 12,
  color: '#4B5563',
};

const controlLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  color: '#4B5563',
  whiteSpace: 'nowrap',
};

const customInputStyle: React.CSSProperties = {
  ...monoStyle,
  width: 74,
  padding: '5px 10px',
  borderRadius: 10,
  border: '1px solid #D1D5DB',
  backgroundColor: '#FFFFFF',
  color: '#181D1A',
  fontSize: 12.5,
};

const thStyle: React.CSSProperties = {
  padding: '10px 12px',
  textAlign: 'start',
  fontSize: 11.5,
  fontWeight: 600,
  color: '#4B5563',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '11px 12px',
  verticalAlign: 'middle',
};

export default ChartsView;
