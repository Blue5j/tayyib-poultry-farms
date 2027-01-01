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
const FONT_DISPLAY = "'Roboto Flex', 'Plus Jakarta Sans', system-ui, sans-serif";
const SPRING_SPATIAL = 'var(--md-spring-spatial-fast, 260ms cubic-bezier(0.34, 1.45, 0.64, 1))';
const SPRING_EFFECTS = 'var(--md-spring-effects-fast, 150ms cubic-bezier(0.2, 0, 0, 1))';

const TAG_STYLES: Record<HealthTag, { color: string; bg: string }> = {
  normal: {
    color: 'var(--md-sys-color-on-surface-variant, #414944)',
    bg: 'var(--md-sys-color-surface-container-high, #E2EAE4)',
  },
  illness: {
    color: 'var(--md-sys-color-on-error-container, #410002)',
    bg: 'var(--md-sys-color-error-container, #FFDAD6)',
  },
  medicine: {
    color: 'var(--md-sys-color-on-tertiary-container, #001F2A)',
    bg: 'var(--md-sys-color-tertiary-container, #BEE9FD)',
  },
  vaccine: {
    color: 'var(--md-sys-color-on-primary-container, #002116)',
    bg: 'var(--md-sys-color-primary-container, #A7F3D0)',
  },
  weather: {
    color: 'var(--md-sys-color-on-warning-container, #2D1600)',
    bg: 'var(--md-sys-color-warning-container, #FFDCBE)',
  },
};

const tonalCardStyle: React.CSSProperties = {
  backgroundColor: 'var(--md-sys-color-surface-container-low, #F0F5F1)',
  border: 'none',
  borderRadius: 24,
};

const cardHeaderStyle: React.CSSProperties = {
  padding: '18px 22px 12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  flexWrap: 'wrap',
};

const cardTitleStyle: React.CSSProperties = {
  fontFamily: FONT_DISPLAY,
  fontSize: 16,
  fontWeight: 600,
  color: 'var(--md-sys-color-on-surface, #181D1A)',
  margin: 0,
};

const monoStyle: React.CSSProperties = {
  fontFamily: FONT_MONO,
  fontVariantNumeric: 'tabular-nums',
};

const tooltipContainerStyle: React.CSSProperties = {
  backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
  borderRadius: 16,
  boxShadow: '0 6px 20px rgba(13, 40, 30, 0.14)',
  padding: '12px 14px',
  fontSize: 12,
  color: 'var(--md-sys-color-on-surface, #181D1A)',
  minWidth: 210,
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
          fontWeight: 700,
          paddingBottom: 6,
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          color: 'var(--md-sys-color-on-surface, #181D1A)',
          ...monoStyle,
        }}
      >
        <span>
          {dayLabel} {row.flockAgeDay}
        </span>
        <span style={{ color: 'var(--md-sys-color-on-surface-variant, #414944)', fontWeight: 500 }}>
          {row.date}
        </span>
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ color: 'var(--md-sys-color-primary, #0D6E52)', fontWeight: 600 }}>
            {lang === 'ur' ? '24 گھنٹے فیڈ' : '24h feed'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: 'var(--md-sys-color-primary, #0D6E52)' }}>
            {row.dailyFeedBags} {bagsShort} ({row.dailyFeedKg.toLocaleString()} {kgShort})
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 11,
            color: 'var(--md-sys-color-on-surface-variant, #414944)',
          }}
        >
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
            paddingTop: 6,
            marginTop: 2,
            backgroundColor: 'var(--md-sys-color-surface-container-low, #F0F5F1)',
            padding: '6px 8px',
            borderRadius: 10,
          }}
        >
          <span style={{ color: 'var(--md-sys-color-on-primary-container, #002116)', fontWeight: 600 }}>
            {lang === 'ur' ? 'مجموعی فیڈ' : 'Cumulative feed'}
          </span>
          <span
            style={{
              ...monoStyle,
              fontWeight: 700,
              color: 'var(--md-sys-color-on-primary-container, #002116)',
            }}
          >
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
          fontWeight: 700,
          paddingBottom: 6,
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          color: 'var(--md-sys-color-on-surface, #181D1A)',
          ...monoStyle,
        }}
      >
        <span>
          {dayLabel} {row.flockAgeDay}
        </span>
        <span style={{ color: 'var(--md-sys-color-on-surface-variant, #414944)', fontWeight: 500 }}>
          {row.date}
        </span>
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <span style={{ color: 'var(--md-sys-color-error, #BA1A1A)', fontWeight: 600 }}>
            {lang === 'ur' ? '24 گھنٹے اموات' : '24h mortality'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: 'var(--md-sys-color-error, #BA1A1A)' }}>
            {row.dailyMortality24h} {birdsShort} ({row.dailyMortalityPct}%)
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 11,
            color: 'var(--md-sys-color-on-surface-variant, #414944)',
          }}
        >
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
            backgroundColor: 'var(--md-sys-color-error-container, #FFDAD6)',
            padding: '6px 8px',
            borderRadius: 10,
          }}
        >
          <span style={{ color: 'var(--md-sys-color-on-error-container, #410002)', fontWeight: 600 }}>
            {lang === 'ur' ? 'مجموعی اموات' : 'Cumulative mortality'}
          </span>
          <span
            style={{
              ...monoStyle,
              fontWeight: 700,
              color: 'var(--md-sys-color-on-error-container, #410002)',
            }}
          >
            {row.cumulativeMortality} ({row.cumulativeMortalityPct}%)
          </span>
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 11,
            color: 'var(--md-sys-color-on-surface-variant, #414944)',
          }}
        >
          <span>{lang === 'ur' ? 'باقی پرندے' : 'Remaining birds'}</span>
          <span style={{ ...monoStyle, fontWeight: 600, color: 'var(--md-sys-color-on-surface, #181D1A)' }}>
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
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: 12,
          }}
        >
          {[
            { label: t('totalSheds'), value: sheds.length, color: 'var(--md-sys-color-on-surface, #181D1A)' },
            { label: t('activeFlocks'), value: 0, color: 'var(--md-sys-color-primary, #0D6E52)' },
            { label: t('completedFlocks'), value: 0, color: 'var(--md-sys-color-on-surface, #181D1A)' },
            { label: t('missingLogs'), value: 0, color: 'var(--md-sys-color-on-surface, #181D1A)' },
          ].map((kpi, idx) => (
            <div key={idx} style={{ ...tonalCardStyle, padding: '18px 22px' }}>
              <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
                {kpi.label}
              </div>
              <div style={{ ...monoStyle, fontSize: 30, fontWeight: 600, color: kpi.color, marginTop: 6 }}>
                {kpi.value}
              </div>
            </div>
          ))}
        </section>

        <section
          style={{
            ...tonalCardStyle,
            borderRadius: 28,
            padding: '44px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 18,
              backgroundColor: 'var(--md-sys-color-primary-container, #A7F3D0)',
              color: 'var(--md-sys-color-on-primary-container, #002116)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BarChart3 size={26} strokeWidth={1.9} />
          </div>
          <h2
            style={{
              margin: 0,
              fontFamily: FONT_DISPLAY,
              fontSize: 20,
              fontWeight: 600,
              color: 'var(--md-sys-color-on-surface, #181D1A)',
            }}
          >
            {language === 'ur' ? 'ابھی تک کوئی فلاک شامل نہیں کیا گیا' : 'No flocks created yet'}
          </h2>
          <p
            style={{
              margin: 0,
              maxWidth: 460,
              fontSize: 14,
              lineHeight: language === 'ur' ? 1.85 : 1.6,
              color: 'var(--md-sys-color-on-surface-variant, #414944)',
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
      {/* 1. Overall Farm KPI Strip (M3 Tonal Cards) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))',
            gap: 12,
          }}
        >
          <div style={{ ...tonalCardStyle, padding: '18px 22px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
              {t('totalSheds')}
            </div>
            <div
              style={{
                ...monoStyle,
                fontSize: 30,
                fontWeight: 600,
                color: 'var(--md-sys-color-on-surface, #181D1A)',
                marginTop: 6,
              }}
            >
              {sheds.length}
            </div>
          </div>

          <div style={{ ...tonalCardStyle, padding: '18px 22px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
              {t('activeFlocks')}
            </div>
            <div
              style={{
                ...monoStyle,
                fontSize: 30,
                fontWeight: 600,
                color: 'var(--md-sys-color-primary, #0D6E52)',
                marginTop: 6,
              }}
            >
              {activeFlockCount}
            </div>
          </div>

          <div style={{ ...tonalCardStyle, padding: '18px 22px' }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
              {t('completedFlocks')}
            </div>
            <div
              style={{
                ...monoStyle,
                fontSize: 30,
                fontWeight: 600,
                color: 'var(--md-sys-color-on-surface, #181D1A)',
                marginTop: 6,
              }}
            >
              {completedFlockCount}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMissingList((v) => !v)}
            style={{
              ...tonalCardStyle,
              textAlign: 'start',
              padding: '18px 22px',
              backgroundColor:
                missingCount > 0
                  ? 'var(--md-sys-color-warning-container, #FFDCBE)'
                  : 'var(--md-sys-color-surface-container-low, #F0F5F1)',
              cursor: 'pointer',
              color:
                missingCount > 0
                  ? 'var(--md-sys-color-on-warning-container, #2D1600)'
                  : 'var(--md-sys-color-on-surface, #181D1A)',
              transition: `background-color ${SPRING_EFFECTS}`,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 13,
                fontWeight: 600,
                color:
                  missingCount > 0
                    ? 'var(--md-sys-color-on-warning-container, #2D1600)'
                    : 'var(--md-sys-color-on-surface-variant, #414944)',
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
                fontSize: 30,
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
              padding: '14px 18px',
              backgroundColor:
                missingCount > 0
                  ? 'var(--md-sys-color-warning-container, #FFDCBE)'
                  : 'var(--md-sys-color-primary-container, #A7F3D0)',
              borderRadius: 20,
              color:
                missingCount > 0
                  ? 'var(--md-sys-color-on-warning-container, #2D1600)'
                  : 'var(--md-sys-color-on-primary-container, #002116)',
              fontSize: 13,
            }}
          >
            {missingCount === 0 ? (
              <span>{t('noMissingDates')}</span>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                        padding: '6px 14px',
                        fontSize: 12,
                        fontWeight: 600,
                        backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
                        color: 'var(--md-sys-color-warning, #8C5000)',
                        border: 'none',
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

      {/* 2. Individual Flock Selector + Nested Metadata Well + ExportBar */}
      <section style={{ ...tonalCardStyle, padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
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
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}
            >
              {t('selectFlock')}
            </label>
            <select
              id="dashboard-flock-select"
              value={activeFlock.id}
              onChange={(e) => setSelectedFlockId(e.target.value)}
              style={{
                ...monoStyle,
                padding: '0 14px',
                height: 40,
                backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
                color: 'var(--md-sys-color-on-surface, #181D1A)',
                border: '1px solid var(--md-sys-color-outline-variant, #C1C9C2)',
                borderRadius: 12,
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
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 9999,
                backgroundColor:
                  activeFlock.status === 'active'
                    ? 'var(--md-sys-color-primary-container, #A7F3D0)'
                    : 'var(--md-sys-color-surface-container-highest, #DAE4DD)',
                color:
                  activeFlock.status === 'active'
                    ? 'var(--md-sys-color-on-primary-container, #002116)'
                    : 'var(--md-sys-color-on-surface-variant, #414944)',
              }}
            >
              {activeFlock.status === 'active' ? t('statusActive') : t('statusClosed')}
            </span>
          </div>

          <ExportBar mode="dashboard" flockId={activeFlock.id} />
        </div>

        {/* Tonal Nested Metadata Well */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            padding: '14px 18px',
            gap: '10px 16px',
            backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
            borderRadius: 16,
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
              <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
                {item.label}
              </div>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: 'var(--md-sys-color-on-surface, #181D1A)',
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

      {/* 3. 4 Flock KPI Summary Cards (M3 Expressive Typography) */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(205px, 1fr))',
          gap: 12,
        }}
      >
        <div style={{ ...tonalCardStyle, padding: '18px 22px' }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
            {t('currentAge')}
          </div>
          <div
            style={{
              ...monoStyle,
              fontSize: 30,
              fontWeight: 600,
              color: 'var(--md-sys-color-on-surface, #181D1A)',
              marginTop: 6,
            }}
          >
            {t('dayLabel')} {summary.currentAgeDay}
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: 'var(--md-sys-color-on-surface-variant, #414944)', marginTop: 6 }}>
            {summary.loggedDays}/{summary.expectedDays} {t('colLoggedDays')} · {summary.dataCompletenessPct}%
          </div>
        </div>

        <div style={{ ...tonalCardStyle, padding: '18px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
              {t('cumFeedKpi')}
            </span>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: 9999,
                backgroundColor: 'var(--md-sys-color-primary-container, #A7F3D0)',
                color: 'var(--md-sys-color-on-primary-container, #002116)',
                fontSize: 11,
                fontWeight: 700,
                ...monoStyle,
              }}
            >
              {summary.feedPerBirdKg.toFixed(3)} {t('kgShort')}/{language === 'ur' ? 'پرندہ' : 'bird'}
            </span>
          </div>
          <div
            style={{
              ...monoStyle,
              fontSize: 30,
              fontWeight: 600,
              color: 'var(--md-sys-color-primary, #0D6E52)',
              marginTop: 6,
            }}
          >
            {summary.cumulativeFeedBags}{' '}
            <span style={{ fontSize: 14, fontWeight: 500 }}>{t('bagsShort')}</span>
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: 'var(--md-sys-color-on-surface-variant, #414944)', marginTop: 6 }}>
            {summary.cumulativeFeedKg.toLocaleString()} {t('kgShort')}
          </div>
        </div>

        <div style={{ ...tonalCardStyle, padding: '18px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
              {t('cumMortalityKpi')}
            </span>
            <span
              style={{
                padding: '3px 10px',
                borderRadius: 9999,
                backgroundColor: 'var(--md-sys-color-error-container, #FFDAD6)',
                color: 'var(--md-sys-color-on-error-container, #410002)',
                fontSize: 11,
                fontWeight: 700,
                ...monoStyle,
              }}
            >
              {summary.cumulativeMortalityPct}%
            </span>
          </div>
          <div
            style={{
              ...monoStyle,
              fontSize: 30,
              fontWeight: 600,
              color: 'var(--md-sys-color-error, #BA1A1A)',
              marginTop: 6,
            }}
          >
            {summary.cumulativeMortality.toLocaleString()}{' '}
            <span style={{ fontSize: 14, fontWeight: 500 }}>{t('birdsShort')}</span>
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: 'var(--md-sys-color-on-surface-variant, #414944)', marginTop: 6 }}>
            {summary.latestLoggedAgeDay > 0
              ? `${summary.cumulativeMortalityPct}% (${t('atDay')} ${summary.latestLoggedAgeDay})`
              : '0%'}
          </div>
        </div>

        <div style={{ ...tonalCardStyle, padding: '18px 22px' }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
            {t('remainingBirdsKpi')}
          </div>
          <div
            style={{
              ...monoStyle,
              fontSize: 30,
              fontWeight: 600,
              color: 'var(--md-sys-color-on-surface, #181D1A)',
              marginTop: 6,
            }}
          >
            {summary.remainingBirds.toLocaleString()}
          </div>
          <div style={{ ...monoStyle, fontSize: 12, color: 'var(--md-sys-color-on-surface-variant, #414944)', marginTop: 6 }}>
            / {activeFlock.initialBirdCount.toLocaleString()} {t('birdsPlaced')}
          </div>
        </div>
      </section>

      {/* 4. M3 Expressive Shape-Morphing Date Range Filter Chips */}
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
            gap: 6,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              paddingInlineEnd: 4,
              color: 'var(--md-sys-color-on-surface-variant, #414944)',
            }}
          >
            <Calendar size={16} strokeWidth={2} />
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
                  padding: '8px 16px',
                  fontSize: 13,
                  fontWeight: active ? 700 : 500,
                  border: 'none',
                  borderRadius: active ? 12 : 9999,
                  cursor: 'pointer',
                  backgroundColor: active
                    ? 'var(--md-sys-color-primary-container, #A7F3D0)'
                    : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
                  color: active
                    ? 'var(--md-sys-color-on-primary-container, #002116)'
                    : 'var(--md-sys-color-on-surface-variant, #414944)',
                  transition: `border-radius ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}, font-weight ${SPRING_EFFECTS}`,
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
                padding: '7px 12px',
                border: '1px solid var(--md-sys-color-outline-variant, #C1C9C2)',
                borderRadius: 12,
                backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
                color: 'var(--md-sys-color-on-surface, #181D1A)',
                fontSize: 12,
              }}
            />
            <span style={{ fontSize: 12, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>→</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              aria-label="End date"
              style={{
                ...monoStyle,
                padding: '7px 12px',
                border: '1px solid var(--md-sys-color-outline-variant, #C1C9C2)',
                borderRadius: 12,
                backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
                color: 'var(--md-sys-color-on-surface, #181D1A)',
                fontSize: 12,
              }}
            />
          </div>
        )}
      </div>

      {/* 5. Two Airy M3 Tonal Recharts Dual-Axis Charts */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 16,
        }}
      >
        {/* Chart 1: Feed */}
        <section style={{ ...tonalCardStyle, paddingBottom: 14 }}>
          <div style={cardHeaderStyle}>
            <h3 style={cardTitleStyle}>{t('feedChartTitle')}</h3>
            <span
              style={{
                ...monoStyle,
                fontSize: 11,
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: 9999,
                backgroundColor: 'var(--md-sys-color-primary-container, #A7F3D0)',
                color: 'var(--md-sys-color-on-primary-container, #002116)',
              }}
            >
              {t('unitBags')} / {t('unitKg')}
            </span>
          </div>
          <div
            style={{
              margin: '0 14px',
              padding: '14px 10px 8px 4px',
              height: 295,
              direction: 'ltr',
              backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
              borderRadius: 16,
            }}
          >
            {chartData.length === 0 ? (
              <div
                style={{
                  padding: 24,
                  textAlign: 'center',
                  fontSize: 13,
                  color: 'var(--md-sys-color-on-surface-variant, #414944)',
                }}
              >
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="#DAE4DD" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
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
                    fill="#0D6E52"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeFeedBags"
                    name={language === 'ur' ? 'مجموعی فیڈ (بوریاں)' : 'Cum. Feed (Bags)'}
                    stroke="#002116"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#002116', strokeWidth: 0 }}
                    activeDot={{ r: 5.5, fill: '#0D6E52', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Chart 2: Mortality */}
        <section style={{ ...tonalCardStyle, paddingBottom: 14 }}>
          <div style={cardHeaderStyle}>
            <h3 style={cardTitleStyle}>{t('mortalityChartTitle')}</h3>
            <span
              style={{
                ...monoStyle,
                fontSize: 11,
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: 9999,
                backgroundColor: 'var(--md-sys-color-error-container, #FFDAD6)',
                color: 'var(--md-sys-color-on-error-container, #410002)',
              }}
            >
              {t('birdsShort')} / %
            </span>
          </div>
          <div
            style={{
              margin: '0 14px',
              padding: '14px 10px 8px 4px',
              height: 295,
              direction: 'ltr',
              backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
              borderRadius: 16,
            }}
          >
            {chartData.length === 0 ? (
              <div
                style={{
                  padding: 24,
                  textAlign: 'center',
                  fontSize: 13,
                  color: 'var(--md-sys-color-on-surface-variant, #414944)',
                }}
              >
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: 0 }}>
                  <CartesianGrid stroke="#DAE4DD" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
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
                    fill="#BA1A1A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeMortality"
                    name={language === 'ur' ? 'مجموعی اموات' : 'Cum. Mortality'}
                    stroke="#690005"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: '#690005', strokeWidth: 0 }}
                    activeDot={{ r: 5.5, fill: '#BA1A1A', stroke: '#FFFFFF', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* 6. Chronological Health & Illness Timeline Card */}
      <section style={{ ...tonalCardStyle, paddingBottom: 16 }}>
        <div style={cardHeaderStyle}>
          <h3 style={cardTitleStyle}>{t('healthTimelineTitle')}</h3>
          <div className="no-print" style={{ display: 'inline-flex', gap: 6 }}>
            <button
              type="button"
              onClick={() => setHealthEventsOnly(false)}
              style={{
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: !healthEventsOnly ? 700 : 500,
                border: 'none',
                borderRadius: !healthEventsOnly ? 10 : 9999,
                cursor: 'pointer',
                backgroundColor: !healthEventsOnly
                  ? 'var(--md-sys-color-primary-container, #A7F3D0)'
                  : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
                color: !healthEventsOnly
                  ? 'var(--md-sys-color-on-primary-container, #002116)'
                  : 'var(--md-sys-color-on-surface-variant, #414944)',
                transition: `border-radius ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}`,
              }}
            >
              {language === 'ur' ? 'تمام نوٹس' : 'All notes'}
            </button>
            <button
              type="button"
              onClick={() => setHealthEventsOnly(true)}
              style={{
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: healthEventsOnly ? 700 : 500,
                border: 'none',
                borderRadius: healthEventsOnly ? 10 : 9999,
                cursor: 'pointer',
                backgroundColor: healthEventsOnly
                  ? 'var(--md-sys-color-error-container, #FFDAD6)'
                  : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
                color: healthEventsOnly
                  ? 'var(--md-sys-color-on-error-container, #410002)'
                  : 'var(--md-sys-color-on-surface-variant, #414944)',
                transition: `border-radius ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}`,
              }}
            >
              {language === 'ur' ? 'بیماری / دوائی / ویکسین' : 'Illness, med & vaccine'}
            </button>
          </div>
        </div>

        {healthTimelineLogs.length === 0 ? (
          <div
            style={{
              margin: '0 16px',
              padding: '20px',
              borderRadius: 16,
              backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
              fontSize: 13,
              color: 'var(--md-sys-color-on-surface-variant, #414944)',
            }}
          >
            {t('noHealthEvents')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 16px' }}>
            {healthTimelineLogs.map((row) => (
              <div
                key={row.id}
                style={{
                  padding: '14px 18px',
                  borderRadius: 16,
                  backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(130px, auto) 1fr auto',
                  gap: 14,
                  alignItems: 'start',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span
                    style={{
                      ...monoStyle,
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'var(--md-sys-color-on-surface, #181D1A)',
                    }}
                  >
                    {t('dayLabel')} {row.flockAgeDay} · {row.date}
                  </span>
                  <span
                    style={{
                      ...monoStyle,
                      fontSize: 11,
                      color: 'var(--md-sys-color-on-surface-variant, #414944)',
                    }}
                  >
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
                            padding: '3px 11px',
                            fontSize: 11,
                            fontWeight: 700,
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
                        color: 'var(--md-sys-color-on-surface, #181D1A)',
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
                    color: 'var(--md-sys-color-on-surface-variant, #414944)',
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
