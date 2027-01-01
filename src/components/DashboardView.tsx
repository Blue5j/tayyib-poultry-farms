import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { ComputedDailyLog, HealthTag } from '../types';
import { ExportBar } from './ExportBar';

export interface DashboardViewProps {
  onJumpToDate?: (flockId: string, date: string) => void;
}

type DateRangeMode = 'all' | '7' | '14' | 'custom';

const FONT_MONO = "'IBM Plex Mono', monospace";

const TAG_STYLES: Record<
  HealthTag,
  { color: string; bg: string; border: string }
> = {
  normal: { color: '#1A1917', bg: '#F4F1EA', border: '#1A1917' },
  illness: { color: '#991B1B', bg: '#FEF2F2', border: '#991B1B' },
  medicine: { color: '#1D4ED8', bg: '#EFF6FF', border: '#1D4ED8' },
  vaccine: { color: '#166534', bg: '#ECFDF3', border: '#166534' },
  weather: { color: '#92400E', bg: '#FEF3C7', border: '#92400E' },
};

const panelStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #1A1917',
  borderRadius: 0,
};

const sectionHeaderStyle: React.CSSProperties = {
  padding: '8px 12px',
  backgroundColor: '#F4F1EA',
  borderBottom: '1px solid #1A1917',
  fontSize: 12,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: '#1A1917',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  flexWrap: 'wrap',
};

const monoStyle: React.CSSProperties = {
  fontFamily: FONT_MONO,
  fontVariantNumeric: 'tabular-nums',
};

interface FeedTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ComputedDailyLog }>;
  lang: 'en' | 'ur';
  bagsShort: string;
  kgShort: string;
  dayLabel: string;
}

const FeedTooltip: React.FC<FeedTooltipProps> = ({
  active,
  payload,
  lang,
  bagsShort,
  kgShort,
  dayLabel,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #1A1917',
        borderRadius: 0,
        padding: '8px 10px',
        fontSize: 12,
        color: '#1A1917',
        minWidth: 190,
      }}
    >
      <div
        style={{
          fontWeight: 700,
          borderBottom: '1px solid #D6D1C4',
          paddingBottom: 4,
          marginBottom: 6,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          ...monoStyle,
        }}
      >
        <span>
          {dayLabel} {row.flockAgeDay}
        </span>
        <span>{row.date}</span>
      </div>
      <div style={{ display: 'grid', gap: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ color: '#166534', fontWeight: 600 }}>
            {lang === 'ur' ? '24 گھنٹے فیڈ' : '24h Feed'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#166534' }}>
            {row.dailyFeedBags} {bagsShort} ({row.dailyFeedKg.toLocaleString()} {kgShort})
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 11, color: '#57534E' }}>
          <span>{lang === 'ur' ? 'دن / رات' : 'Day / Night'}</span>
          <span style={monoStyle}>
            {row.dayFeedBags} + {row.nightFeedBags} {bagsShort}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            borderTop: '1px solid #D6D1C4',
            paddingTop: 4,
          }}
        >
          <span style={{ color: '#14532D', fontWeight: 700 }}>
            {lang === 'ur' ? 'مجموعی فیڈ' : 'Cum. Feed'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#14532D' }}>
            {row.cumulativeFeedBags} {bagsShort} ({row.cumulativeFeedKg.toLocaleString()} {kgShort})
          </span>
        </div>
      </div>
    </div>
  );
};

interface MortalityTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: ComputedDailyLog }>;
  lang: 'en' | 'ur';
  birdsShort: string;
  dayLabel: string;
}

const MortalityTooltip: React.FC<MortalityTooltipProps> = ({
  active,
  payload,
  lang,
  birdsShort,
  dayLabel,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0].payload;
  return (
    <div
      style={{
        backgroundColor: '#FFFFFF',
        border: '1px solid #1A1917',
        borderRadius: 0,
        padding: '8px 10px',
        fontSize: 12,
        color: '#1A1917',
        minWidth: 195,
      }}
    >
      <div
        style={{
          fontWeight: 700,
          borderBottom: '1px solid #D6D1C4',
          paddingBottom: 4,
          marginBottom: 6,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          ...monoStyle,
        }}
      >
        <span>
          {dayLabel} {row.flockAgeDay}
        </span>
        <span>{row.date}</span>
      </div>
      <div style={{ display: 'grid', gap: 4 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ color: '#DC2626', fontWeight: 600 }}>
            {lang === 'ur' ? '24 گھنٹے اموات' : '24h Mortality'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#DC2626' }}>
            {row.dailyMortality24h} {birdsShort} ({row.dailyMortalityPct}%)
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 11, color: '#57534E' }}>
          <span>{lang === 'ur' ? 'دن / رات' : 'Day / Night'}</span>
          <span style={monoStyle}>
            {row.dayMortalityVal} + {row.nightMortalityVal}
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            borderTop: '1px solid #D6D1C4',
            paddingTop: 4,
          }}
        >
          <span style={{ color: '#7F1D1D', fontWeight: 700 }}>
            {lang === 'ur' ? 'مجموعی اموات' : 'Cum. Mortality'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#7F1D1D' }}>
            {row.cumulativeMortality} ({row.cumulativeMortalityPct}%)
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 11 }}>
          <span>{lang === 'ur' ? 'باقی پرندے' : 'Remaining'}</span>
          <span style={{ ...monoStyle, fontWeight: 600 }}>
            {row.remainingBirds.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onJumpToDate }) => {
  const {
    sheds,
    flocks,
    language,
    t,
    selectedFlockId,
    setSelectedFlockId,
    getComputedLogs,
    getFlockSummary,
  } = useFarmStore();

  const [rangeMode, setRangeMode] = useState<DateRangeMode>('all');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [showMissingList, setShowMissingList] = useState<boolean>(false);
  const [healthEventsOnly, setHealthEventsOnly] = useState<boolean>(false);

  const activeFlock = useMemo(
    () => flocks.find((f) => f.id === selectedFlockId) ?? flocks[0] ?? null,
    [flocks, selectedFlockId]
  );

  const computedLogs = useMemo(
    () => (activeFlock ? getComputedLogs(activeFlock.id) : []),
    [activeFlock, getComputedLogs]
  );

  const summary = useMemo(
    () => (activeFlock ? getFlockSummary(activeFlock.id) : null),
    [activeFlock, getFlockSummary]
  );

  const activeFlockCount = useMemo(
    () => flocks.filter((f) => f.status === 'active').length,
    [flocks]
  );
  const completedFlockCount = useMemo(
    () => flocks.filter((f) => f.status === 'closed').length,
    [flocks]
  );

  const filteredLogs = useMemo(() => {
    if (rangeMode === 'all') return computedLogs;
    if (rangeMode === '7') return computedLogs.slice(-7);
    if (rangeMode === '14') return computedLogs.slice(-14);
    return computedLogs.filter((row) => {
      if (customStart && row.date < customStart) return false;
      if (customEnd && row.date > customEnd) return false;
      return true;
    });
  }, [computedLogs, rangeMode, customStart, customEnd]);

  const chartData = useMemo(
    () =>
      filteredLogs.map((row) => ({
        ...row,
        axisLabel: `${language === 'ur' ? 'دن' : 'D'}${row.flockAgeDay}`,
      })),
    [filteredLogs, language]
  );

  const healthTimelineLogs = useMemo(() => {
    return computedLogs.filter((row) => {
      const hasNonNormalTag = row.healthTags.some((tg) => tg !== 'normal');
      const hasRemarks = row.remarks.trim().length > 0;
      if (healthEventsOnly) return hasNonNormalTag;
      return hasNonNormalTag || hasRemarks;
    });
  }, [computedLogs, healthEventsOnly]);

  if (!activeFlock || !summary) {
    return (
      <div style={{ ...panelStyle, padding: 20 }}>
        <p style={{ margin: 0, fontSize: 14 }}>{t('noLogsYet')}</p>
      </div>
    );
  }

  const missingCount = summary.missingDates.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 1. Overall Farm Strip (4 Crisp Ledger KPI Cells) */}
      <section style={panelStyle}>
        <div style={sectionHeaderStyle}>
          <span>{t('overallFarmStrip')}</span>
          <span style={{ ...monoStyle, fontSize: 11, fontWeight: 500, color: '#57534E' }}>
            {language === 'ur' ? 'طیب پولٹری فارمز · وہاڑی' : 'Tayyib Poultry Farms · Vehari'}
          </span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          }}
        >
          <div style={{ padding: '10px 12px', borderInlineEnd: '1px solid #D6D1C4', borderBottom: '1px solid #D6D1C4' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#57534E', textTransform: 'uppercase' }}>
              {t('totalSheds')}
            </div>
            <div style={{ ...monoStyle, fontSize: 22, fontWeight: 700, marginTop: 4 }}>
              {sheds.length}
            </div>
          </div>

          <div style={{ padding: '10px 12px', borderInlineEnd: '1px solid #D6D1C4', borderBottom: '1px solid #D6D1C4' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#57534E', textTransform: 'uppercase' }}>
              {t('activeFlocks')}
            </div>
            <div style={{ ...monoStyle, fontSize: 22, fontWeight: 700, marginTop: 4, color: '#166534' }}>
              {activeFlockCount}
            </div>
          </div>

          <div style={{ padding: '10px 12px', borderInlineEnd: '1px solid #D6D1C4', borderBottom: '1px solid #D6D1C4' }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: '#57534E', textTransform: 'uppercase' }}>
              {t('completedFlocks')}
            </div>
            <div style={{ ...monoStyle, fontSize: 22, fontWeight: 700, marginTop: 4 }}>
              {completedFlockCount}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMissingList((v) => !v)}
            style={{
              textAlign: 'start',
              padding: '10px 12px',
              backgroundColor: missingCount > 0 ? '#FEF3C7' : '#FFFFFF',
              border: 'none',
              borderBottom: '1px solid #D6D1C4',
              cursor: 'pointer',
              color: missingCount > 0 ? '#92400E' : '#1A1917',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
              }}
            >
              <span>
                {t('missingLogs')} ({activeFlock.flockNumber})
              </span>
              {missingCount > 0 &&
                (showMissingList ? <ChevronUp size={14} /> : <ChevronDown size={14} />)}
            </div>
            <div
              style={{
                ...monoStyle,
                fontSize: 22,
                fontWeight: 700,
                marginTop: 4,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {missingCount > 0 && <AlertTriangle size={16} strokeWidth={2.2} />}
              <span>{missingCount}</span>
            </div>
          </button>
        </div>

        {showMissingList && (
          <div
            style={{
              padding: '10px 12px',
              backgroundColor: missingCount > 0 ? '#FEF3C7' : '#ECFDF3',
              borderTop: '1px solid #1A1917',
              color: missingCount > 0 ? '#92400E' : '#166534',
              fontSize: 12,
            }}
          >
            {missingCount === 0 ? (
              <span>{t('noMissingDates')}</span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong style={{ fontSize: 12 }}>
                  {t('missingDatesTitle')} — {activeFlock.flockNumber}:
                </strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {summary.missingDates.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onJumpToDate?.(activeFlock.id, d)}
                      style={{
                        ...monoStyle,
                        padding: '4px 8px',
                        fontSize: 12,
                        fontWeight: 600,
                        backgroundColor: '#FFFFFF',
                        color: '#92400E',
                        border: '1px solid #92400E',
                        borderRadius: 0,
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
      </section>

      {/* 2. Individual Flock Selector + Metadata Bar + ExportBar */}
      <section style={panelStyle}>
        <div
          style={{
            padding: '10px 12px',
            backgroundColor: '#F4F1EA',
            borderBottom: '1px solid #1A1917',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label
              htmlFor="dashboard-flock-select"
              style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase' }}
            >
              {t('selectFlock')}:
            </label>
            <select
              id="dashboard-flock-select"
              value={activeFlock.id}
              onChange={(e) => setSelectedFlockId(e.target.value)}
              style={{
                ...monoStyle,
                padding: '6px 10px',
                minHeight: 36,
                backgroundColor: '#FFFFFF',
                color: '#1A1917',
                border: '1px solid #1A1917',
                borderRadius: 2,
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {flocks.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.flockNumber} — {f.shedName} (
                  {f.status === 'active' ? t('statusActive') : t('statusClosed')})
                </option>
              ))}
            </select>
            <span
              style={{
                padding: '3px 8px',
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                border:
                  activeFlock.status === 'active'
                    ? '1px solid #166534'
                    : '1px solid #1A1917',
                backgroundColor:
                  activeFlock.status === 'active' ? '#ECFDF3' : '#FFFFFF',
                color: activeFlock.status === 'active' ? '#166534' : '#1A1917',
              }}
            >
              {activeFlock.status === 'active' ? t('statusActive') : t('statusClosed')}
            </span>
          </div>

          <ExportBar mode="dashboard" flockId={activeFlock.id} />
        </div>

        {/* Metadata Bar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
            borderBottom: '1px solid #1A1917',
            backgroundColor: '#FFFFFF',
          }}
        >
          {[
            { label: t('colFlock'), value: activeFlock.flockNumber, mono: true },
            { label: language === 'ur' ? 'شیڈ' : 'Shed', value: activeFlock.shedName },
            { label: t('placementDate'), value: activeFlock.placementDate, mono: true },
            { label: t('breed'), value: activeFlock.breed },
            { label: t('supplier'), value: activeFlock.docSupplier },
            { label: t('supervisor'), value: activeFlock.supervisorName },
          ].map((item, idx) => (
            <div
              key={idx}
              style={{
                padding: '8px 12px',
                borderInlineEnd: '1px solid #D6D1C4',
                borderBottom: '1px solid #D6D1C4',
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 700, color: '#57534E', textTransform: 'uppercase' }}>
                {item.label}
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  marginTop: 2,
                  ...(item.mono ? monoStyle : {}),
                }}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {/* 3. 4 Flock KPI Cells */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          }}
        >
          {/* Current Age */}
          <div style={{ padding: '12px 14px', borderInlineEnd: '1px solid #D6D1C4', borderBottom: '1px solid #D6D1C4' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#57534E', textTransform: 'uppercase' }}>
              {t('currentAge')}
            </div>
            <div style={{ ...monoStyle, fontSize: 24, fontWeight: 700, marginTop: 4 }}>
              {t('dayLabel')} {summary.currentAgeDay}
            </div>
            <div style={{ ...monoStyle, fontSize: 11, color: '#57534E', marginTop: 3 }}>
              {summary.loggedDays}/{summary.expectedDays} {t('colLoggedDays')} ({summary.dataCompletenessPct}%)
            </div>
          </div>

          {/* Cumulative Feed */}
          <div
            style={{
              padding: '12px 14px',
              backgroundColor: '#ECFDF3',
              borderInlineEnd: '1px solid #D6D1C4',
              borderBottom: '1px solid #D6D1C4',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: '#166534', textTransform: 'uppercase' }}>
              {t('cumFeedKpi')}
            </div>
            <div style={{ ...monoStyle, fontSize: 24, fontWeight: 700, color: '#14532D', marginTop: 4 }}>
              {summary.cumulativeFeedBags} <span style={{ fontSize: 13 }}>{t('bagsShort')}</span>
            </div>
            <div style={{ ...monoStyle, fontSize: 12, color: '#166534', fontWeight: 600, marginTop: 3 }}>
              {summary.cumulativeFeedKg.toLocaleString()} {t('kgShort')} · {summary.feedPerBirdKg.toFixed(3)}{' '}
              {t('kgShort')}/{language === 'ur' ? 'پرندہ' : 'bird'}
            </div>
          </div>

          {/* Cumulative Mortality (exact latest logged day!) */}
          <div
            style={{
              padding: '12px 14px',
              backgroundColor: '#FEF2F2',
              borderInlineEnd: '1px solid #D6D1C4',
              borderBottom: '1px solid #D6D1C4',
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: '#991B1B', textTransform: 'uppercase' }}>
              {t('cumMortalityKpi')}
            </div>
            <div style={{ ...monoStyle, fontSize: 24, fontWeight: 700, color: '#7F1D1D', marginTop: 4 }}>
              {summary.cumulativeMortality.toLocaleString()}{' '}
              <span style={{ fontSize: 13 }}>{t('birdsShort')}</span>
            </div>
            <div style={{ ...monoStyle, fontSize: 12, color: '#991B1B', fontWeight: 600, marginTop: 3 }}>
              {summary.cumulativeMortalityPct}%{' '}
              {summary.latestLoggedAgeDay > 0
                ? `(${t('atDay')} ${summary.latestLoggedAgeDay})`
                : ''}
            </div>
          </div>

          {/* Remaining Birds */}
          <div style={{ padding: '12px 14px', borderBottom: '1px solid #D6D1C4' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#57534E', textTransform: 'uppercase' }}>
              {t('remainingBirdsKpi')}
            </div>
            <div style={{ ...monoStyle, fontSize: 24, fontWeight: 700, marginTop: 4 }}>
              {summary.remainingBirds.toLocaleString()}
            </div>
            <div style={{ ...monoStyle, fontSize: 12, color: '#57534E', marginTop: 3 }}>
              / {activeFlock.initialBirdCount.toLocaleString()} {t('birdsPlaced')}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Date Range Filter Bar */}
      <div
        className="no-print"
        style={{
          ...panelStyle,
          padding: '8px 12px',
          backgroundColor: '#F4F1EA',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <Calendar size={14} strokeWidth={2} />
          {(
            [
              { id: 'all', label: t('rangeAll') },
              { id: '7', label: t('range7') },
              { id: '14', label: t('range14') },
              { id: 'custom', label: t('rangeCustom') },
            ] as Array<{ id: DateRangeMode; label: string }>
          ).map((btn) => {
            const active = rangeMode === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setRangeMode(btn.id)}
                style={{
                  padding: '5px 10px',
                  minHeight: 32,
                  fontSize: 12,
                  fontWeight: 700,
                  border: '1px solid #1A1917',
                  borderRadius: 0,
                  cursor: 'pointer',
                  backgroundColor: active ? '#1A1917' : '#FFFFFF',
                  color: active ? '#F4F1EA' : '#1A1917',
                }}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        {rangeMode === 'custom' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              aria-label="Start date"
              style={{
                ...monoStyle,
                padding: '4px 8px',
                border: '1px solid #1A1917',
                borderRadius: 2,
                backgroundColor: '#FFFFFF',
                fontSize: 12,
              }}
            />
            <span style={{ fontSize: 12, fontWeight: 700 }}>→</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              aria-label="End date"
              style={{
                ...monoStyle,
                padding: '4px 8px',
                border: '1px solid #1A1917',
                borderRadius: 2,
                backgroundColor: '#FFFFFF',
                fontSize: 12,
              }}
            />
          </div>
        )}
      </div>

      {/* 5. Two Interactive Recharts Dual-Axis Charts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 14,
        }}
      >
        {/* Chart 1: Daily & Cumulative Feed */}
        <section style={panelStyle}>
          <div style={sectionHeaderStyle}>
            <span>{t('feedChartTitle')}</span>
            <span style={{ ...monoStyle, fontSize: 11, color: '#166534' }}>
              {t('unitBags')} / {t('unitKg')}
            </span>
          </div>
          <div style={{ padding: '12px 10px 8px 4px', height: 290, direction: 'ltr' }}>
            {chartData.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#57534E' }}>
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="#D6D1C4" strokeDasharray="2 2" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#1A1917', fontSize: 11, fontFamily: FONT_MONO }}
                    stroke="#1A1917"
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#166534', fontSize: 11, fontFamily: FONT_MONO }}
                    stroke="#166534"
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#14532D', fontSize: 11, fontFamily: FONT_MONO }}
                    stroke="#14532D"
                    width={44}
                  />
                  <Tooltip
                    content={
                      <FeedTooltip
                        lang={language}
                        bagsShort={t('bagsShort')}
                        kgShort={t('kgShort')}
                        dayLabel={t('dayLabel')}
                      />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 11, fontFamily: FONT_MONO }} />
                  <Bar
                    yAxisId="left"
                    dataKey="dailyFeedBags"
                    name={language === 'ur' ? '24 گھنٹے فیڈ (بوریاں)' : '24h Feed (Bags)'}
                    fill="#166534"
                    maxBarSize={32}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeFeedBags"
                    name={language === 'ur' ? 'مجموعی فیڈ (بوریاں)' : 'Cum. Feed (Bags)'}
                    stroke="#14532D"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#14532D', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#14532D' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Chart 2: Daily & Cumulative Mortality */}
        <section style={panelStyle}>
          <div style={sectionHeaderStyle}>
            <span>{t('mortalityChartTitle')}</span>
            <span style={{ ...monoStyle, fontSize: 11, color: '#991B1B' }}>
              {t('birdsShort')} / %
            </span>
          </div>
          <div style={{ padding: '12px 10px 8px 4px', height: 290, direction: 'ltr' }}>
            {chartData.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#57534E' }}>
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="#D6D1C4" strokeDasharray="2 2" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#1A1917', fontSize: 11, fontFamily: FONT_MONO }}
                    stroke="#1A1917"
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#DC2626', fontSize: 11, fontFamily: FONT_MONO }}
                    stroke="#DC2626"
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#7F1D1D', fontSize: 11, fontFamily: FONT_MONO }}
                    stroke="#7F1D1D"
                    width={44}
                  />
                  <Tooltip
                    content={
                      <MortalityTooltip
                        lang={language}
                        birdsShort={t('birdsShort')}
                        dayLabel={t('dayLabel')}
                      />
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 11, fontFamily: FONT_MONO }} />
                  <Bar
                    yAxisId="left"
                    dataKey="dailyMortality24h"
                    name={language === 'ur' ? '24 گھنٹے اموات' : '24h Mortality'}
                    fill="#DC2626"
                    maxBarSize={32}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeMortality"
                    name={language === 'ur' ? 'مجموعی اموات' : 'Cum. Mortality'}
                    stroke="#7F1D1D"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#7F1D1D', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#7F1D1D' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* 6. Health & Illness Timeline Strip */}
      <section style={panelStyle}>
        <div style={sectionHeaderStyle}>
          <span>{t('healthTimelineTitle')}</span>
          <div className="no-print" style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setHealthEventsOnly(false)}
              style={{
                padding: '3px 8px',
                fontSize: 11,
                fontWeight: 700,
                border: '1px solid #1A1917',
                borderRadius: 0,
                cursor: 'pointer',
                backgroundColor: !healthEventsOnly ? '#1A1917' : '#FFFFFF',
                color: !healthEventsOnly ? '#F4F1EA' : '#1A1917',
              }}
            >
              {language === 'ur' ? 'تمام نوٹس' : 'All Notes'}
            </button>
            <button
              type="button"
              onClick={() => setHealthEventsOnly(true)}
              style={{
                padding: '3px 8px',
                fontSize: 11,
                fontWeight: 700,
                border: '1px solid #1A1917',
                borderRadius: 0,
                cursor: 'pointer',
                backgroundColor: healthEventsOnly ? '#991B1B' : '#FFFFFF',
                color: healthEventsOnly ? '#FFFFFF' : '#1A1917',
              }}
            >
              {language === 'ur' ? 'بیماری / دوائی / ویکسین' : 'Illness / Med / Vaccine'}
            </button>
          </div>
        </div>

        {healthTimelineLogs.length === 0 ? (
          <div style={{ padding: '14px 12px', fontSize: 13, color: '#57534E' }}>
            {t('noHealthEvents')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {healthTimelineLogs.map((row, idx) => (
              <div
                key={row.id}
                style={{
                  padding: '10px 12px',
                  borderBottom:
                    idx < healthTimelineLogs.length - 1 ? '1px solid #D6D1C4' : 'none',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(115px, auto) 1fr auto',
                  gap: 10,
                  alignItems: 'start',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ ...monoStyle, fontSize: 12, fontWeight: 700 }}>
                    {t('dayLabel')} {row.flockAgeDay} · {row.date}
                  </span>
                  <span style={{ ...monoStyle, fontSize: 11, color: '#57534E' }}>
                    {language === 'ur' ? 'اموات' : 'Mort'}: {row.dailyMortality24h} |{' '}
                    {language === 'ur' ? 'فیڈ' : 'Feed'}: {row.dailyFeedBags}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {row.healthTags.map((tg) => {
                      const st = TAG_STYLES[tg] ?? TAG_STYLES.normal;
                      return (
                        <span
                          key={tg}
                          style={{
                            padding: '2px 7px',
                            fontSize: 11,
                            fontWeight: 700,
                            color: st.color,
                            backgroundColor: st.bg,
                            border: `1px solid ${st.border}`,
                          }}
                        >
                          {getHealthTagLabel(tg, language)}
                        </span>
                      );
                    })}
                  </div>
                  {row.remarks && (
                    <div
                      dir="auto"
                      style={{
                        fontSize: 13,
                        color: '#1A1917',
                        lineHeight: 1.5,
                      }}
                    >
                      {row.remarks}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    ...monoStyle,
                    fontSize: 11,
                    color: '#57534E',
                    textAlign: 'end',
                  }}
                >
                  {row.submittedByName.split(' ')[0]}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default DashboardView;
