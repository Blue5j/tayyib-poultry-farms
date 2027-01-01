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
import { buildAgeComparisonDataset } from '../lib/calculations';
import { useFarmStore } from '../lib/store';
import type { ComparisonPoint, Flock, FlockSummary } from '../types';
import { ExportBar } from './ExportBar';

type CompareMetric =
  | 'feedPerBirdKg'
  | 'cumMortalityPct'
  | 'dailyFeedBags'
  | 'cumFeedBags';

const FONT_MONO = "'IBM Plex Mono', monospace";

const FLOCK_LINE_COLORS = [
  '#166534', // Flock 1: Agricultural Green
  '#1D4ED8', // Flock 2: Technical Blue
  '#B45309', // Flock 3: Industrial Ochre
  '#7C2D12', // Flock 4: Deep Rust
  '#581C87', // Fallback 5
  '#1A1917', // Fallback 6
];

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
        backgroundColor: '#FFFFFF',
        border: '1px solid #1A1917',
        borderRadius: 0,
        padding: '8px 10px',
        fontSize: 12,
        color: '#1A1917',
        minWidth: 210,
      }}
    >
      <div
        style={{
          ...monoStyle,
          fontWeight: 700,
          borderBottom: '1px solid #D6D1C4',
          paddingBottom: 4,
          marginBottom: 6,
        }}
      >
        {dayLabel} {point.day}
      </div>
      <div style={{ display: 'grid', gap: 4 }}>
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
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                <span
                  style={{
                    width: 10,
                    height: 10,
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
                  <span style={{ fontSize: 10, color: '#57534E', fontWeight: 400, marginInlineStart: 6 }}>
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

  // Keep selectedIds valid if flocks list changes (e.g., new flock added or demo reset)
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
        if (prev.length === 1) return prev; // Keep at least 1 selected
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

  const metricOptions: Array<{ id: CompareMetric; label: string; unit: string }> = [
    { id: 'feedPerBirdKg', label: t('metricFeedPerBird'), unit: 'kg/bird' },
    { id: 'cumMortalityPct', label: t('metricCumMortPct'), unit: '%' },
    { id: 'dailyFeedBags', label: t('metricDailyFeed'), unit: t('bagsShort') },
    { id: 'cumFeedBags', label: t('metricCumFeed'), unit: t('bagsShort') },
  ];

  const activeMetricMeta = metricOptions.find((m) => m.id === metric) ?? metricOptions[0];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Header & Flock Multi-Select */}
      <section style={panelStyle}>
        <div style={sectionHeaderStyle}>
          <div>
            <div>{t('compareTitle')}</div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 500,
                textTransform: 'none',
                letterSpacing: 0,
                color: '#57534E',
                marginTop: 2,
              }}
            >
              {t('compareSubtitle')}
            </div>
          </div>
          <ExportBar mode="comparison" selectedFlockIds={selectedIds} />
        </div>

        <div style={{ padding: '10px 12px', borderBottom: '1px solid #1A1917' }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              textTransform: 'uppercase',
              color: '#57534E',
              marginBottom: 8,
            }}
          >
            {t('selectFlocksToCompare')}:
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
                    padding: '7px 10px',
                    minHeight: 38,
                    border: checked ? `2px solid ${swatch}` : '1px solid #D6D1C4',
                    backgroundColor: checked ? '#F4F1EA' : '#FFFFFF',
                    cursor: 'pointer',
                    fontSize: 12,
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
                      width: 10,
                      height: 10,
                      backgroundColor: swatch,
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ ...monoStyle, fontWeight: 700 }}>{flock.flockNumber}</span>
                  <span style={{ color: '#57534E' }}>{flock.shedName}</span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      padding: '1px 5px',
                      border:
                        flock.status === 'active'
                          ? '1px solid #166534'
                          : '1px solid #57534E',
                      color: flock.status === 'active' ? '#166534' : '#57534E',
                      backgroundColor: flock.status === 'active' ? '#ECFDF3' : '#FFFFFF',
                    }}
                  >
                    {flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Metric Switcher */}
        <div
          className="no-print"
          style={{
            padding: '10px 12px',
            backgroundColor: '#F4F1EA',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          {metricOptions.map((opt) => {
            const active = metric === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetric(opt.id)}
                style={{
                  padding: '7px 12px',
                  minHeight: 36,
                  fontSize: 12,
                  fontWeight: 700,
                  border: '1px solid #1A1917',
                  borderRadius: 0,
                  cursor: 'pointer',
                  backgroundColor: active ? '#1A1917' : '#FFFFFF',
                  color: active ? '#F4F1EA' : '#1A1917',
                  borderBottom: active ? '3px solid #B45309' : '1px solid #1A1917',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Age-Based Comparison LineChart */}
      <section style={panelStyle}>
        <div style={sectionHeaderStyle}>
          <span>{activeMetricMeta.label}</span>
          <span style={{ ...monoStyle, fontSize: 11, color: '#57534E' }}>
            {language === 'ur' ? 'عمر کے دن (Day 1 → N)' : 'Aligned by Flock Age (Day 1 → N)'}
          </span>
        </div>

        <div style={{ padding: '14px 12px 10px 6px', height: 320, direction: 'ltr' }}>
          {chartData.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#57534E' }}>
              {t('noLogsYet')}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
                <CartesianGrid stroke="#D6D1C4" strokeDasharray="2 2" />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fill: '#1A1917', fontSize: 11, fontFamily: FONT_MONO }}
                  stroke="#1A1917"
                />
                <YAxis
                  tick={{ fill: '#1A1917', fontSize: 11, fontFamily: FONT_MONO }}
                  stroke="#1A1917"
                  width={48}
                />
                <Tooltip
                  content={
                    <CompareTooltip metric={metric} dayLabel={t('dayLabel')} />
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12, fontFamily: FONT_MONO }} />
                {selectedFlocks.map((flock) => (
                  <Line
                    key={flock.id}
                    type="monotone"
                    dataKey={flock.id}
                    name={`${flock.flockNumber} (${flock.shedName})`}
                    stroke={colorMap[flock.id]}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: colorMap[flock.id], strokeWidth: 0 }}
                    activeDot={{ r: 5.5 }}
                    connectNulls
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Summary Comparison Table */}
      <section style={panelStyle}>
        <div style={sectionHeaderStyle}>
          <span>{language === 'ur' ? 'فلاک کارکردگی کا خلاصہ جدول' : 'Flock Summary Comparison Table'}</span>
          <span style={{ ...monoStyle, fontSize: 11, color: '#57534E' }}>
            {summaries.length} {language === 'ur' ? 'فلاکس' : 'flocks'}
          </span>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 12,
              minWidth: 760,
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#F4F1EA', borderBottom: '2px solid #1A1917' }}>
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
              {summaries.map((s) => {
                const swatch = colorMap[s.flock.id];
                return (
                  <tr
                    key={s.flock.id}
                    style={{
                      borderBottom: '1px solid #D6D1C4',
                      backgroundColor: '#FFFFFF',
                    }}
                  >
                    <td style={tdStyle}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            width: 10,
                            height: 10,
                            backgroundColor: swatch,
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                        <div>
                          <div style={{ ...monoStyle, fontWeight: 700 }}>
                            {s.flock.flockNumber}
                          </div>
                          <div style={{ fontSize: 11, color: '#57534E' }}>
                            {s.flock.shedName} · {s.flock.breed}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td style={tdStyle}>
                      <span
                        style={{
                          padding: '2px 6px',
                          fontSize: 11,
                          fontWeight: 700,
                          textTransform: 'uppercase',
                          border:
                            s.flock.status === 'active'
                              ? '1px solid #166534'
                              : '1px solid #1A1917',
                          backgroundColor:
                            s.flock.status === 'active' ? '#ECFDF3' : '#F4F1EA',
                          color: s.flock.status === 'active' ? '#166534' : '#1A1917',
                        }}
                      >
                        {s.flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                      </span>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end' }}>
                      {s.flock.initialBirdCount.toLocaleString()}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end' }}>
                      <div>
                        {s.loggedDays} / {s.expectedDays}
                      </div>
                      <div style={{ fontSize: 10, color: '#57534E' }}>
                        {s.dataCompletenessPct}% {t('completeness')}
                      </div>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#14532D', fontWeight: 700 }}>
                      <div>
                        {s.cumulativeFeedBags} {t('bagsShort')}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 500, color: '#166534' }}>
                        {s.cumulativeFeedKg.toLocaleString()} {t('kgShort')}
                      </div>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 700 }}>
                      {s.feedPerBirdKg.toFixed(3)} {t('kgShort')}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#991B1B', fontWeight: 700 }}>
                      {s.cumulativeMortality.toLocaleString()}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#991B1B', fontWeight: 700 }}>
                      {s.cumulativeMortalityPct}%
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 700 }}>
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
  padding: '8px 10px',
  textAlign: 'start',
  fontSize: 11,
  fontWeight: 700,
  textTransform: 'uppercase',
  color: '#1A1917',
  borderInlineEnd: '1px solid #D6D1C4',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '9px 10px',
  borderInlineEnd: '1px solid #D6D1C4',
  verticalAlign: 'middle',
};

export default CompareView;
