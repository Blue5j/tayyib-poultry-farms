import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  MessageCircle,
  Wheat,
} from 'lucide-react';
import { buildManagementWhatsAppDigest, shareToWhatsApp } from '../lib/exports';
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
const SPRING_SPATIAL = '260ms cubic-bezier(0.34, 1.45, 0.64, 1)';
const SPRING_EFFECTS = '150ms cubic-bezier(0.2, 0, 0, 1)';

const DASHBOARD_STYLES = `
@keyframes tpfDashEnter {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.992);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes tpfNumPop {
  0% { transform: scale(0.94); opacity: 0.7; }
  60% { transform: scale(1.04); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
.tpf-dash-root {
  animation: tpfDashEnter 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tpf-dash-num {
  animation: tpfNumPop 340ms cubic-bezier(0.34, 1.45, 0.64, 1);
}
.tpf-dash-chip {
  transition: transform ${SPRING_SPATIAL}, border-radius ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}, color ${SPRING_EFFECTS};
}
.tpf-dash-chip:hover {
  transform: translateY(-1px);
}
.tpf-dash-chip:active {
  transform: scale(0.95);
}
.tpf-ring-arc {
  transition: stroke-dashoffset 750ms cubic-bezier(0.22, 1, 0.36, 1), stroke 250ms ease;
}
@media (prefers-reduced-motion: reduce) {
  .tpf-dash-root, .tpf-dash-num, .tpf-dash-chip, .tpf-ring-arc {
    animation: none !important;
    transition: none !important;
    transform: none !important;
  }
}
`;

const TAG_STYLES: Record<HealthTag, { color: string; bg: string }> = {
  normal: { color: '#4B5563', bg: '#F3F4F6' },
  illness: { color: '#B91C1C', bg: '#FEF2F2' },
  medicine: { color: '#1D4ED8', bg: '#EFF6FF' },
  vaccine: { color: '#065F46', bg: '#ECFDF5' },
  weather: { color: '#B45309', bg: '#FFFBEB' },
};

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

const tooltipContainerStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E5DF',
  borderRadius: 16,
  boxShadow: '0 10px 28px rgba(10, 77, 60, 0.14)',
  padding: '12px 14px',
  fontSize: 12,
  color: '#181D1A',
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
          borderBottom: '1px solid #F0F2ED',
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
          <span style={{ color: '#B45309', fontWeight: 600 }}>
            {lang === 'ur' ? '24 گھنٹے فیڈ' : '24h feed'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#B45309' }}>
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
            backgroundColor: '#ECFDF5',
            padding: '6px 8px',
            borderRadius: 10,
          }}
        >
          <span style={{ color: '#065F46', fontWeight: 600 }}>
            {lang === 'ur' ? 'مجموعی فیڈ' : 'Cumulative feed'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#065F46' }}>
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
          borderBottom: '1px solid #F0F2ED',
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
          <span style={{ color: '#DC2626', fontWeight: 600 }}>
            {lang === 'ur' ? '24 گھنٹے اموات' : '24h mortality'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#DC2626' }}>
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
            backgroundColor: '#FEF2F2',
            padding: '6px 8px',
            borderRadius: 10,
          }}
        >
          <span style={{ color: '#991B1B', fontWeight: 600 }}>
            {lang === 'ur' ? 'مجموعی اموات' : 'Cumulative mortality'}
          </span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#991B1B' }}>
            {row.cumulativeMortality} ({row.cumulativeMortalityPct}%)
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 11, color: '#5F6368' }}>
          <span>{lang === 'ur' ? 'باقی پرندے' : 'Remaining birds'}</span>
          <span style={{ ...monoStyle, fontWeight: 700, color: '#181D1A' }}>
            {row.remainingBirds.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
};

interface SurvivalGaugeProps {
  survivalPct: number;
  mortalityPct: number;
  latestLoggedAgeDay: number;
  lang: 'en' | 'ur';
  atDayLabel: string;
  onDiscuss?: () => void;
  discussLabel?: string;
}

const SurvivalGauge: React.FC<SurvivalGaugeProps> = ({
  survivalPct,
  mortalityPct,
  latestLoggedAgeDay,
  lang,
  atDayLabel,
  onDiscuss,
  discussLabel,
}) => {
  const clamped = Math.max(0, Math.min(100, survivalPct));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const ringColor = clamped >= 95 ? '#34D399' : clamped >= 90 ? '#FBBF24' : '#F87171';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: '12px 16px',
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        minWidth: 162,
      }}
    >
      <div style={{ position: 'relative', width: 126, height: 126 }}>
        <svg
          width={126}
          height={126}
          viewBox="0 0 126 126"
          aria-label={`Survival ${clamped.toFixed(1)}%`}
          style={{ transform: 'rotate(-90deg)' }}
        >
          <circle
            cx={63}
            cy={63}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.16)"
            strokeWidth={10}
          />
          <circle
            cx={63}
            cy={63}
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
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
          }}
        >
          <span
            style={{
              ...monoStyle,
              fontSize: 22,
              fontWeight: 700,
              color: '#FFFFFF',
              lineHeight: 1.1,
            }}
          >
            {clamped.toFixed(1)}%
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: '#A7F3D0',
              marginTop: 2,
            }}
          >
            {lang === 'ur' ? 'زندہ' : 'Alive'}
          </span>
        </div>
      </div>

      <div
        style={{
          ...monoStyle,
          fontSize: 11.5,
          fontWeight: 600,
          padding: '3px 10px',
          borderRadius: 9999,
          backgroundColor: 'rgba(248, 113, 113, 0.2)',
          color: '#FECACA',
          whiteSpace: 'nowrap',
        }}
      >
        {mortalityPct}% {lang === 'ur' ? 'اموات' : 'Mort.'}
        {latestLoggedAgeDay > 0 ? ` · ${atDayLabel} ${latestLoggedAgeDay}` : ''}
      </div>

      {onDiscuss && (
        <button
          type="button"
          className="tpf-dash-chip no-print"
          onClick={onDiscuss}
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
            marginTop: 2,
          }}
        >
          <MessageCircle size={12} strokeWidth={2.2} />
          <span>{discussLabel || 'Discuss'}</span>
        </button>
      )}
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onJumpToDate }) => {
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

  const [rangeMode, setRangeMode] = useState<DateRangeMode>('all');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [showMissingList, setShowMissingList] = useState<boolean>(false);
  const [healthEventsOnly, setHealthEventsOnly] = useState<boolean>(false);
  const [digestCopied, setDigestCopied] = useState<boolean>(false);
  const digestTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (digestTimerRef.current !== null) {
        window.clearTimeout(digestTimerRef.current);
      }
    };
  }, []);

  const handleFarmDigest = async () => {
    const digest = buildManagementWhatsAppDigest(flocks, logs, sheds, settings, language);
    await shareToWhatsApp(digest);
    setDigestCopied(true);
    if (digestTimerRef.current !== null) {
      window.clearTimeout(digestTimerRef.current);
    }
    digestTimerRef.current = window.setTimeout(() => {
      setDigestCopied(false);
    }, 3500);
  };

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
      <div className="tpf-dash-root" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <style>{DASHBOARD_STYLES}</style>
        {/* Sleek Farm Strip */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {[
            { label: t('totalSheds'), value: sheds.length },
            { label: t('activeFlocks'), value: 0 },
            { label: t('completedFlocks'), value: 0 },
            { label: t('missingLogs'), value: 0 },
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

        {/* Expressive Empty State Card */}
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
          <h2
            style={{
              margin: 0,
              fontFamily: FONT_DISPLAY,
              fontSize: 21,
              fontWeight: 700,
              color: '#181D1A',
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
              color: '#4B5563',
            }}
          >
            {language === 'ur'
              ? 'اپنا پہلا فلاک بنانے کے لیے ایڈمن موڈ کھولیں اور ایڈمن ٹیب میں جائیں۔ روزانہ لاگ درج ہوتے ہی فیڈ، اموات کے گراف اور صحت کی ٹائم لائن یہاں ظاہر ہوگی۔'
              : 'Unlock Admin Mode and open the Admin tab to create your first flock. Once daily logs are recorded, your live Flock Pulse, Survival Gauge, and charts will appear here.'}
          </p>
        </section>
      </div>
    );
  }

  const missingCount = summary.missingDates.length;
  const survivalPct = Math.max(0, Math.min(100, 100 - summary.cumulativeMortalityPct));
  const cycleTargetDays = 35;
  const cyclePct = Math.min(100, Math.round((summary.currentAgeDay / cycleTargetDays) * 100));

  return (
    <div className="tpf-dash-root" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <style>{DASHBOARD_STYLES}</style>

      {/* 1. Compact Horizontal Farm Stat Strip (Out of the way, glanceable) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 13px',
              borderRadius: 9999,
              backgroundColor: '#FFFFFF',
              border: '1px solid #E6E8E2',
              fontSize: 12,
              color: '#4B5563',
            }}
          >
            <span>{t('totalSheds')}</span>
            <strong style={{ ...monoStyle, color: '#181D1A' }}>{sheds.length}</strong>
          </span>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 13px',
              borderRadius: 9999,
              backgroundColor: '#ECFDF5',
              border: '1px solid #A7F3D0',
              fontSize: 12,
              color: '#065F46',
            }}
          >
            <span>{t('activeFlocks')}</span>
            <strong style={monoStyle}>{activeFlockCount}</strong>
          </span>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 13px',
              borderRadius: 9999,
              backgroundColor: '#FFFFFF',
              border: '1px solid #E6E8E2',
              fontSize: 12,
              color: '#4B5563',
            }}
          >
            <span>{t('completedFlocks')}</span>
            <strong style={{ ...monoStyle, color: '#181D1A' }}>{completedFlockCount}</strong>
          </span>
        </div>

        {/* Expandable Missing Logs Pill */}
        <button
          type="button"
          className="tpf-dash-chip"
          onClick={() => setShowMissingList((v) => !v)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            borderRadius: showMissingList ? 12 : 9999,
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

      {/* Expandable Missing Dates Drawer */}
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
                {t('missingDatesTitle')} — {activeFlock.flockNumber}
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {summary.missingDates.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="tpf-dash-chip"
                    onClick={() => onJumpToDate?.(activeFlock.id, d)}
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

      {/* 2. Deep Canopy Forest "Flock Pulse" Hero Card + Animated SVG Survival Gauge */}
      <section
        style={{
          backgroundColor: '#0A4D3C',
          color: '#FFFFFF',
          borderRadius: 28,
          padding: '22px 24px',
          boxShadow: '0 8px 28px rgba(10, 77, 60, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {/* Top Row: Flock Selector + Day Badge + Compact Export */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <select
              id="dashboard-flock-select"
              aria-label={t('selectFlock')}
              value={activeFlock.id}
              onChange={(e) => setSelectedFlockId(e.target.value)}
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
              {t('dayLabel')} {summary.currentAgeDay}
            </span>

            <span
              style={{
                padding: '5px 11px',
                borderRadius: 9999,
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                color: '#E6F4EF',
                fontSize: 11.5,
                fontWeight: 600,
              }}
            >
              {activeFlock.breed} · {activeFlock.supervisorName}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              id="dashboard-whatsapp-digest-btn"
              type="button"
              className={`tpf-dash-chip${digestCopied ? ' tpf-dash-num' : ''}`}
              onClick={handleFarmDigest}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '0 15px',
                height: 36,
                borderRadius: digestCopied ? 12 : 9999,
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
              {digestCopied ? (
                <Check size={15} strokeWidth={2.6} />
              ) : (
                <MessageCircle size={15} strokeWidth={2.3} />
              )}
              <span>{digestCopied ? t('digestCopied') : t('whatsappFarmDigest')}</span>
            </button>

            <ExportBar mode="dashboard" flockId={activeFlock.id} compact onDark />
          </div>
        </div>

        {/* Main Pulse Grid: Key Metrics on Left + Animated Survival Ring on Right */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 18,
            alignItems: 'center',
          }}
        >
          {/* Left/Center Metrics */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, flex: '1 1 300px', minWidth: 0 }}>
            <div
              key={activeFlock.id}
              className="tpf-dash-num"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 14,
              }}
            >
              {/* Cumulative Feed */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 18,
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: '#FDE68A', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Wheat size={14} strokeWidth={2.2} />
                  <span>{t('cumFeedKpi')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 30, fontWeight: 700, color: '#FFFFFF', marginTop: 4 }}>
                  {summary.cumulativeFeedBags}{' '}
                  <span style={{ fontSize: 13, fontWeight: 500, color: '#A7F3D0' }}>{t('bagsShort')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 12, color: '#D1FAE5', marginTop: 4 }}>
                  {summary.cumulativeFeedKg.toLocaleString()} {t('kgShort')} · {summary.feedPerBirdKg.toFixed(3)}{' '}
                  {t('kgShort')}/{language === 'ur' ? 'پرندہ' : 'bird'}
                </div>
              </div>

              {/* Remaining Birds */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 18,
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: '#A7F3D0', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Activity size={14} strokeWidth={2.2} />
                  <span>{t('remainingBirdsKpi')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 30, fontWeight: 700, color: '#FFFFFF', marginTop: 4 }}>
                  {summary.remainingBirds.toLocaleString()}
                </div>
                <div style={{ ...monoStyle, fontSize: 12, color: '#D1FAE5', marginTop: 4 }}>
                  / {activeFlock.initialBirdCount.toLocaleString()} {t('birdsPlaced')}
                </div>
              </div>

              {/* Cumulative Mortality */}
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 18,
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: '#FCA5A5', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Flame size={14} strokeWidth={2.2} />
                  <span>{t('cumMortalityKpi')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 30, fontWeight: 700, color: '#FECACA', marginTop: 4 }}>
                  {summary.cumulativeMortality.toLocaleString()}{' '}
                  <span style={{ fontSize: 13, fontWeight: 500 }}>{t('birdsShort')}</span>
                </div>
                <div style={{ ...monoStyle, fontSize: 12, color: '#FCA5A5', marginTop: 4 }}>
                  {summary.loggedDays}/{summary.expectedDays} {t('colLoggedDays')} ({summary.dataCompletenessPct}%)
                </div>
              </div>
            </div>

            {/* Flock Cycle Progress Bar + Metadata */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 11.5,
                  color: '#D1FAE5',
                  flexWrap: 'wrap',
                  gap: 8,
                }}
              >
                <span>
                  {t('placementDate')}: <strong style={monoStyle}>{activeFlock.placementDate}</strong> ·{' '}
                  {activeFlock.docSupplier}
                </span>
                <span style={monoStyle}>
                  {t('dayLabel')} {summary.currentAgeDay} / {cycleTargetDays} ({cyclePct}%)
                </span>
              </div>
              <div
                style={{
                  height: 7,
                  width: '100%',
                  borderRadius: 9999,
                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    height: '100%',
                    width: `${cyclePct}%`,
                    borderRadius: 9999,
                    backgroundColor: '#34D399',
                    transition: 'width 600ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right: Animated SVG Survival Gauge */}
          <div style={{ display: 'flex', justifyContent: 'center', flex: '0 0 auto', marginInline: 'auto' }}>
            <SurvivalGauge
              survivalPct={survivalPct}
              mortalityPct={summary.cumulativeMortalityPct}
              latestLoggedAgeDay={summary.latestLoggedAgeDay}
              lang={language}
              atDayLabel={t('atDay')}
              discussLabel={t('chatDiscussInChat')}
              onDiscuss={() =>
                discussInChat({
                  type: 'chart',
                  chartKind: 'survival',
                  flockId: activeFlock.id,
                  label: `${activeFlock.flockNumber} · ${survivalPct.toFixed(1)}% ${language === 'ur' ? 'زندہ' : 'Survival'}`,
                })
              }
            />
          </div>
        </div>
      </section>

      {/* 3. Date Range Filter Bar (Springy Shape-Morphing Chips) */}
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
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', color: '#4B5563', paddingInlineEnd: 4 }}>
            <Calendar size={15} strokeWidth={2} />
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
                className="tpf-dash-chip"
                onClick={() => setRangeMode(btn.id)}
                style={{
                  padding: '7px 15px',
                  fontSize: 12.5,
                  fontWeight: active ? 700 : 600,
                  border: active ? '1px solid #0A4D3C' : '1px solid #E2E5DF',
                  borderRadius: active ? 12 : 9999,
                  cursor: 'pointer',
                  backgroundColor: active ? '#0A4D3C' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#374151',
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
                padding: '6px 12px',
                border: '1px solid #D1D5DB',
                borderRadius: 10,
                backgroundColor: '#FFFFFF',
                color: '#181D1A',
                fontSize: 12,
              }}
            />
            <span style={{ fontSize: 12, color: '#6B7280' }}>→</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              aria-label="End date"
              style={{
                ...monoStyle,
                padding: '6px 12px',
                border: '1px solid #D1D5DB',
                borderRadius: 10,
                backgroundColor: '#FFFFFF',
                color: '#181D1A',
                fontSize: 12,
              }}
            />
          </div>
        )}
      </div>

      {/* 4. Two Crisp Focal White Recharts Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 16,
        }}
      >
        {/* Chart 1: Feed (Warm Amber Bars + Deep Forest Line) */}
        <section style={{ ...focalCardStyle, padding: '18px 18px 14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <h3 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 15.5, fontWeight: 700, color: '#181D1A' }}>
              {t('feedChartTitle')}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  ...monoStyle,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 9999,
                  backgroundColor: '#FFFBEB',
                  color: '#B45309',
                  border: '1px solid #FDE68A',
                }}
              >
                {t('unitBags')} / {t('unitKg')}
              </span>
              <button
                type="button"
                className="tpf-dash-chip no-print"
                onClick={() =>
                  discussInChat({
                    type: 'chart',
                    chartKind: 'feed',
                    flockId: activeFlock.id,
                    label: `${activeFlock.flockNumber} · ${t('feedChartTitle')}`,
                  })
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  borderRadius: 9999,
                  border: '1px solid #E2E5DF',
                  backgroundColor: '#F4F5F0',
                  color: '#0A4D3C',
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <MessageCircle size={12} strokeWidth={2.2} />
                <span>{t('chatDiscussInChat')}</span>
              </button>
            </div>
          </div>
          <div style={{ height: 290, direction: 'ltr' }}>
            {chartData.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#6B7280' }}>
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 6, bottom: 4, left: -6 }}>
                  <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#4B5563', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#B45309', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#0A4D3C', fontSize: 11, fontFamily: FONT_MONO }}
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
                    fill="#D97706"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive
                    animationDuration={500}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeFeedBags"
                    name={language === 'ur' ? 'مجموعی فیڈ (بوریاں)' : 'Cum. Feed (Bags)'}
                    stroke="#0A4D3C"
                    strokeWidth={2.8}
                    dot={{ r: 3.5, fill: '#0A4D3C', strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: '#0D6E52', stroke: '#FFFFFF', strokeWidth: 2 }}
                    isAnimationActive
                    animationDuration={500}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Chart 2: Mortality (Terracotta Crimson Bars + Deep Crimson Line) */}
        <section style={{ ...focalCardStyle, padding: '18px 18px 14px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 12,
            }}
          >
            <h3 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 15.5, fontWeight: 700, color: '#181D1A' }}>
              {t('mortalityChartTitle')}
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                style={{
                  ...monoStyle,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 9999,
                  backgroundColor: '#FEF2F2',
                  color: '#B91C1C',
                  border: '1px solid #FECACA',
                }}
              >
                {t('birdsShort')} / %
              </span>
              <button
                type="button"
                className="tpf-dash-chip no-print"
                onClick={() =>
                  discussInChat({
                    type: 'chart',
                    chartKind: 'mortality',
                    flockId: activeFlock.id,
                    label: `${activeFlock.flockNumber} · ${t('mortalityChartTitle')}`,
                  })
                }
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '4px 10px',
                  borderRadius: 9999,
                  border: '1px solid #E2E5DF',
                  backgroundColor: '#F4F5F0',
                  color: '#0A4D3C',
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <MessageCircle size={12} strokeWidth={2.2} />
                <span>{t('chatDiscussInChat')}</span>
              </button>
            </div>
          </div>
          <div style={{ height: 290, direction: 'ltr' }}>
            {chartData.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#6B7280' }}>
                {t('noLogsYet')}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 6, bottom: 4, left: -6 }}>
                  <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="axisLabel"
                    tick={{ fill: '#4B5563', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: '#DC2626', fontSize: 11, fontFamily: FONT_MONO }}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: '#7F1D1D', fontSize: 11, fontFamily: FONT_MONO }}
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
                    fill="#DC2626"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={28}
                    isAnimationActive
                    animationDuration={500}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeMortality"
                    name={language === 'ur' ? 'مجموعی اموات' : 'Cum. Mortality'}
                    stroke="#7F1D1D"
                    strokeWidth={2.8}
                    dot={{ r: 3.5, fill: '#7F1D1D', strokeWidth: 0 }}
                    activeDot={{ r: 6, fill: '#DC2626', stroke: '#FFFFFF', strokeWidth: 2 }}
                    isAnimationActive
                    animationDuration={500}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* 5. Chronological Health & Illness Timeline */}
      <section style={{ ...focalCardStyle, padding: '18px 20px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 14,
          }}
        >
          <h3 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 15.5, fontWeight: 700, color: '#181D1A' }}>
            {t('healthTimelineTitle')}
          </h3>
          <div className="no-print" style={{ display: 'inline-flex', gap: 6 }}>
            <button
              type="button"
              className="tpf-dash-chip"
              onClick={() => setHealthEventsOnly(false)}
              style={{
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: !healthEventsOnly ? 700 : 600,
                border: !healthEventsOnly ? '1px solid #0A4D3C' : '1px solid #E2E5DF',
                borderRadius: !healthEventsOnly ? 10 : 9999,
                cursor: 'pointer',
                backgroundColor: !healthEventsOnly ? '#0A4D3C' : '#F4F5F0',
                color: !healthEventsOnly ? '#FFFFFF' : '#374151',
              }}
            >
              {language === 'ur' ? 'تمام نوٹس' : 'All notes'}
            </button>
            <button
              type="button"
              className="tpf-dash-chip"
              onClick={() => setHealthEventsOnly(true)}
              style={{
                padding: '6px 14px',
                fontSize: 12,
                fontWeight: healthEventsOnly ? 700 : 600,
                border: healthEventsOnly ? '1px solid #DC2626' : '1px solid #E2E5DF',
                borderRadius: healthEventsOnly ? 10 : 9999,
                cursor: 'pointer',
                backgroundColor: healthEventsOnly ? '#FEF2F2' : '#F4F5F0',
                color: healthEventsOnly ? '#B91C1C' : '#374151',
              }}
            >
              {language === 'ur' ? 'بیماری / دوائی / ویکسین' : 'Illness, med & vaccine'}
            </button>
          </div>
        </div>

        {healthTimelineLogs.length === 0 ? (
          <div
            style={{
              padding: '18px 16px',
              borderRadius: 16,
              backgroundColor: '#F4F5F0',
              fontSize: 13,
              color: '#4B5563',
            }}
          >
            {t('noHealthEvents')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {healthTimelineLogs.map((row) => (
              <div
                key={row.id}
                style={{
                  padding: '13px 16px',
                  borderRadius: 16,
                  backgroundColor: '#F4F5F0',
                  display: 'grid',
                  gridTemplateColumns: 'minmax(130px, auto) 1fr auto',
                  gap: 14,
                  alignItems: 'start',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ ...monoStyle, fontSize: 13, fontWeight: 700, color: '#181D1A' }}>
                    {t('dayLabel')} {row.flockAgeDay} · {row.date}
                  </span>
                  <span style={{ ...monoStyle, fontSize: 11, color: '#4B5563' }}>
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
                        color: '#181D1A',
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
                    color: '#6B7280',
                    textAlign: 'end',
                    fontWeight: 600,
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
