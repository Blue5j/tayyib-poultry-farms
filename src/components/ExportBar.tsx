import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ChevronDown,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  MessageCircle,
  MessageSquare,
  Printer,
  Table,
  X,
} from 'lucide-react';
import { buildAgeComparisonDataset } from '../lib/calculations';
import {
  buildComparisonExportData,
  buildFullFlockReportExportData,
  buildRegisterExportData,
  buildSingleLogExportData,
  buildWhatsAppComparisonText,
  buildWhatsAppDailyText,
  buildWhatsAppFlockText,
  exportToCsv,
  exportToExcel,
  exportToGoogleSheets,
  shareToWhatsApp,
  type SheetExportPayload,
} from '../lib/exports';
import { useFarmStore } from '../lib/store';
import type { ComputedDailyLog, Flock, FlockSummary } from '../types';

export interface ExportBarProps {
  flockId?: string;
  logId?: string;
  mode: 'register' | 'dashboard' | 'comparison' | 'single-log' | 'chart' | 'full-report';
  selectedFlockIds?: string[];
  chartExportData?: SheetExportPayload | null;
  compact?: boolean;
  onDark?: boolean;
  label?: string;
}

const FONT_MONO = "'Roboto Mono', monospace";
const SPRING_SPATIAL = '260ms cubic-bezier(0.34, 1.45, 0.64, 1)';
const SPRING_EFFECTS = '150ms cubic-bezier(0.2, 0, 0, 1)';

const EXPORT_KEYFRAMES = `
@keyframes tpfMenuPop {
  from {
    opacity: 0;
    transform: translateY(-6px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.tpf-export-btn {
  transition: transform ${SPRING_SPATIAL}, background-color ${SPRING_EFFECTS}, box-shadow ${SPRING_EFFECTS};
  -webkit-tap-highlight-color: transparent;
}
.tpf-export-btn:hover:not(:disabled) {
  transform: translateY(-1px);
}
.tpf-export-btn:active:not(:disabled) {
  transform: scale(0.95);
}
.tpf-export-btn:focus {
  outline: none;
}
.tpf-export-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px rgba(13, 110, 82, 0.35);
}
@media (prefers-reduced-motion: reduce) {
  .tpf-export-btn, .tpf-export-popover {
    animation: none !important;
    transition: none !important;
    transform: none !important;
  }
}
`;

const pillButtonBase: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '0 13px',
  height: 36,
  backgroundColor: '#FFFFFF',
  color: '#181D1A',
  border: '1px solid #E2E5DF',
  borderRadius: 9999,
  fontSize: 12.5,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  lineHeight: 1,
};

export const ExportBar: React.FC<ExportBarProps> = ({
  flockId,
  logId,
  mode,
  selectedFlockIds,
  chartExportData,
  compact = false,
  onDark = false,
  label,
}) => {
  const {
    flocks,
    logs,
    settings,
    language,
    t,
    selectedFlockId,
    googleAccessToken,
    setGoogleAccessToken,
    getComputedLogs,
    getFlockSummary,
    discussInChat,
  } = useFarmStore();

  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetUrl, setSheetUrl] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [popoverCoords, setPopoverCoords] = useState<{
    top: number;
    left: number;
  } | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const computePopoverCoords = useCallback(() => {
    if (!triggerBtnRef.current || typeof window === 'undefined') return;
    const rect = triggerBtnRef.current.getBoundingClientRect();
    const menuWidth = 264;
    const estimatedHeight = 290;
    const spaceBelow = window.innerHeight - rect.bottom;
    const flipUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const top = flipUp
      ? Math.max(12, rect.top - estimatedHeight - 8)
      : Math.min(rect.bottom + 8, window.innerHeight - estimatedHeight - 12);

    const isRtl = document.documentElement.dir === 'rtl';
    const rawLeft = isRtl ? rect.left : rect.right - menuWidth;
    const left = Math.max(12, Math.min(rawLeft, window.innerWidth - menuWidth - 12));

    setPopoverCoords({ top, left });
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    computePopoverCoords();
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuContainerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      setMenuOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const handleReposition = () => computePopoverCoords();
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [menuOpen, computePopoverCoords]);

  const resolveSingleLogTarget = (): {
    flock: Flock | undefined;
    computedLog: ComputedDailyLog | undefined;
  } => {
    let resolvedFlockId = flockId;
    if (!resolvedFlockId && logId) {
      const foundRaw = logs.find((l) => l.id === logId);
      resolvedFlockId = foundRaw?.flockId;
    }
    const flock =
      flocks.find((f) => f.id === (resolvedFlockId ?? selectedFlockId)) ?? flocks[0];
    if (!flock) return { flock: undefined, computedLog: undefined };
    const computed = getComputedLogs(flock.id);
    const computedLog = logId
      ? computed.find((l) => l.id === logId)
      : computed[computed.length - 1];
    return { flock, computedLog };
  };

  const singleTarget = mode === 'single-log' ? resolveSingleLogTarget() : null;
  const targetFlockId = flockId ?? selectedFlockId;
  const targetFlock =
    mode === 'single-log'
      ? singleTarget?.flock
      : flocks.find((f) => f.id === targetFlockId) ?? flocks[0];
  const targetLog = singleTarget?.computedLog;

  const getComparisonSummaries = (): FlockSummary[] => {
    const ids =
      selectedFlockIds && selectedFlockIds.length > 0
        ? selectedFlockIds
        : flocks.map((f) => f.id);
    return ids
      .map((id) => getFlockSummary(id))
      .filter((s): s is FlockSummary => s !== null);
  };

  const buildPayload = (): { payload: SheetExportPayload; filenameBase: string } | null => {
    if (mode === 'chart') {
      if (!chartExportData) return null;
      return {
        payload: chartExportData,
        filenameBase: `tayyib-chart-${new Date().toISOString().slice(0, 10)}`,
      };
    }

    if (mode === 'comparison') {
      const summaries = getComparisonSummaries();
      if (summaries.length === 0) return null;
      const selectedFlocks = summaries.map((s) => s.flock);
      const points = buildAgeComparisonDataset(selectedFlocks, logs, {
        bagWeightKg: settings.feedBagWeightKg,
        placementIsDayOne: settings.placementIsDayOne,
        includeQueued: true,
      });
      return {
        payload: buildComparisonExportData(summaries, points, language),
        filenameBase: `tayyib-flock-comparison-${new Date().toISOString().slice(0, 10)}`,
      };
    }

    if (mode === 'single-log') {
      if (!targetFlock || !targetLog) return null;
      return {
        payload: buildSingleLogExportData(targetFlock, targetLog, settings, language),
        filenameBase: `tayyib-${targetFlock.flockNumber.toLowerCase()}-${targetLog.date}`,
      };
    }

    if (mode === 'full-report') {
      if (!targetFlock) return null;
      const computed = getComputedLogs(targetFlock.id);
      const summary = getFlockSummary(targetFlock.id);
      if (!summary) return null;
      return {
        payload: buildFullFlockReportExportData(targetFlock, computed, summary, settings, language),
        filenameBase: `tayyib-${targetFlock.flockNumber.toLowerCase()}-full-report`,
      };
    }

    if (!targetFlock) return null;
    const computed = getComputedLogs(targetFlock.id);
    return {
      payload: buildRegisterExportData(targetFlock, computed, settings, language),
      filenameBase: `tayyib-${targetFlock.flockNumber.toLowerCase()}-${mode}`,
    };
  };

  const builtPreview = buildPayload();
  const hasDataRows = (() => {
    if (!builtPreview) return false;
    const p = builtPreview.payload;
    if (p.sheets && p.sheets.length > 0) {
      return p.sheets.some((s) => s.rows.length > 0);
    }
    return p.rows.length > 0;
  })();

  const clearNotices = () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setSheetUrl(null);
  };

  const handleGoogleSheets = async () => {
    clearNotices();
    const built = buildPayload();
    if (!built) return;
    setSheetsLoading(true);
    try {
      const res = await exportToGoogleSheets({
        payload: built.payload,
        accessToken: googleAccessToken,
        onTokenRefreshed: (tok) => setGoogleAccessToken(tok),
      });
      setSheetUrl(res.spreadsheetUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSheetsLoading(false);
    }
  };

  const handleWhatsApp = async () => {
    clearNotices();
    let text = '';
    if (mode === 'comparison') {
      const summaries = getComparisonSummaries();
      if (summaries.length === 0) return;
      text = buildWhatsAppComparisonText(summaries, settings, language);
    } else if (mode === 'single-log') {
      if (!targetFlock || !targetLog) return;
      text = buildWhatsAppDailyText(targetFlock, targetLog, settings, language);
    } else if (mode === 'chart' && chartExportData) {
      const previewLines = chartExportData.rows
        .slice(-7)
        .map((r) => `${r[0]}: ${r.slice(1).join(' | ')}`);
      text = [`*${chartExportData.title}*`, ...previewLines].join('\n');
    } else {
      if (!targetFlock) return;
      const summary = getFlockSummary(targetFlock.id);
      if (!summary) return;
      text = buildWhatsAppFlockText(summary, settings, language);
    }
    await shareToWhatsApp(text);
    setFeedbackMsg(t('copiedWhatsApp'));
  };

  const handleExcel = () => {
    clearNotices();
    const built = buildPayload();
    if (!built) return;
    const sheetsToWrite =
      built.payload.sheets && built.payload.sheets.length > 0
        ? built.payload.sheets
        : [
            {
              name: built.payload.sheetName || 'Ledger',
              headers: built.payload.headers,
              rows: built.payload.rows,
            },
          ];
    exportToExcel(built.filenameBase, sheetsToWrite);
    if (compact) setMenuOpen(false);
  };

  const handleCsv = () => {
    clearNotices();
    const built = buildPayload();
    if (!built) return;
    exportToCsv(built.filenameBase, built.payload.headers, built.payload.rows);
    if (compact) setMenuOpen(false);
  };

  const handlePrint = () => {
    if (compact) setMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const sheetsButtonLabel = (() => {
    if (sheetsLoading) return t('exporting');
    if (mode === 'chart' || mode === 'comparison') return t('sheetsDataAndChart');
    if (mode === 'full-report') return t('sheetsFullReport');
    if (mode === 'single-log') return t('sheetsThisLog');
    return t('sheetsFullRegister');
  })();

  const compactTriggerLabel = (() => {
    if (label) return label;
    if (mode === 'chart') return t('exportThisChart');
    if (mode === 'full-report') return t('exportFullReport');
    if (mode === 'single-log') return t('exportLogMenu');
    if (mode === 'register') return t('exportFullRegister');
    return t('exportLogMenu');
  })();

  const isDisabled = !builtPreview || !hasDataRows;

  const getPillStyle = (id: string, primary = false): React.CSSProperties => {
    const hovered = hoveredBtn === id && !isDisabled;
    if (primary) {
      return {
        ...pillButtonBase,
        backgroundColor: sheetsLoading ? '#E5EBE7' : hovered ? '#D1FAE5' : '#ECFDF5',
        border: '1px solid #A7F3D0',
        color: '#065F46',
        opacity: isDisabled ? 0.5 : 1,
      };
    }
    return {
      ...pillButtonBase,
      backgroundColor: hovered ? '#F4F5F0' : '#FFFFFF',
      borderColor: hovered ? '#CBD2C9' : '#E2E5DF',
      opacity: isDisabled ? 0.5 : 1,
    };
  };

  const noticesBlock = (
    <>
      {sheetUrl && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 12px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #A7F3D0',
            borderRadius: 12,
            color: '#065F46',
            fontSize: 12.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong style={{ fontWeight: 600 }}>{t('sheetCreated')}:</strong>
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: '#0A4D3C',
                fontWeight: 700,
                textDecoration: 'underline',
                fontFamily: FONT_MONO,
              }}
            >
              <span>{t('openSheet')}</span>
              <ExternalLink size={13} strokeWidth={2} />
            </a>
          </div>
          <button
            type="button"
            onClick={() => setSheetUrl(null)}
            aria-label="Dismiss"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              padding: 4,
              borderRadius: 9999,
              display: 'inline-flex',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {feedbackMsg && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 12px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #A7F3D0',
            borderRadius: 12,
            color: '#065F46',
            fontSize: 12.5,
          }}
        >
          <span>{feedbackMsg}</span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            aria-label="Dismiss"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              padding: 4,
              borderRadius: 9999,
              display: 'inline-flex',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 12px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            borderRadius: 12,
            color: '#B91C1C',
            fontSize: 12.5,
          }}
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Dismiss"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              padding: 4,
              borderRadius: 9999,
              display: 'inline-flex',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );

  if (compact) {
    const menuItemStyle: React.CSSProperties = {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      width: '100%',
      padding: '9px 12px',
      border: 'none',
      borderRadius: 12,
      backgroundColor: 'transparent',
      color: '#181D1A',
      fontSize: 12.5,
      fontWeight: 500,
      cursor: 'pointer',
      textAlign: 'start',
      whiteSpace: 'nowrap',
      transition: `background-color ${SPRING_EFFECTS}, transform ${SPRING_SPATIAL}`,
    };

    const triggerBg = onDark
      ? menuOpen
        ? '#A7F3D0'
        : 'rgba(255, 255, 255, 0.14)'
      : menuOpen
      ? '#0A4D3C'
      : '#F4F5F0';

    const triggerColor = onDark
      ? menuOpen
        ? '#063B2D'
        : '#FFFFFF'
      : menuOpen
      ? '#FFFFFF'
      : '#181D1A';

    return (
      <div
        ref={menuContainerRef}
        className="no-print"
        style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      >
        <style>{EXPORT_KEYFRAMES}</style>
        <button
          ref={triggerBtnRef}
          type="button"
          className="tpf-export-btn"
          onClick={(e) => {
            e.stopPropagation();
            if (!menuOpen) computePopoverCoords();
            setMenuOpen((prev) => !prev);
          }}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          title={compactTriggerLabel}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '0 13px',
            height: 34,
            border: onDark ? '1px solid rgba(255,255,255,0.22)' : '1px solid #E2E5DF',
            borderRadius: 9999,
            backgroundColor: triggerBg,
            color: triggerColor,
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Download size={13} strokeWidth={2.2} />
          <span>{compactTriggerLabel}</span>
          <ChevronDown
            size={13}
            strokeWidth={2.2}
            style={{
              transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
              transition: `transform ${SPRING_SPATIAL}`,
            }}
          />
        </button>

        {menuOpen &&
          popoverCoords &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={popoverRef}
              role="menu"
              className="tpf-export-popover"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                top: popoverCoords.top,
                left: popoverCoords.left,
                zIndex: 9999,
                width: 264,
                padding: 8,
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2E5DF',
                borderRadius: 18,
                boxShadow: '0 12px 32px rgba(10, 77, 60, 0.18)',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
                animation: 'tpfMenuPop 200ms cubic-bezier(0.34, 1.45, 0.64, 1)',
              }}
            >
              {targetLog && mode === 'single-log' && (
                <div
                  style={{
                    padding: '4px 10px 6px',
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#5F6368',
                    fontFamily: FONT_MONO,
                    borderBottom: '1px solid #F0F2ED',
                    marginBottom: 2,
                  }}
                >
                  {targetLog.date} · {t('dayLabel')} {targetLog.flockAgeDay}
                </div>
              )}

              {!hasDataRows && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 6,
                    padding: '8px 10px',
                    borderRadius: 10,
                    backgroundColor: '#FFFBEB',
                    color: '#92400E',
                    fontSize: 11.5,
                    lineHeight: 1.4,
                    marginBottom: 4,
                  }}
                >
                  <AlertCircle size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{t('exportMinLogsHint')}</span>
                </div>
              )}

              <button
                type="button"
                role="menuitem"
                className="tpf-export-btn"
                onClick={handleGoogleSheets}
                disabled={isDisabled || sheetsLoading}
                onMouseEnter={() => setHoveredBtn('c-sheets')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor: hoveredBtn === 'c-sheets' ? '#D1FAE5' : '#ECFDF5',
                  color: '#065F46',
                  fontWeight: 600,
                  opacity: isDisabled ? 0.45 : 1,
                  cursor: isDisabled ? 'not-allowed' : 'pointer',
                }}
              >
                <FileSpreadsheet size={15} strokeWidth={2} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {sheetsButtonLabel}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="tpf-export-btn"
                onClick={handleWhatsApp}
                disabled={isDisabled}
                onMouseEnter={() => setHoveredBtn('c-wa')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor: hoveredBtn === 'c-wa' ? '#F4F5F0' : 'transparent',
                  opacity: isDisabled ? 0.45 : 1,
                }}
              >
                <MessageSquare size={15} strokeWidth={2} style={{ color: '#059669' }} />
                <span>{t('exportWhatsApp')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="tpf-export-btn"
                onClick={handleExcel}
                disabled={isDisabled}
                onMouseEnter={() => setHoveredBtn('c-xlsx')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor: hoveredBtn === 'c-xlsx' ? '#F4F5F0' : 'transparent',
                  opacity: isDisabled ? 0.45 : 1,
                }}
              >
                <Table size={15} strokeWidth={2} style={{ color: '#D97706' }} />
                <span>{t('exportExcel')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="tpf-export-btn"
                onClick={handleCsv}
                disabled={isDisabled}
                onMouseEnter={() => setHoveredBtn('c-csv')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor: hoveredBtn === 'c-csv' ? '#F4F5F0' : 'transparent',
                  opacity: isDisabled ? 0.45 : 1,
                }}
              >
                <FileDown size={15} strokeWidth={2} style={{ color: '#4B5563' }} />
                <span>{t('exportCsv')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="tpf-export-btn"
                onClick={handlePrint}
                onMouseEnter={() => setHoveredBtn('c-print')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor: hoveredBtn === 'c-print' ? '#F4F5F0' : 'transparent',
                }}
              >
                <Printer size={15} strokeWidth={2} style={{ color: '#4B5563' }} />
                <span>{t('exportPrint')}</span>
              </button>

              {mode === 'single-log' && targetFlock && targetLog && (
                <button
                  type="button"
                  role="menuitem"
                  className="tpf-export-btn"
                  onClick={() => {
                    setMenuOpen(false);
                    discussInChat({
                      type: 'log',
                      flockId: targetFlock.id,
                      logId: targetLog.id,
                      date: targetLog.date,
                      label: `${targetFlock.flockNumber} · ${t('dayLabel')} ${targetLog.flockAgeDay} (${targetLog.date})`,
                    });
                  }}
                  onMouseEnter={() => setHoveredBtn('c-chat')}
                  onMouseLeave={() => setHoveredBtn(null)}
                  style={{
                    ...menuItemStyle,
                    borderTop: '1px solid #F0F2ED',
                    marginTop: 2,
                    paddingTop: 10,
                    backgroundColor: hoveredBtn === 'c-chat' ? '#ECFDF5' : 'transparent',
                    color: '#0A4D3C',
                    fontWeight: 600,
                  }}
                >
                  <MessageCircle size={15} strokeWidth={2} style={{ color: '#0A4D3C' }} />
                  <span>{t('chatDiscussInChat')}</span>
                </button>
              )}

              {(sheetUrl || feedbackMsg || errorMsg) && (
                <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {noticesBlock}
                </div>
              )}
            </div>,
            document.body
          )}
      </div>
    );
  }

  return (
    <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <style>{EXPORT_KEYFRAMES}</style>
      <div
        role="toolbar"
        aria-label="Export actions"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <button
          type="button"
          className="tpf-export-btn"
          onClick={handleGoogleSheets}
          disabled={isDisabled || sheetsLoading}
          onMouseEnter={() => setHoveredBtn('sheets')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('sheets', true)}
        >
          <FileSpreadsheet size={14} strokeWidth={2} />
          <span>{sheetsButtonLabel}</span>
        </button>

        <button
          type="button"
          className="tpf-export-btn"
          onClick={handleWhatsApp}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('wa')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('wa')}
        >
          <MessageSquare size={14} strokeWidth={2} style={{ color: '#059669' }} />
          <span>{t('exportWhatsApp')}</span>
        </button>

        <button
          type="button"
          className="tpf-export-btn"
          onClick={handleExcel}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('xlsx')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('xlsx')}
        >
          <Table size={14} strokeWidth={2} style={{ color: '#D97706' }} />
          <span>{t('exportExcel')}</span>
        </button>

        <button
          type="button"
          className="tpf-export-btn"
          onClick={handleCsv}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('csv')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('csv')}
        >
          <FileDown size={14} strokeWidth={2} style={{ color: '#4B5563' }} />
          <span>{t('exportCsv')}</span>
        </button>

        <button
          type="button"
          className="tpf-export-btn"
          onClick={handlePrint}
          onMouseEnter={() => setHoveredBtn('print')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={{
            ...pillButtonBase,
            backgroundColor: hoveredBtn === 'print' ? '#F4F5F0' : '#FFFFFF',
            borderColor: hoveredBtn === 'print' ? '#CBD2C9' : '#E2E5DF',
          }}
        >
          <Printer size={14} strokeWidth={2} style={{ color: '#4B5563' }} />
          <span>{t('exportPrint')}</span>
        </button>
      </div>

      {!hasDataRows && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 12,
            color: '#92400E',
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            borderRadius: 10,
            padding: '6px 10px',
            alignSelf: 'flex-start',
          }}
        >
          <AlertCircle size={13} />
          <span>{t('exportMinLogsHint')}</span>
        </div>
      )}

      {noticesBlock}
    </div>
  );
};

export default ExportBar;
