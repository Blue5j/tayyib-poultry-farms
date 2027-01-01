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
import { Award, GitCompare, MessageCircle } from 'lucide-react';
import { buildAgeComparisonDataset } from '../lib/calculations';
import { useFarmStore } from '../lib/store';
import type { ChatChartKind, ComparisonPoint, Flock, FlockSummary } from '../types';
import { ExportBar } from './ExportBar';

type CompareMetric =
  | 'feedPerBirdKg'
  | 'cumMortalityPct'
  | 'dailyFeedBags'
  | 'cumFeedBags';

const FONT_MONO = "'Roboto Mono', monospace";
const FONT_DISPLAY = "'Roboto Flex', 'Plus Jakarta Sans', system-ui, sans-serif";
const SPRING_SPATIAL = '260ms cubic-bezier(0.34, 1.45, 0.64, 1)';
const SPRING_EFFECTS = '150ms cubic-bezier(0.2, 0, 0, 1)';

const COMPARE_STYLES = `
@keyframes tpfCompareEnter {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.992);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.tpf-compare-root {
  animation: tpfCompareEnter 320ms cubic-bezier(0.22, 1, 0.36, 1);
}
.tpf-compare-chip {
  transition: transform ${SPRING_SPATIAL}, border-radius ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}, color ${SPRING_EFFECTS};
}
.tpf-compare-chip:hover {
  transform: translateY(-1px);
}
.tpf-compare-chip:active {
  transform: scale(0.95);
}
@media (prefers-reduced-motion: reduce) {
  .tpf-compare-root, .tpf-compare-chip {
    animation: none !important;
    transition: none !important;
    transform: none !important;
  }
}
`;

const FLOCK_LINE_COLORS = [
  '#0D6E52', // Deep Forest Green
  '#D97706', // Warm Grain Amber
  '#2563EB', // Crisp Cobalt
  '#DC2626', // Terracotta Crimson
  '#7C3AED', // Violet
  '#4B5563', // Slate
];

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
        border: '1px solid #E2E5DF',
        borderRadius: 16,
        boxShadow: '0 10px 28px rgba(10, 77, 60, 0.14)',
        padding: '12px 14px',
        fontSize: 12,
        color: '#181D1A',
        minWidth: 225,
      }}
    >
      <div
        style={{
          ...monoStyle,
          fontWeight: 700,
          paddingBottom: 6,
          marginBottom: 8,
          borderBottom: '1px solid #F0F2ED',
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
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 600 }}>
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
                  <span style={{ fontSize: 10, color: '#6B7280', fontWeight: 400, marginInlineStart: 6 }}>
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
  const { flocks, logs, settings, language, t, getFlockSummary, discussInChat } = useFarmStore();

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

  // Identify best survival performer when >= 2 logged flocks are compared
  const bestSurvivalFlockId = useMemo(() => {
    const logged = summaries.filter((s) => s.loggedDays > 0);
    if (logged.length < 2) return null;
    const sorted = [...logged].sort(
      (a, b) => a.cumulativeMortalityPct - b.cumulativeMortalityPct
    );
    return sorted[0].flock.id;
  }, [summaries]);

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
        className="tpf-compare-root"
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
        <style>{COMPARE_STYLES}</style>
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
          <GitCompare size={28} strokeWidth={1.9} />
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
          {language === 'ur' ? 'موازنے کے لیے ابھی کوئی فلاک موجود نہیں' : 'No flocks to compare yet'}
        </h2>
        <p
          style={{
            margin: 0,
            maxWidth: 480,
            fontSize: 14,
            lineHeight: language === 'ur' ? 1.85 : 1.6,
            color: '#4B5563',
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
    <div className="tpf-compare-root" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <style>{COMPARE_STYLES}</style>

      {/* Deep-Forest Hero Header + Flock Multi-Select Chips */}
      <section
        style={{
          backgroundColor: '#0A4D3C',
          color: '#FFFFFF',
          borderRadius: 28,
          padding: '22px 24px',
          boxShadow: '0 8px 28px rgba(10, 77, 60, 0.2)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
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
            <h2
              style={{
                margin: 0,
                fontFamily: FONT_DISPLAY,
                fontSize: 20,
                fontWeight: 700,
                color: '#FFFFFF',
              }}
            >
              {t('compareTitle')}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#D1FAE5' }}>
              {t('compareSubtitle')}
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="tpf-compare-chip no-print"
              onClick={() => {
                const kindMap: Record<CompareMetric, ChatChartKind> = {
                  feedPerBirdKg: 'feedPerBird',
                  cumMortalityPct: 'cumMortalityPct',
                  dailyFeedBags: 'dailyFeed',
                  cumFeedBags: 'cumFeed',
                };
                discussInChat({
                  type: 'comparison',
                  flockIds: selectedIds,
                  chartKind: kindMap[metric],
                  label: `${t('compareTitle')} · ${activeMetricMeta.label} (${selectedFlocks
                    .map((f) => f.flockNumber)
                    .join(', ')})`,
                });
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0 14px',
                height: 34,
                borderRadius: 9999,
                border: '1px solid rgba(255,255,255,0.22)',
                backgroundColor: 'rgba(255,255,255,0.14)',
                color: '#FFFFFF',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <MessageCircle size={13} strokeWidth={2.2} />
              <span>{t('chatDiscussInChat')}</span>
            </button>
            <ExportBar mode="comparison" selectedFlockIds={selectedIds} compact onDark />
          </div>
        </div>

        {/* Multi-Flock Shape-Morphing Chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {flocks.map((flock) => {
            const checked = selectedIds.includes(flock.id);
            const swatch = colorMap[flock.id];
            return (
              <label
                key={flock.id}
                className="tpf-compare-chip"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '7px 14px',
                  minHeight: 38,
                  borderRadius: checked ? 12 : 9999,
                  backgroundColor: checked ? '#FFFFFF' : 'rgba(255, 255, 255, 0.12)',
                  color: checked ? '#181D1A' : '#E6F4EF',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: checked ? 700 : 500,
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
                <span style={{ fontSize: 12, opacity: 0.78 }}>{flock.shedName}</span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 9999,
                    color: flock.status === 'active' ? '#065F46' : '#4B5563',
                    backgroundColor: flock.status === 'active' ? '#D1FAE5' : '#F3F4F6',
                  }}
                >
                  {flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Springy Metric Switcher Pills */}
      <div className="no-print" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {metricOptions.map((opt) => {
          const active = metric === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              className="tpf-compare-chip"
              onClick={() => setMetric(opt.id)}
              style={{
                padding: '9px 16px',
                fontSize: 13,
                fontWeight: active ? 700 : 600,
                border: active ? '1px solid #0A4D3C' : '1px solid #E2E5DF',
                borderRadius: active ? 12 : 9999,
                cursor: 'pointer',
                backgroundColor: active ? '#0A4D3C' : '#FFFFFF',
                color: active ? '#FFFFFF' : '#374151',
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Crisp Focal White LineChart Card */}
      <section style={{ ...focalCardStyle, padding: '20px 20px 14px' }}>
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
          <h3 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 700, color: '#181D1A' }}>
            {activeMetricMeta.label}
          </h3>
          <span
            style={{
              ...monoStyle,
              fontSize: 11.5,
              fontWeight: 600,
              color: '#065F46',
              backgroundColor: '#ECFDF5',
              padding: '4px 12px',
              borderRadius: 9999,
            }}
          >
            {language === 'ur' ? 'عمر کے دن (Day 1 → N)' : 'Aligned by Flock Age (Day 1 → N)'}
          </span>
        </div>

        <div style={{ height: 325, direction: 'ltr' }}>
          {chartData.length === 0 ? (
            <div style={{ padding: 24, textAlign: 'center', fontSize: 13, color: '#6B7280' }}>
              {t('noLogsYet')}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 4, left: 4 }}>
                <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fill: '#4B5563', fontSize: 11, fontFamily: FONT_MONO }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#4B5563', fontSize: 11, fontFamily: FONT_MONO }}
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
                    strokeWidth={2.8}
                    dot={{ r: 3.5, fill: colorMap[flock.id], strokeWidth: 0 }}
                    activeDot={{ r: 6.5, stroke: '#FFFFFF', strokeWidth: 2 }}
                    connectNulls
                    isAnimationActive
                    animationDuration={500}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Focal White 9-Column Comparison Table with Best-Performer Highlight */}
      <section style={{ ...focalCardStyle, overflow: 'hidden' }}>
        <div
          style={{
            padding: '18px 20px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <h3 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 16, fontWeight: 700, color: '#181D1A' }}>
            {language === 'ur' ? 'فلاک کارکردگی کا خلاصہ جدول' : 'Flock performance summary'}
          </h3>
          <span
            style={{
              ...monoStyle,
              fontSize: 12,
              fontWeight: 600,
              color: '#4B5563',
              padding: '4px 12px',
              borderRadius: 9999,
              backgroundColor: '#F4F5F0',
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
              {summaries.map((s, idx) => {
                const swatch = colorMap[s.flock.id];
                const isBest = bestSurvivalFlockId === s.flock.id;
                return (
                  <tr
                    key={s.flock.id}
                    style={{
                      backgroundColor: isBest ? '#F4FBF7' : '#FFFFFF',
                      borderBottom: idx < summaries.length - 1 ? '1px solid #F0F2ED' : 'none',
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
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              ...monoStyle,
                              fontWeight: 700,
                              color: '#181D1A',
                            }}
                          >
                            <span>{s.flock.flockNumber}</span>
                            {isBest && (
                              <span
                                title={language === 'ur' ? 'بہترین بقا' : 'Best survival'}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3,
                                  padding: '1px 7px',
                                  borderRadius: 9999,
                                  backgroundColor: '#D1FAE5',
                                  color: '#065F46',
                                  fontSize: 10,
                                  fontFamily: FONT_DISPLAY,
                                  fontWeight: 700,
                                }}
                              >
                                <Award size={11} />
                                {language === 'ur' ? 'بہترین' : 'Best'}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#6B7280' }}>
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
                          fontWeight: 700,
                          borderRadius: 9999,
                          backgroundColor: s.flock.status === 'active' ? '#ECFDF5' : '#F3F4F6',
                          color: s.flock.status === 'active' ? '#065F46' : '#4B5563',
                        }}
                      >
                        {s.flock.status === 'active' ? t('statusActive') : t('statusClosed')}
                      </span>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#181D1A' }}>
                      {s.flock.initialBirdCount.toLocaleString()}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#181D1A' }}>
                      <div>
                        {s.loggedDays} / {s.expectedDays}
                      </div>
                      <div style={{ fontSize: 11, color: '#6B7280' }}>
                        {s.dataCompletenessPct}% {t('completeness')}
                      </div>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#0A4D3C', fontWeight: 700 }}>
                      <div>
                        {s.cumulativeFeedBags} {t('bagsShort')}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 500, color: '#6B7280' }}>
                        {s.cumulativeFeedKg.toLocaleString()} {t('kgShort')}
                      </div>
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 700, color: '#181D1A' }}>
                      {s.feedPerBirdKg.toFixed(3)} {t('kgShort')}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#DC2626', fontWeight: 700 }}>
                      {s.cumulativeMortality.toLocaleString()}
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#DC2626', fontWeight: 700 }}>
                      {s.cumulativeMortalityPct}%
                    </td>

                    <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 700, color: '#181D1A' }}>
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
  color: '#4B5563',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '13px 14px',
  verticalAlign: 'middle',
};

export default CompareView;
