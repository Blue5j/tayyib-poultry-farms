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
import { AlertTriangle, BarChart3, Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import { getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { ComputedDailyLog, HealthTag } from '../types';
import { ExportBar } from './ExportBar';

export interface DashboardViewProps {
  onJumpToDate?: (flockId: string, date: string) => void;
}

type DateRangeMode = 'all' | '7' | '14' | 'custom';

const FONT_MONO = "'Roboto Mono', monospace";

const TAG_STYLES: Record<HealthTag, { color: string; bg: string }> = {
  normal: { color: '#5F6368', bg: '#F1F3F4' },
  illness: { color: '#C5221F', bg: '#FCE8E6' },
  medicine: { color: '#1A73E8', bg: '#E8F0FE' },
  vaccine: { color: '#137333', bg: '#E6F4EA' },
  weather: { color: '#B06000', bg: '#FEF7E0' },
};

const cardStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #DADCE0',
  borderRadius: 12,
  boxShadow: '0 1px 2px rgba(60, 64, 67, 0.08)',
};

const cardHeaderStyle: React.CSSProperties = {
  padding: '14px 20px',
  borderBottom: '1px solid #E8EAED',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  flexWrap: 'wrap',
};

const cardTitleStyle: React.CSSProperties = {
  fontSize: 15,
  fontWeight: 600,
  color: '#202124',
  margin: 0,
};

const monoStyle: React.CSSProperties = {
  fontFamily: FONT_MONO,
  fontVariantNumeric: 'tabular-nums',
};

const tooltipContainerStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #DADCE0',
  borderRadius: 8,
  boxShadow: '0 4px 12px rgba(60, 64, 67, 0.15)',
  padding: '10px 12px',
  fontSize: 12,
  color: '#202124',
  minWidth: 205,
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
    <div style={tooltipContainerStyle}>
      <div
        style={{
          fontWeight: 600,
          borderBottom: '1px solid #E8EAED',
          paddingBottom: 6,
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          color: '#202124',
          ...monoStyle,
        }}
      >
        <span>
          {dayLabel} {row.flockAgeDay}
        </span>
        <span style={{ color: '#5F6368', fontWeight: 500 }}>{row.date}</span>
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ color: '#137333', fontWeight: 500 }}>
            {lang === 'ur' ? '24 گھنٹے فیڈ' : '24h feed'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 600, color: '#137333' }}>
            {row.dailyFeedBags} {bagsShort} ({row.dailyFeedKg.toLocaleString()} {kgShort})
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 11, color: '#5F6368' }}>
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
            borderTop: '1px solid #E8EAED',
            paddingTop: 6,
          }}
        >
          <span style={{ color: '#084C38', fontWeight: 600 }}>
            {lang === 'ur' ? 'مجموعی فیڈ' : 'Cumulative feed'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 600, color: '#084C38' }}>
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
    <div style={tooltipContainerStyle}>
      <div
        style={{
          fontWeight: 600,
          borderBottom: '1px solid #E8EAED',
          paddingBottom: 6,
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          color: '#202124',
          ...monoStyle,
        }}
      >
        <span>
          {dayLabel} {row.flockAgeDay}
        </span>
        <span style={{ color: '#5F6368', fontWeight: 500 }}>{row.date}</span>
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ color: '#C5221F', fontWeight: 500 }}>
            {lang === 'ur' ? '24 گھنٹے اموات' : '24h mortality'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 600, color: '#C5221F' }}>
            {row.dailyMortality24h} {birdsShort} ({row.dailyMortalityPct}%)
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 11, color: '#5F6368' }}>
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
            borderTop: '1px solid #E8EAED',
            paddingTop: 6,
          }}
        >
          <span style={{ color: '#A50E0E', fontWeight: 600 }}>
            {lang === 'ur' ? 'مجموعی اموات' : 'Cumulative mortality'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 600, color: '#A50E0E' }}>
            {row.cumulativeMortality} ({row.cumulativeMortalityPct}%)
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 11, color: '#5F6368' }}>
          <span>{lang === 'ur' ? 'باقی پرندے' : 'Remaining birds'}</span>
          <span style={{ ...monoStyle, fontWeight: 600, color: '#202124' }}>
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Overall Farm KPI Strip even when 0 flocks exist */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ ...cardStyle, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('totalSheds')}
            </div>
            <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#202124', marginTop: 6 }}>
              {sheds.length}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('activeFlocks')}
            </div>
            <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#0D6E52', marginTop: 6 }}>
              0
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('completedFlocks')}
            </div>
            <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#202124', marginTop: 6 }}>
              0
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('missingLogs')}
            </div>
            <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#202124', marginTop: 6 }}>
              0
            </div>
          </div>
        </section>

        <section
          style={{
            ...cardStyle,
            padding: '40px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              backgroundColor: '#E6F4EF',
              color: '#0D6E52',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BarChart3 size={24} strokeWidth={1.8} />
          </div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#202124' }}>
            {language === 'ur' ? 'ابھی تک کوئی فلاک شامل نہیں کیا گیا' : 'No flocks created yet'}
          </h2>
          <p
            style={{
              margin: 0,
              maxWidth: 460,
              fontSize: 14,
              lineHeight: language === 'ur' ? 1.8 : 1.6,
              color: '#5F6368',
            }}
          >
            {language === 'ur'
              ? 'اپنا پہلا فلاک بنانے کے لیے ایڈمن موڈ کھولیں اور ایڈمن ٹیب میں جائیں۔ روزانہ لاگ درج ہوتے ہی فیڈ، اموات کے گراف اور صحت کی ٹائم لائن یہاں ظاہر ہوگی۔'
              : 'Unlock Admin Mode and open the Admin tab to create your first flock. Once daily logs are recorded, feed trends, mortality charts, and health timelines will appear here.'}
          </p>
        </section>
      </div>
    );
  }

  const missingCount = summary.missingDates.length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* 1. Overall Farm KPI Strip (4 Enterprise Cards) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ ...cardStyle, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('totalSheds')}
            </div>
            <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#202124', marginTop: 6 }}>
              {sheds.length}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('activeFlocks')}
            </div>
            <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#0D6E52', marginTop: 6 }}>
              {activeFlockCount}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: '16px 20px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('completedFlocks')}
            </div>
            <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#202124', marginTop: 6 }}>
              {completedFlockCount}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMissingList((v) => !v)}
            style={{
              ...cardStyle,
              textAlign: 'start',
              padding: '16px 20px',
              backgroundColor: missingCount > 0 ? '#FEF7E0' : '#FFFFFF',
              borderColor: missingCount > 0 ? '#F9DF9B' : '#DADCE0',
              cursor: 'pointer',
              color: missingCount > 0 ? '#B06000' : '#202124',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 13,
                fontWeight: 500,
                color: missingCount > 0 ? '#B06000' : '#5F6368',
              }}
            >
              <span>
                {t('missingLogs')} ({activeFlock.flockNumber})
              </span>
              {missingCount > 0 &&
                (showMissingList ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
            </div>
            <div
              style={{
                ...monoStyle,
                fontSize: 28,
                fontWeight: 600,
                marginTop: 6,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {missingCount > 0 && <AlertTriangle size={20} strokeWidth={2} />}
              <span>{missingCount}</span>
            </div>
          </button>
        </div>

        {showMissingList && (
          <div
            style={{
              padding: '12px 16px',
              backgroundColor: missingCount > 0 ? '#FEF7E0' : '#E6F4EA',
              border: `1px solid ${missingCount > 0 ? '#F9DF9B' : '#CEEAD6'}`,
              borderRadius: 12,
              color: missingCount > 0 ? '#B06000' : '#137333',
              fontSize: 13,
            }}
          >
            {missingCount === 0 ? (
              <span>{t('noMissingDates')}</span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontWeight: 600 }}>
                  {t('missingDatesTitle')} — {activeFlock.flockNumber}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {summary.missingDates.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onJumpToDate?.(activeFlock.id, d)}
                      style={{
                        ...monoStyle,
                        padding: '5px 12px',
                        fontSize: 12,
                        fontWeight: 500,
                        backgroundColor: '#FFFFFF',
                        color: '#B06000',
                        border: '1px solid #F0C36D',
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
      </section>

      {/* 2. Individual Flock Selector + Metadata + ExportBar */}
      <section style={cardStyle}>
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #E8EAED',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label
              htmlFor="dashboard-flock-select"
              style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}
            >
              {t('selectFlock')}
            </label>
            <select
              id="dashboard-flock-select"
              value={activeFlock.id}
              onChange={(e) => setSelectedFlockId(e.target.value)}
              style={{
                ...monoStyle,
                padding: '0 12px',
                height: 38,
                backgroundColor: '#FFFFFF',
                color: '#202124',
                border: '1px solid #DADCE0',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 600,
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
                padding: '4px 10px',
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 9999,
                backgroundColor: activeFlock.status === 'active' ? '#E6F4EA' : '#F1F3F4',
                color: activeFlock.status === 'active' ? '#137333' : '#5F6368',
              }}
            >
              {activeFlock.status === 'active' ? t('statusActive') : t('statusClosed')}
            </span>
          </div>

          <ExportBar mode="dashboard" flockId={activeFlock.id} />
        </div>

        {/* Clean Metadata Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            padding: '12px 20px',
            gap: '10px 16px',
            backgroundColor: '#F8F9FA',
            borderBottomLeftRadius: 12,
            borderBottomRightRadius: 12,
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
            <div key={idx}>
              <div style={{ fontSize: 11, fontWeight: 500, color: '#5F6368' }}>
                {item.label}
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#202124',
                  marginTop: 2,
                  ...(item.mono ? monoStyle : {}),
                }}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 4 Flock KPI Summary Cards */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 12,
        }}
      >
        {/* Current Age */}
        <div style={{ ...cardStyle, padding: '16px 20px' }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
            {t('currentAge')}
          </div>
          <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#202124', marginTop: 6 }}>
            {t('dayLabel')} {summary.currentAgeDay}
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: '#5F6368', marginTop: 6 }}>
            {summary.loggedDays}/{summary.expectedDays} {t('colLoggedDays')} · {summary.dataCompletenessPct}%
          </div>
        </div>

        {/* Cumulative Feed */}
        <div style={{ ...cardStyle, padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('cumFeedKpi')}
            </span>
            <span
              style={{
                padding: '2px 8px',
                borderRadius: 9999,
                backgroundColor: '#E6F4EA',
                color: '#137333',
                fontSize: 11,
                fontWeight: 600,
                ...monoStyle,
              }}
            >
              {summary.feedPerBirdKg.toFixed(3)} {t('kgShort')}/{language === 'ur' ? 'پرندہ' : 'bird'}
            </span>
          </div>
          <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#137333', marginTop: 6 }}>
            {summary.cumulativeFeedBags}{' '}
            <span style={{ fontSize: 14, fontWeight: 500 }}>{t('bagsShort')}</span>
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: '#5F6368', marginTop: 6 }}>
            {summary.cumulativeFeedKg.toLocaleString()} {t('kgShort')}
          </div>
        </div>

        {/* Cumulative Mortality */}
        <div style={{ ...cardStyle, padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
              {t('cumMortalityKpi')}
            </span>
            <span
              style={{
                padding: '2px 8px',
                borderRadius: 9999,
                backgroundColor: '#FCE8E6',
                color: '#C5221F',
                fontSize: 11,
                fontWeight: 600,
                ...monoStyle,
              }}
            >
              {summary.cumulativeMortalityPct}%
            </span>
          </div>
          <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#C5221F', marginTop: 6 }}>
            {summary.cumulativeMortality.toLocaleString()}{' '}
            <span style={{ fontSize: 14, fontWeight: 500 }}>{t('birdsShort')}</span>
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: '#5F6368', marginTop: 6 }}>
            {summary.latestLoggedAgeDay > 0
              ? `${summary.cumulativeMortalityPct}% (${t('atDay')} ${summary.latestLoggedAgeDay})`
              : '0%'}
          </div>
        </div>

        {/* Remaining Birds */}
        <div style={{ ...cardStyle, padding: '16px 20px' }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: '#5F6368' }}>
            {t('remainingBirdsKpi')}
          </div>
          <div style={{ ...monoStyle, fontSize: 28, fontWeight: 600, color: '#202124', marginTop: 6 }}>
            {summary.remainingBirds.toLocaleString()}
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: '#5F6368', marginTop: 6 }}>
            / {activeFlock.initialBirdCount.toLocaleString()} {t('birdsPlaced')}
          </div>
        </div>
      </section>

      {/* 4. Date Range Filter Segmented Pills */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: 4,
            backgroundColor: '#F1F3F4',
            borderRadius: 9999,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ display: 'inline-flex', paddingInlineStart: 8, paddingInlineEnd: 4, color: '#5F6368' }}>
            <Calendar size={14} strokeWidth={2} />
          </span>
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
                  padding: '6px 14px',
                  fontSize: 12,
                  fontWeight: active ? 600 : 500,
                  border: 'none',
                  borderRadius: 9999,
                  cursor: 'pointer',
                  backgroundColor: active ? '#FFFFFF' : 'transparent',
                  color: active ? '#0D6E52' : '#5F6368',
                  boxShadow: active ? '0 1px 2px rgba(60, 64, 67, 0.14)' : 'none',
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
                padding: '6px 10px',
                border: '1px solid #DADCE0',
                borderRadius: 8,
                backgroundColor: '#FFFFFF',
                color: '#202124',
                fontSize: 12,
              }}
            />
            <span style={{ fontSize: 12, color: '#5F6368' }}>→</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              aria-label="End date"
              style={{
                ...monoStyle,
                padding: '6px 10px',
                border: '1px solid #DADCE0',
                borderRadius: 8,
                backgroundColor: '#FFFFFF',
                color: '#202124',
                fontSize: 12,
              }}
            />
          </div>
        )}
      </div>

      {/* 5. Two Airy Recharts Dual-Axis Charts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 16,
        }}
      >
        {/* Chart 1: Daily & Cumulative Feed */}
        <section style={cardStyle}>
          <div style={cardHeaderStyle}>
            <h3 style={cardTitleStyle}>{t('feedChartTitle')}</h3>
            <span
              style={{
                ...monoStyle,
                fontSize: 11,
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: 9999,
                backgroundColor: '#E6F4EA',
                color: '#137333',
              }}
            >
              {t('unitBags')} / {t('unitKg')}
            </span>
          </div>
          <div style={{ padding: '16px 12px 12px 4px', height: 300, direction: 'ltr' }}>
            {chartData.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#5F6368' }}>
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="#E8EAED" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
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
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="dailyFeedBags"
                    name={language === 'ur' ? '24 گھنٹے فیڈ (بوریاں)' : '24h Feed (Bags)'}
                    fill="#137333"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeFeedBags"
                    name={language === 'ur' ? 'مجموعی فیڈ (بوریاں)' : 'Cum. Feed (Bags)'}
                    stroke="#084C38"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#084C38', strokeWidth: 0 }}
                    activeDot={{ r: 5.5, fill: '#0D6E52', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Chart 2: Daily & Cumulative Mortality */}
        <section style={cardStyle}>
          <div style={cardHeaderStyle}>
            <h3 style={cardTitleStyle}>{t('mortalityChartTitle')}</h3>
            <span
              style={{
                ...monoStyle,
                fontSize: 11,
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: 9999,
                backgroundColor: '#FCE8E6',
                color: '#C5221F',
              }}
            >
              {t('birdsShort')} / %
            </span>
          </div>
          <div style={{ padding: '16px 12px 12px 4px', height: 300, direction: 'ltr' }}>
            {chartData.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#5F6368' }}>
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="#E8EAED" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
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
                  <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="dailyMortality24h"
                    name={language === 'ur' ? '24 گھنٹے اموات' : '24h Mortality'}
                    fill="#D93025"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeMortality"
                    name={language === 'ur' ? 'مجموعی اموات' : 'Cum. Mortality'}
                    stroke="#A50E0E"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#A50E0E', strokeWidth: 0 }}
                    activeDot={{ r: 5.5, fill: '#C5221F', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* 6. Chronological Health & Illness Timeline Card */}
      <section style={cardStyle}>
        <div style={cardHeaderStyle}>
          <h3 style={cardTitleStyle}>{t('healthTimelineTitle')}</h3>
          <div
            className="no-print"
            style={{
              display: 'inline-flex',
              padding: 3,
              backgroundColor: '#F1F3F4',
              borderRadius: 9999,
              gap: 3,
            }}
          >
            <button
              type="button"
              onClick={() => setHealthEventsOnly(false)}
              style={{
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: !healthEventsOnly ? 600 : 500,
                border: 'none',
                borderRadius: 9999,
                cursor: 'pointer',
                backgroundColor: !healthEventsOnly ? '#FFFFFF' : 'transparent',
                color: !healthEventsOnly ? '#0D6E52' : '#5F6368',
                boxShadow: !healthEventsOnly ? '0 1px 2px rgba(60, 64, 67, 0.14)' : 'none',
              }}
            >
              {language === 'ur' ? 'تمام نوٹس' : 'All notes'}
            </button>
            <button
              type="button"
              onClick={() => setHealthEventsOnly(true)}
              style={{
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: healthEventsOnly ? 600 : 500,
                border: 'none',
                borderRadius: 9999,
                cursor: 'pointer',
                backgroundColor: healthEventsOnly ? '#FFFFFF' : 'transparent',
                color: healthEventsOnly ? '#C5221F' : '#5F6368',
                boxShadow: healthEventsOnly ? '0 1px 2px rgba(60, 64, 67, 0.14)' : 'none',
              }}
            >
              {language === 'ur' ? 'بیماری / دوائی / ویکسین' : 'Illness, med & vaccine'}
            </button>
          </div>
        </div>

        {healthTimelineLogs.length === 0 ? (
          <div style={{ padding: '20px', fontSize: 13, color: '#5F6368' }}>
            {t('noHealthEvents')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {healthTimelineLogs.map((row, idx) => (
              <div
                key={row.id}
                style={{
                  padding: '14px 20px',
                  borderBottom:
                    idx < healthTimelineLogs.length - 1 ? '1px solid #E8EAED' : 'none',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(130px, auto) 1fr auto',
                  gap: 14,
                  alignItems: 'start',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ ...monoStyle, fontSize: 13, fontWeight: 600, color: '#202124' }}>
                    {t('dayLabel')} {row.flockAgeDay} · {row.date}
                  </span>
                  <span style={{ ...monoStyle, fontSize: 11, color: '#5F6368' }}>
                    {language === 'ur' ? 'اموات' : 'Mort'}: {row.dailyMortality24h} ·{' '}
                    {language === 'ur' ? 'فیڈ' : 'Feed'}: {row.dailyFeedBags}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {row.healthTags.map((tg) => {
                      const st = TAG_STYLES[tg] ?? TAG_STYLES.normal;
                      return (
                        <span
                          key={tg}
                          style={{
                            padding: '3px 10px',
                            fontSize: 11,
                            fontWeight: 600,
                            borderRadius: 9999,
                            color: st.color,
                            backgroundColor: st.bg,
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
                        fontSize: 13.5,
                        color: '#202124',
                        lineHeight: 1.75,
                      }}
                    >
                      {row.remarks}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    fontSize: 12,
                    color: '#80868B',
                    textAlign: 'end',
                    fontWeight: 500,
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
