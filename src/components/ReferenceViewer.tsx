import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Calendar,
  FileText,
  GitCompare,
  Layers,
  Table2,
  X,
} from 'lucide-react';
import { buildAgeComparisonDataset } from '../lib/calculations';
import { getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { ChatAttachmentType, ChatChartKind, HealthTag } from '../types';
import { ExportBar } from './ExportBar';

export interface ReferenceViewerProps {
  onJumpToDate?: (flockId: string, date: string) => void;
}

const FONT_MONO = "'Roboto Mono', monospace";
const FONT_DISPLAY = "'Roboto Flex', 'Plus Jakarta Sans', system-ui, sans-serif";

const VIEWER_STYLES = `
@keyframes tpfRefBackdrop {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes tpfRefZoomIn {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(12px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
.tpf-ref-backdrop {
  animation: tpfRefBackdrop 180ms ease-out;
}
.tpf-ref-shell {
  animation: tpfRefZoomIn 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  .tpf-ref-backdrop, .tpf-ref-shell {
    animation: none !important;
  }
}
`;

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

const COMPARE_COLORS = ['#0D6E52', '#D97706', '#2563EB', '#DC2626', '#7C3AED', '#4B5563'];

type CompareMetricKey = 'feedPerBirdKg' | 'cumMortalityPct' | 'dailyFeedBags' | 'cumFeedBags';

function chartKindToCompareMetric(kind?: ChatChartKind): CompareMetricKey {
  if (kind === 'cumMortalityPct') return 'cumMortalityPct';
  if (kind === 'dailyFeed') return 'dailyFeedBags';
  if (kind === 'cumFeed') return 'cumFeedBags';
  return 'feedPerBirdKg';
}

export const ReferenceViewer: React.FC<ReferenceViewerProps> = ({ onJumpToDate }) => {
  const {
    flocks,
    logs,
    settings,
    language,
    t,
    openReference,
    openReferenceMeta,
    setOpenReference,
    setSelectedFlockId,
    setActiveTab,
    getComputedLogs,
    getFlockSummary,
  } = useFarmStore();

  const [compareMetric, setCompareMetric] = useState<CompareMetricKey>('feedPerBirdKg');

  useEffect(() => {
    if (openReference?.type === 'comparison') {
      setCompareMetric(chartKindToCompareMetric(openReference.chartKind));
    }
  }, [openReference]);

  useEffect(() => {
    if (!openReference) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenReference(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openReference, setOpenReference]);

  const typeMeta = useMemo(() => {
    const map: Record<ChatAttachmentType, { label: string; icon: React.ReactNode }> = {
      log: { label: t('chatLinkTypeLog'), icon: <FileText size={14} /> },
      flock: { label: t('chatLinkTypeFlock'), icon: <Layers size={14} /> },
      chart: { label: t('chatLinkTypeChart'), icon: <BarChart3 size={14} /> },
      comparison: { label: t('chatLinkTypeComparison'), icon: <GitCompare size={14} /> },
      day: { label: t('chatLinkTypeDay'), icon: <Calendar size={14} /> },
      register: { label: t('chatLinkTypeRegister'), icon: <Table2 size={14} /> },
    };
    return openReference ? map[openReference.type] : null;
  }, [openReference, t]);

  if (!openReference || typeof document === 'undefined') return null;

  const close = () => setOpenReference(null);

  const openInDailyLog = (flockId: string, date?: string) => {
    setSelectedFlockId(flockId);
    if (date && onJumpToDate) {
      onJumpToDate(flockId, date);
    } else {
      setActiveTab('daily-log');
    }
    close();
  };

  const renderDeletedState = () => (
    <div
      style={{
        maxWidth: 480,
        margin: '48px auto',
        padding: '36px 24px',
        backgroundColor: '#FFFFFF',
        borderRadius: 24,
        border: '1px solid #FECACA',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <div
        style={{
          width: 52,
          height: 52,
          borderRadius: 16,
          backgroundColor: '#FEF2F2',
          color: '#DC2626',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <AlertCircle size={26} />
      </div>
      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#181D1A' }}>
        {t('chatDeletedItem')}
      </h3>
      <p style={{ margin: 0, fontSize: 13.5, color: '#4B5563' }}>
        {openReference.label}
      </p>
    </div>
  );

  const renderLogView = () => {
    const rawLog = openReference.logId ? logs.find((l) => l.id === openReference.logId) : undefined;
    const flockId = openReference.flockId ?? rawLog?.flockId;
    const flock = flocks.find((f) => f.id === flockId);
    if (!flock) return renderDeletedState();
    const computed = getComputedLogs(flock.id);
    const row = openReference.logId
      ? computed.find((l) => l.id === openReference.logId)
      : openReference.date
      ? computed.find((l) => l.date === openReference.date)
      : undefined;
    if (!row) return renderDeletedState();

    const ml = settings.mortalityLabels;

    return (
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 24,
            border: '1px solid #E6E8E2',
            padding: '22px 24px',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ ...monoStyle, fontSize: 20, fontWeight: 700, color: '#181D1A' }}>
                  {flock.flockNumber}
                </span>
                <span
                  style={{
                    ...monoStyle,
                    padding: '4px 12px',
                    borderRadius: 9999,
                    backgroundColor: '#0A4D3C',
                    color: '#A7F3D0',
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  {t('dayLabel')} {row.flockAgeDay}
                </span>
                <span style={{ ...monoStyle, fontSize: 14, color: '#4B5563', fontWeight: 600 }}>
                  {row.date}
                </span>
              </div>
              <div style={{ fontSize: 13, color: '#6B7280', marginTop: 4 }}>
                {flock.shedName} · {flock.breed} · {row.submittedByName}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => openInDailyLog(flock.id, row.date)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0 16px',
                  height: 36,
                  borderRadius: 9999,
                  border: 'none',
                  backgroundColor: '#0A4D3C',
                  color: '#FFFFFF',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span>{language === 'ur' ? 'روزانہ اندراج میں کھولیں' : 'Open in Daily Log'}</span>
                <ArrowUpRight size={15} />
              </button>
            </div>
          </div>

          {/* Feed & Mortality Detail Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
            <div style={{ padding: '16px 18px', borderRadius: 18, backgroundColor: '#FFFBEB', border: '1px solid #FDE68A' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#B45309' }}>{t('feedSection')}</div>
              <div style={{ ...monoStyle, fontSize: 28, fontWeight: 700, color: '#181D1A', marginTop: 6 }}>
                {row.dailyFeedBags} <span style={{ fontSize: 13, color: '#B45309' }}>{t('bagsShort')}</span>
              </div>
              <div style={{ ...monoStyle, fontSize: 12.5, color: '#4B5563', marginTop: 4 }}>
                {row.dailyFeedKg.toLocaleString()} {t('kgShort')} ({row.dayFeedBags} + {row.nightFeedBags})
              </div>
              <div style={{ ...monoStyle, fontSize: 12.5, fontWeight: 700, color: '#0A4D3C', marginTop: 8 }}>
                {t('cumFeed')}: {row.cumulativeFeedBags} {t('bagsShort')} ({row.cumulativeFeedKg.toLocaleString()} {t('kgShort')})
              </div>
            </div>

            <div style={{ padding: '16px 18px', borderRadius: 18, backgroundColor: '#FEF2F2', border: '1px solid #FECACA' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#B91C1C' }}>{t('mortalitySection')}</div>
              <div style={{ ...monoStyle, fontSize: 28, fontWeight: 700, color: '#B91C1C', marginTop: 6 }}>
                {row.dailyMortality24h} <span style={{ fontSize: 13 }}>{t('birdsShort')}</span>
              </div>
              <div style={{ ...monoStyle, fontSize: 12.5, color: '#4B5563', marginTop: 4 }}>
                {language === 'ur' ? ml.col1Ur : ml.col1En}: {row.dayMortality ?? '—'} ·{' '}
                {language === 'ur' ? ml.col2Ur : ml.col2En}: {row.nightMortality ?? '—'}
              </div>
              <div style={{ ...monoStyle, fontSize: 12.5, fontWeight: 700, color: '#991B1B', marginTop: 8 }}>
                {t('cumMortalityKpi')}: {row.cumulativeMortality} ({row.cumulativeMortalityPct}%) ·{' '}
                {t('remainingBirds')}: {row.remainingBirds.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Health Tags & Remarks */}
          <div style={{ padding: '14px 18px', borderRadius: 16, backgroundColor: '#F4F5F0', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {row.healthTags.map((tg) => {
                const st = TAG_STYLES[tg] ?? TAG_STYLES.normal;
                return (
                  <span
                    key={tg}
                    style={{
                      padding: '4px 11px',
                      borderRadius: 9999,
                      fontSize: 12,
                      fontWeight: 700,
                      color: st.color,
                      backgroundColor: st.bg,
                    }}
                  >
                    {getHealthTagLabel(tg, language)}
                  </span>
                );
              })}
            </div>
            <div dir="auto" style={{ fontSize: 14, color: '#181D1A', lineHeight: 1.75 }}>
              {row.remarks || (language === 'ur' ? 'کوئی ریمارکس درج نہیں' : 'No remarks recorded.')}
            </div>
          </div>

          <ExportBar mode="single-log" flockId={flock.id} logId={row.id} />
        </div>
      </div>
    );
  };

  const renderFlockView = () => {
    const flock = flocks.find((f) => f.id === openReference.flockId);
    const summary = flock ? getFlockSummary(flock.id) : null;
    if (!flock || !summary) return renderDeletedState();

    const survivalPct = Math.max(0, Math.min(100, 100 - summary.cumulativeMortalityPct));
    const radius = 48;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - survivalPct / 100);

    return (
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            backgroundColor: '#0A4D3C',
            color: '#FFFFFF',
            borderRadius: 28,
            padding: '24px 26px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 20,
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ ...monoStyle, fontSize: 22, fontWeight: 700 }}>{flock.flockNumber}</span>
              <span style={{ ...monoStyle, padding: '4px 12px', borderRadius: 9999, backgroundColor: '#A7F3D0', color: '#063B2D', fontSize: 12.5, fontWeight: 800 }}>
                {t('dayLabel')} {summary.currentAgeDay}
              </span>
              <span style={{ fontSize: 13, color: '#D1FAE5' }}>
                {flock.shedName} · {flock.breed}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
              <div style={{ padding: '12px 14px', borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11.5, color: '#FDE68A', fontWeight: 600 }}>{t('cumFeedKpi')}</div>
                <div style={{ ...monoStyle, fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  {summary.cumulativeFeedBags} {t('bagsShort')}
                </div>
                <div style={{ ...monoStyle, fontSize: 11.5, color: '#D1FAE5' }}>
                  {summary.cumulativeFeedKg.toLocaleString()} {t('kgUnit')} · {summary.feedPerBirdKg.toFixed(3)}{' '}
                  {t('kgUnit')}/{language === 'ur' ? 'پرندہ' : 'bird'}
                </div>
              </div>

              <div style={{ padding: '12px 14px', borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11.5, color: '#A7F3D0', fontWeight: 600 }}>{t('remainingBirdsKpi')}</div>
                <div style={{ ...monoStyle, fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                  {summary.remainingBirds.toLocaleString()}
                </div>
                <div style={{ ...monoStyle, fontSize: 11.5, color: '#D1FAE5' }}>
                  / {flock.initialBirdCount.toLocaleString()} {t('birdsPlaced')}
                </div>
              </div>

              <div style={{ padding: '12px 14px', borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)' }}>
                <div style={{ fontSize: 11.5, color: '#FCA5A5', fontWeight: 600 }}>{t('cumMortalityKpi')}</div>
                <div style={{ ...monoStyle, fontSize: 24, fontWeight: 700, color: '#FECACA', marginTop: 4 }}>
                  {summary.cumulativeMortality.toLocaleString()}
                </div>
                <div style={{ ...monoStyle, fontSize: 11.5, color: '#FCA5A5' }}>
                  {summary.cumulativeMortalityPct}% ({summary.loggedDays}/{summary.expectedDays} {t('dayLabel')})
                </div>
              </div>
            </div>

            <div style={{ fontSize: 12.5, color: '#D1FAE5' }}>
              {t('placementDate')}: <strong style={monoStyle}>{flock.placementDate}</strong> · {flock.docSupplier} · {flock.supervisorName}
            </div>
          </div>

          <div style={{ position: 'relative', width: 120, height: 120, marginInline: 'auto' }}>
            <svg width={120} height={120} viewBox="0 0 120 120" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx={60} cy={60} r={radius} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={10} />
              <circle
                cx={60}
                cy={60}
                r={radius}
                fill="none"
                stroke="#34D399"
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ ...monoStyle, fontSize: 20, fontWeight: 700 }}>{survivalPct.toFixed(1)}%</span>
              <span style={{ fontSize: 11, color: '#A7F3D0', fontWeight: 600 }}>{t('aliveLabel')}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={() => {
              setSelectedFlockId(flock.id);
              setActiveTab('charts');
              close();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '0 18px',
              height: 40,
              borderRadius: 9999,
              border: 'none',
              backgroundColor: '#0A4D3C',
              color: '#FFFFFF',
              fontSize: 13.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <span>{t('tabCharts')}</span>
            <ArrowUpRight size={15} />
          </button>
        </div>
      </div>
    );
  };

  const renderChartView = () => {
    const flock = flocks.find((f) => f.id === openReference.flockId);
    if (!flock) return renderDeletedState();
    const computed = getComputedLogs(flock.id);
    const summary = getFlockSummary(flock.id);
    const kind = openReference.chartKind ?? 'feed';

    const data = computed.map((r) => ({
      ...r,
      axisLabel: `${language === 'ur' ? 'دن' : 'D'}${r.flockAgeDay}`,
      survivalPct: Number((100 - r.cumulativeMortalityPct).toFixed(2)),
    }));

    return (
      <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 24,
            border: '1px solid #E6E8E2',
            padding: '22px 24px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
            <div>
              <h3 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 18, fontWeight: 700, color: '#181D1A' }}>
                {flock.flockNumber} · {flock.shedName}
              </h3>
              {summary && (
                <div style={{ ...monoStyle, fontSize: 12.5, color: '#4B5563', marginTop: 4 }}>
                  {t('cumFeedKpi')}: {summary.cumulativeFeedBags} {t('bagsShort')} ({summary.cumulativeFeedKg.toLocaleString()} {t('kgShort')}) ·{' '}
                  {t('cumMortalityKpi')}: {summary.cumulativeMortality} ({summary.cumulativeMortalityPct}%)
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedFlockId(flock.id);
                setActiveTab('charts');
                close();
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0 14px',
                height: 36,
                borderRadius: 9999,
                border: '1px solid #E2E5DF',
                backgroundColor: '#F4F5F0',
                color: '#181D1A',
                fontSize: 12.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>{t('tabCharts')}</span>
              <ArrowUpRight size={14} />
            </button>
          </div>

          {data.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: '#6B7280', fontSize: 14 }}>
              {t('noLogsYet')}
            </div>
          ) : (
            <div style={{ height: 420, direction: 'ltr' }}>
              <ResponsiveContainer width="100%" height="100%">
                {kind === 'mortality' ? (
                  <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 8, left: 0 }}>
                    <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="axisLabel" tick={{ fill: '#4B5563', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="left" tick={{ fill: '#DC2626', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: '#7F1D1D', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Legend />
                    <Bar yAxisId="left" dataKey="dailyMortality24h" name={language === 'ur' ? '24 گھنٹے اموات' : '24h Mortality'} fill="#DC2626" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Line yAxisId="right" type="monotone" dataKey="cumulativeMortality" name={language === 'ur' ? 'مجموعی اموات' : 'Cum. Mortality'} stroke="#7F1D1D" strokeWidth={3} dot={{ r: 4 }} />
                  </ComposedChart>
                ) : kind === 'survival' ? (
                  <LineChart data={data} margin={{ top: 10, right: 16, bottom: 8, left: 4 }}>
                    <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="axisLabel" tick={{ fill: '#4B5563', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <YAxis domain={['auto', 100]} tick={{ fill: '#059669', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="survivalPct" name={language === 'ur' ? 'بقا (%)' : 'Survival (%)'} stroke="#059669" strokeWidth={3} dot={{ r: 4, fill: '#059669' }} />
                  </LineChart>
                ) : (
                  <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 8, left: 0 }}>
                    <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="axisLabel" tick={{ fill: '#4B5563', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="left" tick={{ fill: '#B45309', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fill: '#0A4D3C', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Legend />
                    <Bar yAxisId="left" dataKey="dailyFeedBags" name={language === 'ur' ? '24 گھنٹے فیڈ (بوریاں)' : '24h Feed (Bags)'} fill="#D97706" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Line yAxisId="right" type="monotone" dataKey="cumulativeFeedBags" name={language === 'ur' ? 'مجموعی فیڈ (بوریاں)' : 'Cum. Feed (Bags)'} stroke="#0A4D3C" strokeWidth={3} dot={{ r: 4 }} />
                  </ComposedChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderComparisonView = () => {
    const ids =
      openReference.flockIds && openReference.flockIds.length > 0
        ? openReference.flockIds
        : flocks.map((f) => f.id);
    const targetFlocks = flocks.filter((f) => ids.includes(f.id));
    if (targetFlocks.length === 0) return renderDeletedState();

    const points = buildAgeComparisonDataset(targetFlocks, logs, {
      bagWeightKg: settings.feedBagWeightKg,
      placementIsDayOne: settings.placementIsDayOne,
      includeQueued: true,
    });

    const chartData = points.map((pt) => {
      const row: Record<string, unknown> = {
        dayLabel: `${language === 'ur' ? 'دن' : 'Day'} ${pt.day}`,
      };
      for (const f of targetFlocks) {
        if (pt.flocks[f.id]) {
          row[f.id] = pt.flocks[f.id][compareMetric];
        }
      }
      return row;
    });

    const metrics: Array<{ id: CompareMetricKey; label: string }> = [
      { id: 'feedPerBirdKg', label: t('metricFeedPerBird') },
      { id: 'cumMortalityPct', label: t('metricCumMortPct') },
      { id: 'dailyFeedBags', label: t('metricDailyFeed') },
      { id: 'cumFeedBags', label: t('metricCumFeed') },
    ];

    return (
      <div style={{ maxWidth: 1000, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {metrics.map((m) => {
            const active = compareMetric === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setCompareMetric(m.id)}
                style={{
                  padding: '8px 15px',
                  borderRadius: 9999,
                  border: active ? '1px solid #0A4D3C' : '1px solid #E2E5DF',
                  backgroundColor: active ? '#0A4D3C' : '#FFFFFF',
                  color: active ? '#FFFFFF' : '#374151',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: 24, border: '1px solid #E6E8E2', padding: '22px 24px' }}>
          {chartData.length === 0 ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#6B7280' }}>{t('noLogsYet')}</div>
          ) : (
            <div style={{ height: 390, direction: 'ltr' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 16, bottom: 8, left: 4 }}>
                  <CartesianGrid stroke="#EEF0EB" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="dayLabel" tick={{ fill: '#4B5563', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#4B5563', fontSize: 12, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Legend />
                  {targetFlocks.map((f, idx) => (
                    <Line
                      key={f.id}
                      type="monotone"
                      dataKey={f.id}
                      name={`${f.flockNumber} (${f.shedName})`}
                      stroke={COMPARE_COLORS[idx % COMPARE_COLORS.length]}
                      strokeWidth={3}
                      dot={{ r: 4 }}
                      connectNulls
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderDayView = () => {
    const targetDate = openReference.date;
    if (!targetDate) return renderDeletedState();
    const matching = flocks
      .map((f) => {
        const computed = getComputedLogs(f.id);
        const found = computed.find((l) => l.date === targetDate);
        return found ? { flock: f, log: found } : null;
      })
      .filter((x): x is { flock: (typeof flocks)[number]; log: ReturnType<typeof getComputedLogs>[number] } => x !== null);

    return (
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <h3 style={{ margin: 0, ...monoStyle, fontSize: 20, fontWeight: 700, color: '#181D1A' }}>
            {targetDate}
          </h3>
          {flocks[0] && (
            <button
              type="button"
              onClick={() => openInDailyLog(openReference.flockId ?? flocks[0].id, targetDate)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0 16px',
                height: 36,
                borderRadius: 9999,
                border: 'none',
                backgroundColor: '#0A4D3C',
                color: '#FFFFFF',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>{language === 'ur' ? 'اس تاریخ کا اندراج کھولیں' : 'Open in Daily Log'}</span>
              <ArrowUpRight size={14} />
            </button>
          )}
        </div>

        {matching.length === 0 ? (
          <div style={{ backgroundColor: '#FFFFFF', borderRadius: 20, border: '1px solid #E6E8E2', padding: 28, textAlign: 'center', color: '#4B5563' }}>
            {t('noLogsYet')}
          </div>
        ) : (
          matching.map(({ flock, log }) => (
            <div
              key={log.id}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 20,
                border: '1px solid #E6E8E2',
                padding: '18px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ ...monoStyle, fontSize: 15 }}>{flock.flockNumber}</strong>
                  <span style={{ fontSize: 12.5, color: '#6B7280' }}>
                    {flock.shedName} · {t('dayLabel')} {log.flockAgeDay}
                  </span>
                </div>
                <span style={{ ...monoStyle, fontSize: 12.5, color: '#0A4D3C', fontWeight: 700 }}>
                  {log.dailyFeedBags} {t('bagsShort')} ({log.dailyFeedKg} {t('kgShort')}) ·{' '}
                  <span style={{ color: '#DC2626' }}>{log.dailyMortality24h} {t('birdsShort')}</span>
                </span>
              </div>
              {log.remarks && (
                <div dir="auto" style={{ fontSize: 13.5, color: '#181D1A', backgroundColor: '#F4F5F0', padding: '10px 14px', borderRadius: 12 }}>
                  {log.remarks}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    );
  };

  const renderRegisterView = () => {
    const flock = flocks.find((f) => f.id === openReference.flockId);
    if (!flock) return renderDeletedState();
    const computed = getComputedLogs(flock.id);
    const ml = settings.mortalityLabels;

    return (
      <div style={{ maxWidth: 1060, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 style={{ margin: 0, ...monoStyle, fontSize: 18, fontWeight: 700, color: '#181D1A' }}>
              {flock.flockNumber} — {flock.shedName}
            </h3>
            <div style={{ fontSize: 12.5, color: '#6B7280', marginTop: 2 }}>
              {flock.breed} · {t('placementDate')}: {flock.placementDate} · {flock.initialBirdCount.toLocaleString()} {t('birdsShort')}
            </div>
          </div>
          <ExportBar mode="register" flockId={flock.id} />
        </div>

        <div style={{ backgroundColor: '#FFFFFF', borderRadius: 20, border: '1px solid #E6E8E2', overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, minWidth: 740 }}>
              <thead>
                <tr style={{ backgroundColor: '#F4F5F0', borderBottom: '1px solid #E6E8E2' }}>
                  <th style={thStyle}>{t('colDate')}</th>
                  <th style={thStyle}>{t('colDay')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('col24hFeed')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colCumFeed')}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{language === 'ur' ? ml.col3Ur : ml.col3En}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{language === 'ur' ? ml.col4Ur : ml.col4En}</th>
                  <th style={{ ...thStyle, textAlign: 'end' }}>{t('colRemaining')}</th>
                  <th style={thStyle}>{t('colRemarks')}</th>
                </tr>
              </thead>
              <tbody>
                {computed.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ padding: 24, textAlign: 'center', color: '#6B7280' }}>
                      {t('noLogsYet')}
                    </td>
                  </tr>
                ) : (
                  computed.map((row) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid #F0F2ED' }}>
                      <td style={{ ...tdStyle, ...monoStyle, fontWeight: 600 }}>{row.date}</td>
                      <td style={{ ...tdStyle, ...monoStyle }}>{row.flockAgeDay}</td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end' }}>
                        {row.dailyFeedBags} ({row.dailyFeedKg} {t('kgShort')})
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#0A4D3C', fontWeight: 700 }}>
                        {row.cumulativeFeedBags} ({row.cumulativeFeedKg.toLocaleString()} {t('kgShort')})
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#DC2626' }}>
                        {row.dailyMortality24h}
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', color: '#B91C1C', fontWeight: 700 }}>
                        {row.cumulativeMortality} ({row.cumulativeMortalityPct}%)
                      </td>
                      <td style={{ ...tdStyle, ...monoStyle, textAlign: 'end', fontWeight: 600 }}>
                        {row.remainingBirds.toLocaleString()}
                      </td>
                      <td dir="auto" style={{ ...tdStyle, maxWidth: 260 }}>
                        {row.remarks || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      className="tpf-ref-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={openReference.label}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        zIndex: 9800,
        backgroundColor: '#F4F5F0',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <style>{VIEWER_STYLES}</style>
      <div
        className="tpf-ref-shell"
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        {/* Fullscreen Header */}
        <header
          style={{
            backgroundColor: '#0A4D3C',
            color: '#FFFFFF',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flexWrap: 'wrap' }}>
            {typeMeta && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 11px',
                  borderRadius: 9999,
                  backgroundColor: '#A7F3D0',
                  color: '#063B2D',
                  fontSize: 11.5,
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {typeMeta.icon}
                <span>{typeMeta.label}</span>
              </span>
            )}
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontFamily: FONT_DISPLAY,
                  fontSize: 15.5,
                  fontWeight: 700,
                  color: '#FFFFFF',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {openReference.label}
              </div>
              {openReferenceMeta?.linkedByName && (
                <div style={{ fontSize: 11.5, color: '#D1FAE5' }}>
                  {t('chatReferringTo')} · {openReferenceMeta.linkedByName}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={close}
            aria-label="Close fullscreen viewer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 38,
              height: 38,
              borderRadius: 9999,
              border: '1px solid rgba(255,255,255,0.28)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#FFFFFF',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={18} strokeWidth={2.4} />
          </button>
        </header>

        {/* Scrollable Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 18px 40px' }}>
          {openReference.type === 'log' && renderLogView()}
          {openReference.type === 'flock' && renderFlockView()}
          {openReference.type === 'chart' && renderChartView()}
          {openReference.type === 'comparison' && renderComparisonView()}
          {openReference.type === 'day' && renderDayView()}
          {openReference.type === 'register' && renderRegisterView()}
        </div>
      </div>
    </div>,
    document.body
  );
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
  padding: '10px 12px',
  verticalAlign: 'middle',
};

export default ReferenceViewer;
