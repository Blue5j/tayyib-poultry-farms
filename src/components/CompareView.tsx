import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { GitCompare } from 'lucide-react';
import { buildAgeComparisonDataset } from '../lib/calculations';
import { useFarmStore } from '../lib/store';
import type { ComparisonPoint, Flock, FlockSummary } from '../types';
import { ExportBar } from './ExportBar';

type CompareMetric =
  | 'feedPerBirdKg'
  | 'cumMortalityPct'
  | 'dailyFeedBags'
  | 'cumFeedBags';

const FONT_MONO = "'Roboto Mono', monospace";
const FONT_DISPLAY = "'Roboto Flex', 'Plus Jakarta Sans', system-ui, sans-serif";
const SPRING_SPATIAL = 'var(--md-spring-spatial-fast, 260ms cubic-bezier(0.34, 1.45, 0.64, 1))';
const SPRING_EFFECTS = 'var(--md-spring-effects-fast, 150ms cubic-bezier(0.2, 0, 0, 1))';

const FLOCK_LINE_COLORS = [
  '#0D6E52', // Primary Agricultural Teal-Green
  '#1A73E8', // Enterprise Blue
  '#E37400', // Warm Amber
  '#9334E6', // Plum Purple
  '#3A6475', // Tertiary Slate Teal
  '#486358', // Secondary Sage
];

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

function formatMetricValue(metric: CompareMetric, val: number): string {
  if (metric === 'feedPerBirdKg') return `${val.toFixed(3)} kg`;
  if (metric === 'cumMortalityPct') return `${val.toFixed(2)}%`;
  return `${val}`;
}

interface CompareTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey: string;
    name: string;
    value: number;
    color: string;
    payload: { day: number; rawPoint: ComparisonPoint };
  }>;
  metric: CompareMetric;
  dayLabel: string;
}

const CompareTooltip: React.FC<CompareTooltipProps> = ({
  active,
  payload,
  metric,
  dayLabel,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload.rawPoint;

  return (
    <div
      style={{
        backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
        borderRadius: 16,
        boxShadow: '0 6px 20px rgba(13, 40, 30, 0.14)',
        padding: '12px 14px',
        fontSize: 12,
        color: 'var(--md-sys-color-on-surface, #181D1A)',
        minWidth: 225,
      }}
    >
      <div
        style={{
          ...monoStyle,
          fontWeight: 700,
          paddingBottom: 6,
          marginBottom: 8,
        }}
      >
        {dayLabel} {point.day}
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        {payload.map((entry) => {
          const flockId = String(entry.dataKey);
          const metrics = point.flocks[flockId];
          return (
            <div
              key={flockId}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 500 }}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 9999,
                    backgroundColor: entry.color,
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                />
                <span>{entry.name}</span>
              </span>
              <span style={{ ...monoStyle, fontWeight: 700 }}>
                {formatMetricValue(metric, entry.value)}
                {metrics?.date ? (
                  <span
                    style={{
                      fontSize: 10,
                      color: 'var(--md-sys-color-on-surface-variant, #414944)',
                      fontWeight: 400,
                      marginInlineStart: 6,
                    }}
                  >
                    ({metrics.date})
                  </span>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CompareView: React.FC = () => {
  const { flocks, logs, settings, language, t, getFlockSummary } = useFarmStore();

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    flocks.slice(0, 4).map((f) => f.id)
  );
  const [metric, setMetric] = useState<CompareMetric>('feedPerBirdKg');

  useEffect(() => {
    setSelectedIds((prev) => {
      const valid = prev.filter((id) => flocks.some((f) => f.id === id));
      if (valid.length > 0) return valid;
      return flocks.slice(0, 4).map((f) => f.id);
    });
  }, [flocks]);

  const toggleFlock = (flockId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(flockId)) {
        if (prev.length === 1) return prev;
        return prev.filter((id) => id !== flockId);
      }
      return [...prev, flockId];
    });
  };

  const selectedFlocks: Flock[] = useMemo(
    () => flocks.filter((f) => selectedIds.includes(f.id)),
    [flocks, selectedIds]
  );

  const colorMap = useMemo(() => {
    const map: Record<string, string> = {};
    flocks.forEach((f, idx) => {
      map[f.id] = FLOCK_LINE_COLORS[idx % FLOCK_LINE_COLORS.length];
    });
    return map;
  }, [flocks]);

  const comparisonPoints = useMemo(
    () =>
      buildAgeComparisonDataset(selectedFlocks, logs, {
        bagWeightKg: settings.feedBagWeightKg,
        placementIsDayOne: settings.placementIsDayOne,
        includeQueued: true,
      }),
    [selectedFlocks, logs, settings.feedBagWeightKg, settings.placementIsDayOne]
  );

  const chartData = useMemo(() => {
    return comparisonPoints.map((pt) => {
      const row: Record<string, unknown> = {
        day: pt.day,
        dayLabel: `${language === 'ur' ? 'دن' : 'Day'} ${pt.day}`,
        rawPoint: pt,
      };
      for (const flock of selectedFlocks) {
        const m = pt.flocks[flock.id];
        if (m) {
          row[flock.id] = m[metric];
        }
      }
      return row;
    });
  }, [comparisonPoints, selectedFlocks, metric, language]);

  const summaries: FlockSummary[] = useMemo(
    () =>
      selectedFlocks
        .map((f) => getFlockSummary(f.id))
        .filter((s): s is FlockSummary => s !== null),
    [selectedFlocks, getFlockSummary]
  );

  const metricOptions: Array<{ id: CompareMetric; label: string }> = [
    { id: 'feedPerBirdKg', label: t('metricFeedPerBird') },
    { id: 'cumMortalityPct', label: t('metricCumMortPct') },
    { id: 'dailyFeedBags', label: t('metricDailyFeed') },
    { id: 'cumFeedBags', label: t('metricCumFeed') },
  ];

  const activeMetricMeta = metricOptions.find((m) => m.id === metric) ?? metricOptions[0];

  if (flocks.length === 0) {
    return (
      <section
        style={{
          ...tonalCardStyle,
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
          <GitCompare size={26} strokeWidth={1.9} />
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
          {language === 'ur' ? 'موازنے کے لیے ابھی کوئی فلاک موجود نہیں' : 'No flocks to compare yet'}
        </h2>
        <p
          style={{
            margin: 0,
            maxWidth: 480,
            fontSize: 14,
            lineHeight: language === 'ur' ? 1.85 : 1.6,
            color: 'var(--md-sys-color-on-surface-variant, #414944)',
          }}
        >
          {language === 'ur'
            ? 'اپنا پہلا فلاک بنانے کے لیے ایڈمن موڈ کھولیں اور ایڈمن ٹیب میں جائیں۔ مختلف شیڈز کے فلاکس شامل ہونے پر آپ ان کی کارکردگی کا عمر (دن 1، دن 2...) کے لحاظ سے موازنہ کر سکیں گے۔'
            : 'Unlock Admin Mode and open the Admin tab to create your first flock. As you add batches across sheds, you can compare their feed and mortality performance side-by-side by flock age (Day 1, Day 2, ...).'}
        </p>
      </section>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Header, Multi-Flock Shape-Morphing Chips & Metric Switcher */}
      <section style={{ ...tonalCardStyle, padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h2 style={{ ...cardTitleStyle, fontSize: 18 }}>{t('compareTitle')}</h2>
            <p
              style={{
                margin: '4px 0 0',
                fontSize: 13,
                color: 'var(--md-sys-color-on-surface-variant, #414944)',
              }}
            >
              {t('compareSubtitle')}
            </p>
          </div>
          <ExportBar mode="comparison" selectedFlockIds={selectedIds} />
        </div>

        {/* Multi-Flock Filter Chips (Pill -> 12px Shape Morphing) */}
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 16,
            backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
          }}
        >
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--md-sys-color-on-surface-variant, #414944)',
              marginBottom: 10,
            }}
          >
            {t('selectFlocksToCompare')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {flocks.map((flock) => {
              const checked = selectedIds.includes(flock.id);
              const swatch = colorMap[flock.id];
              return (
                <label
                  key={flock.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 14px',
                    minHeight: 38,
                    borderRadius: checked ? 12 : 9999,
                    backgroundColor: checked
                      ? 'var(--md-sys-color-secondary-container, #CBE9DA)'
                      : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
                    color: checked
                      ? 'var(--md-sys-color-on-secondary-container, #052017)'
                      : 'var(--md-sys-color-on-surface, #181D1A)',
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: checked ? 700 : 500,
                    transition: `border-radius ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}`,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFlock(flock.id)}
                    style={{ accentColor: swatch, width: 15, height: 15, cursor: 'pointer' }}
                  />
                  <span
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 9999,
                      backgroundColor: swatch,
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  <span style={monoStyle}>{flock.flockNumber}</span>
                  <span style={{ color: 'var(--md-sys-color-on-surface-variant, #414944)', fontSize: 12, fontWeight: 500 }}>
                    {flock.shedName}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 9999,
                      color:
                        flock.status === 'active'
                          ? 'var(--md-sys-color-on-primary-container, #002116)'
                          : 'var(--md-sys-color-on-surface-variant, #414944)',
                      backgroundColor:
                        flock.status === 'active'
                          ? 'var(--md-sys-color-primary-container, #A7F3D0)'
                          : 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
                    }}
                  >
                    {flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Shape-Morphing Metric Toggle Chips */}
        <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {metricOptions.map((opt) => {
            const active = metric === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetric(opt.id)}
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
                  transition: `border-radius ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}`,
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Age-Based Comparison LineChart */}
      <section style={{ ...tonalCardStyle, paddingBottom: 14 }}>
        <div style={cardHeaderStyle}>
          <h3 style={cardTitleStyle}>{activeMetricMeta.label}</h3>
          <span style={{ ...monoStyle, fontSize: 12, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
            {language === 'ur' ? 'عمر کے دن (Day 1 → N)' : 'Aligned by Flock Age (Day 1 → N)'}
          </span>
        </div>

        <div
          style={{
            margin: '0 14px',
            padding: '16px 14px 10px 6px',
            height: 325,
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
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
                <CartesianGrid stroke="#DAE4DD" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#414944', fontSize: 11, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip content={<CompareTooltip metric={metric} dayLabel={t('dayLabel')} />} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                {selectedFlocks.map((flock) => (
                  <Line
                    key={flock.id}
                    type="monotone"
                    dataKey={flock.id}
                    name={`${flock.flockNumber} (${flock.shedName})`}
                    stroke={colorMap[flock.id]}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: colorMap[flock.id], strokeWidth: 0 }}
                    activeDot={{ r: 6, stroke: '#FFFFFF', strokeWidth: 2 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Tonal 9-Column Summary Comparison Table */}
      <section style={{ ...tonalCardStyle, paddingBottom: 14 }}>
        <div style={cardHeaderStyle}>
          <h3 style={cardTitleStyle}>
            {language === 'ur' ? 'فلاک کارکردگی کا خلاصہ جدول' : 'Flock performance summary'}
          </h3>
          <span
            style={{
              ...monoStyle,
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--md-sys-color-on-surface-variant, #414944)',
              padding: '4px 12px',
              borderRadius: 9999,
              backgroundColor: 'var(--md-sys-color-surface-container-high, #E2EAE4)',
            }}
          >
            {summaries.length} {language === 'ur' ? 'فلاکس' : 'flocks'}
          </span>
        </div>

        <div
          style={{
            margin: '0 14px',
            borderRadius: 16,
            backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
            overflowX: 'auto',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 13,
              minWidth: 780,
            }}
          >
            <thead>
              <tr style={{ backgroundColor: 'var(--md-sys-color-surface-container, #E9F0EA)' }}>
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
              {summaries.map((s, idx) => {
                const swatch = colorMap[s.flock.id];
                return (
                  <tr
                    key={s.flock.id}
                    style={{
                      borderBottom:
                        idx < summaries.length - 1
                          ? '1px solid var(--md-sys-color-surface-container, #E9F0EA)'
                          : 'none',
                    }}
                  >
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: 9999,
                            backgroundColor: swatch,
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div
                            style={{
                              ...monoStyle,
                              fontWeight: 600,
                              color: 'var(--md-sys-color-on-surface, #181D1A)',
                            }}
                          >
                            {s.flock.flockNumber}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
                            {s.flock.shedName} · {s.flock.breed}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '3px 10px',
                          fontSize: 11.5,
                          fontWeight: 600,
                          borderRadius: 9999,
                          backgroundColor:
                            s.flock.status === 'active'
                              ? 'var(--md-sys-color-primary-container, #A7F3D0)'
                              : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
                          color:
                            s.flock.status === 'active'
                              ? 'var(--md-sys-color-on-primary-container, #002116)'
                              : 'var(--md-sys-color-on-surface-variant, #414944)',
                        }}
                      >
                        {s.flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                      </span>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: 'var(--md-sys-color-on-surface, #181D1A)' }}>
                      {s.flock.initialBirdCount.toLocaleString()}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: 'var(--md-sys-color-on-surface, #181D1A)' }}>
                      <div>
                        {s.loggedDays} / {s.expectedDays}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
                        {s.dataCompletenessPct}% {t('completeness')}
                      </div>
                    </td>

                    <td
                      style={{
                        ...tdStyle,
                        ...monoStyle,
                        textAlign: 'end',
                        color: 'var(--md-sys-color-primary, #0D6E52)',
                        fontWeight: 700,
                      }}
                    >
                      <div>
                        {s.cumulativeFeedBags} {t('bagsShort')}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--md-sys-color-on-surface-variant, #414944)' }}>
                        {s.cumulativeFeedKg.toLocaleString()} {t('kgShort')}
                      </div>
                    </td>

                    <td
                      style={{
                        ...tdStyle,
                        ...monoStyle,
                        textAlign: 'end',
                        fontWeight: 600,
                        color: 'var(--md-sys-color-on-surface, #181D1A)',
                      }}
                    >
                      {s.feedPerBirdKg.toFixed(3)} {t('kgShort')}
                    </td>

                    <td
                      style={{
                        ...tdStyle,
                        ...monoStyle,
                        textAlign: 'end',
                        color: 'var(--md-sys-color-error, #BA1A1A)',
                        fontWeight: 700,
                      }}
                    >
                      {s.cumulativeMortality.toLocaleString()}
                    </td>

                    <td
                      style={{
                        ...tdStyle,
                        ...monoStyle,
                        textAlign: 'end',
                        color: 'var(--md-sys-color-error, #BA1A1A)',
                        fontWeight: 700,
                      }}
                    >
                      {s.cumulativeMortalityPct}%
                    </td>

                    <td
                      style={{
                        ...tdStyle,
                        ...monoStyle,
                        textAlign: 'end',
                        fontWeight: 600,
                        color: 'var(--md-sys-color-on-surface, #181D1A)',
                      }}
                    >
                      {s.remainingBirds.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

const thStyle: React.CSSProperties = {
  padding: '12px 14px',
  textAlign: 'start',
  fontSize: 12,
  fontWeight: 600,
  color: 'var(--md-sys-color-on-surface-variant, #414944)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '13px 14px',
  verticalAlign: 'middle',
};

export default CompareView;
