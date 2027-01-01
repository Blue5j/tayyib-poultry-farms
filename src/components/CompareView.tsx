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

const FLOCK_LINE_COLORS = [
  '#0D6E52', // Primary Agricultural Teal-Green
  '#1A73E8', // Enterprise Blue
  '#E37400', // Warm Amber
  '#9334E6', // Plum Purple
  '#137333', // Fallback 5
  '#5F6368', // Fallback 6
];

const cardStyle: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #DADCE0',
  borderRadius: 12,
  boxShadow: '0 1px 2px rgba(60, 64, 67, 0.08)',
};

const cardHeaderStyle: React.CSSProperties = {
  padding: '16px 20px',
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
        border: '1px solid #DADCE0',
        borderRadius: 8,
        boxShadow: '0 4px 12px rgba(60, 64, 67, 0.15)',
        padding: '10px 12px',
        fontSize: 12,
        color: '#202124',
        minWidth: 220,
      }}
    >
      <div
        style={{
          ...monoStyle,
          fontWeight: 600,
          borderBottom: '1px solid #E8EAED',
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
              <span style={{ ...monoStyle, fontWeight: 600 }}>
                {formatMetricValue(metric, entry.value)}
                {metrics?.date ? (
                  <span style={{ fontSize: 10, color: '#80868B', fontWeight: 400, marginInlineStart: 6 }}>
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
          ...cardStyle,
          padding: '44px 24px',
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
          <GitCompare size={24} strokeWidth={1.8} />
        </div>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#202124' }}>
          {language === 'ur' ? 'موازنے کے لیے ابھی کوئی فلاک موجود نہیں' : 'No flocks to compare yet'}
        </h2>
        <p
          style={{
            margin: 0,
            maxWidth: 480,
            fontSize: 14,
            lineHeight: language === 'ur' ? 1.8 : 1.6,
            color: '#5F6368',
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
      {/* Header, Multi-Flock Filter Chips & Metric Segmented Pills */}
      <section style={cardStyle}>
        <div style={cardHeaderStyle}>
          <div>
            <h2 style={{ ...cardTitleStyle, fontSize: 16 }}>{t('compareTitle')}</h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#5F6368' }}>
              {t('compareSubtitle')}
            </p>
          </div>
          <ExportBar mode="comparison" selectedFlockIds={selectedIds} />
        </div>

        {/* Multi-Flock Filter Chips */}
        <div style={{ padding: '14px 20px', borderBottom: '1px solid #E8EAED' }}>
          <div style={{ fontSize: 12, fontWeight: 500, color: '#5F6368', marginBottom: 10 }}>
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
                    padding: '6px 14px',
                    minHeight: 36,
                    borderRadius: 9999,
                    border: checked ? `1.5px solid ${swatch}` : '1px solid #DADCE0',
                    backgroundColor: checked ? '#F8F9FA' : '#FFFFFF',
                    cursor: 'pointer',
                    fontSize: 13,
                    color: '#202124',
                    transition: 'border-color 150ms ease, background-color 150ms ease',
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
                  <span style={{ ...monoStyle, fontWeight: 600 }}>{flock.flockNumber}</span>
                  <span style={{ color: '#5F6368', fontSize: 12 }}>{flock.shedName}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 9999,
                      color: flock.status === 'active' ? '#137333' : '#5F6368',
                      backgroundColor: flock.status === 'active' ? '#E6F4EA' : '#F1F3F4',
                    }}
                  >
                    {flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Segmented Metric Toggle Pills */}
        <div
          className="no-print"
          style={{
            padding: '12px 20px',
            backgroundColor: '#F8F9FA',
            borderBottomLeftRadius: 12,
            borderBottomRightRadius: 12,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              flexWrap: 'wrap',
              gap: 4,
              padding: 4,
              backgroundColor: '#E8EAED',
              borderRadius: 9999,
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
                    padding: '7px 14px',
                    fontSize: 12.5,
                    fontWeight: active ? 600 : 500,
                    border: 'none',
                    borderRadius: 9999,
                    cursor: 'pointer',
                    backgroundColor: active ? '#FFFFFF' : 'transparent',
                    color: active ? '#0D6E52' : '#5F6368',
                    boxShadow: active ? '0 1px 2px rgba(60, 64, 67, 0.14)' : 'none',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Age-Based Comparison LineChart */}
      <section style={cardStyle}>
        <div style={cardHeaderStyle}>
          <h3 style={cardTitleStyle}>{activeMetricMeta.label}</h3>
          <span style={{ ...monoStyle, fontSize: 12, color: '#5F6368' }}>
            {language === 'ur' ? 'عمر کے دن (Day 1 → N)' : 'Aligned by Flock Age (Day 1 → N)'}
          </span>
        </div>

        <div style={{ padding: '18px 16px 14px 6px', height: 330, direction: 'ltr' }}>
          {chartData.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#5F6368' }}>
              {t('noLogsYet')}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
                <CartesianGrid stroke="#E8EAED" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#5F6368', fontSize: 11, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  content={<CompareTooltip metric={metric} dayLabel={t('dayLabel')} />}
                />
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

      {/* Google-Sheets-Style 9-Column Summary Comparison Table */}
      <section style={{ ...cardStyle, overflow: 'hidden' }}>
        <div style={cardHeaderStyle}>
          <h3 style={cardTitleStyle}>
            {language === 'ur' ? 'فلاک کارکردگی کا خلاصہ جدول' : 'Flock performance summary'}
          </h3>
          <span
            style={{
              ...monoStyle,
              fontSize: 12,
              color: '#5F6368',
              padding: '3px 10px',
              borderRadius: 9999,
              backgroundColor: '#F1F3F4',
            }}
          >
            {summaries.length} {language === 'ur' ? 'فلاکس' : 'flocks'}
          </span>
        </div>

        <div style={{ width: '100%', overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 13,
              minWidth: 780,
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#F8F9FA', borderBottom: '1px solid #DADCE0' }}>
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
                      borderBottom: '1px solid #E8EAED',
                      backgroundColor: '#FFFFFF',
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
                          <div style={{ ...monoStyle, fontWeight: 600, color: '#202124' }}>
                            {s.flock.flockNumber}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#5F6368' }}>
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
                            s.flock.status === 'active' ? '#E6F4EA' : '#F1F3F4',
                          color: s.flock.status === 'active' ? '#137333' : '#5F6368',
                        }}
                      >
                        {s.flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                      </span>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#202124' }}>
                      {s.flock.initialBirdCount.toLocaleString()}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#202124' }}>
                      <div>
                        {s.loggedDays} / {s.expectedDays}
                      </div>
                      <div style={{ fontSize: 11, color: '#5F6368' }}>
                        {s.dataCompletenessPct}% {t('completeness')}
                      </div>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#137333', fontWeight: 600 }}>
                      <div>
                        {s.cumulativeFeedBags} {t('bagsShort')}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 500, color: '#5F6368' }}>
                        {s.cumulativeFeedKg.toLocaleString()} {t('kgShort')}
                      </div>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 600, color: '#202124' }}>
                      {s.feedPerBirdKg.toFixed(3)} {t('kgShort')}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#C5221F', fontWeight: 600 }}>
                      {s.cumulativeMortality.toLocaleString()}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#C5221F', fontWeight: 600 }}>
                      {s.cumulativeMortalityPct}%
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 600, color: '#202124' }}>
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
  padding: '11px 14px',
  textAlign: 'start',
  fontSize: 12,
  fontWeight: 600,
  color: '#5F6368',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '12px 14px',
  verticalAlign: 'middle',
};

export default CompareView;
