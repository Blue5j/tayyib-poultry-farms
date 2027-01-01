import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  MessageSquare,
  Printer,
  Table,
  X,
} from 'lucide-react';
import { buildAgeComparisonDataset } from '../lib/calculations';
import {
  buildComparisonExportData,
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
  mode: 'register' | 'dashboard' | 'comparison' | 'single-log';
  selectedFlockIds?: string[];
  compact?: boolean;
}

const FONT_MONO = "'Roboto Mono', monospace";
const SPRING_SPATIAL = 'var(--md-spring-spatial-fast, 260ms cubic-bezier(0.34, 1.45, 0.64, 1))';
const SPRING_EFFECTS = 'var(--md-spring-effects-fast, 150ms cubic-bezier(0.2, 0, 0, 1))';

const pillButtonBase: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 7,
  padding: '0 14px',
  height: 38,
  backgroundColor: 'var(--md-sys-color-surface-container-high, #E2EAE4)',
  color: 'var(--md-sys-color-on-surface, #181D1A)',
  border: 'none',
  borderRadius: 9999,
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  lineHeight: 1,
  transition: `background-color ${SPRING_EFFECTS}, border-radius ${SPRING_SPATIAL}, transform ${SPRING_SPATIAL}`,
};

export const ExportBar: React.FC<ExportBarProps> = ({
  flockId,
  logId,
  mode,
  selectedFlockIds,
  compact = false,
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
    const menuWidth = 228;
    const estimatedHeight = 250;
    const spaceBelow = window.innerHeight - rect.bottom;
    const flipUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const top = flipUp
      ? Math.max(12, rect.top - estimatedHeight - 6)
      : Math.min(rect.bottom + 6, window.innerHeight - estimatedHeight - 12);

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

  // Resolve target flock & optional single log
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

    if (!targetFlock) return null;
    const computed = getComputedLogs(targetFlock.id);
    return {
      payload: buildRegisterExportData(targetFlock, computed, settings, language),
      filenameBase: `tayyib-${targetFlock.flockNumber.toLowerCase()}-${mode}`,
    };
  };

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
    exportToExcel(built.filenameBase, [
      {
        name: built.payload.sheetName || 'Ledger',
        headers: built.payload.headers,
        rows: built.payload.rows,
      },
    ]);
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

  const isDisabled =
    mode === 'comparison'
      ? getComparisonSummaries().length === 0
      : mode === 'single-log'
      ? !targetFlock || !targetLog
      : !targetFlock;

  const getPillStyle = (id: string, primary = false): React.CSSProperties => {
    const hovered = hoveredBtn === id && !isDisabled;
    if (primary) {
      return {
        ...pillButtonBase,
        backgroundColor: sheetsLoading
          ? 'var(--md-sys-color-surface-container-highest, #DAE4DD)'
          : hovered
          ? 'var(--md-sys-color-secondary-container, #CBE9DA)'
          : 'var(--md-sys-color-primary-container, #A7F3D0)',
        color: 'var(--md-sys-color-on-primary-container, #002116)',
        fontWeight: 600,
        borderRadius: hovered ? 14 : 9999,
        opacity: isDisabled ? 0.45 : 1,
      };
    }
    return {
      ...pillButtonBase,
      backgroundColor: hovered
        ? 'var(--md-sys-color-surface-container-highest, #DAE4DD)'
        : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
      borderRadius: hovered ? 14 : 9999,
      opacity: isDisabled ? 0.45 : 1,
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
            padding: '10px 14px',
            backgroundColor: 'var(--md-sys-color-primary-container, #A7F3D0)',
            borderRadius: 16,
            color: 'var(--md-sys-color-on-primary-container, #002116)',
            fontSize: 13,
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
                color: 'var(--md-sys-color-primary, #0D6E52)',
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
            <X size={15} />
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
            padding: '10px 14px',
            backgroundColor: 'var(--md-sys-color-secondary-container, #CBE9DA)',
            borderRadius: 16,
            color: 'var(--md-sys-color-on-secondary-container, #052017)',
            fontSize: 13,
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
            <X size={15} />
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
            padding: '10px 14px',
            backgroundColor: 'var(--md-sys-color-error-container, #FFDAD6)',
            borderRadius: 16,
            color: 'var(--md-sys-color-on-error-container, #410002)',
            fontSize: 13,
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
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );

  // Compact inline popover mode for per-log export in Register / Recent Entries / Manage Logs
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
      color: 'var(--md-sys-color-on-surface, #181D1A)',
      fontSize: 13,
      fontWeight: 500,
      cursor: 'pointer',
      textAlign: 'start',
      whiteSpace: 'nowrap',
      transition: `background-color ${SPRING_EFFECTS}`,
    };

    return (
      <div
        ref={menuContainerRef}
        className="no-print"
        style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}
      >
        <button
          ref={triggerBtnRef}
          type="button"
          disabled={isDisabled}
          onClick={(e) => {
            e.stopPropagation();
            if (!menuOpen) computePopoverCoords();
            setMenuOpen((prev) => !prev);
          }}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          title={t('exportThisLog')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            padding: '0 12px',
            height: 32,
            border: 'none',
            borderRadius: menuOpen ? 10 : 9999,
            backgroundColor: menuOpen
              ? 'var(--md-sys-color-primary-container, #A7F3D0)'
              : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
            color: menuOpen
              ? 'var(--md-sys-color-on-primary-container, #002116)'
              : 'var(--md-sys-color-on-surface, #181D1A)',
            fontSize: 12,
            fontWeight: menuOpen ? 700 : 500,
            cursor: isDisabled ? 'not-allowed' : 'pointer',
            opacity: isDisabled ? 0.45 : 1,
            whiteSpace: 'nowrap',
            transition: `background-color ${SPRING_EFFECTS}, border-radius ${SPRING_SPATIAL}`,
          }}
        >
          <Download size={13} strokeWidth={2} />
          <span>{t('exportLogMenu')}</span>
          <ChevronDown size={13} strokeWidth={2} />
        </button>

        {menuOpen &&
          popoverCoords &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={popoverRef}
              role="menu"
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'fixed',
                top: popoverCoords.top,
                left: popoverCoords.left,
                zIndex: 9999,
                width: 228,
                padding: 8,
                backgroundColor: 'var(--md-sys-color-surface-container-lowest, #FFFFFF)',
                borderRadius: 20,
                boxShadow: '0 8px 28px rgba(13, 40, 30, 0.18)',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              {targetLog && (
                <div
                  style={{
                    padding: '4px 10px 6px',
                    fontSize: 11,
                    fontWeight: 600,
                    color: 'var(--md-sys-color-on-surface-variant, #414944)',
                    fontFamily: FONT_MONO,
                  }}
                >
                  {targetLog.date} · {t('dayLabel')} {targetLog.flockAgeDay}
                </div>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={handleGoogleSheets}
                disabled={sheetsLoading}
                onMouseEnter={() => setHoveredBtn('c-sheets')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor:
                    hoveredBtn === 'c-sheets'
                      ? 'var(--md-sys-color-primary-container, #A7F3D0)'
                      : 'var(--md-sys-color-surface-container-low, #F0F5F1)',
                  color: 'var(--md-sys-color-on-primary-container, #002116)',
                  fontWeight: 600,
                }}
              >
                <FileSpreadsheet size={15} strokeWidth={2} />
                <span>{sheetsLoading ? t('exporting') : t('exportGoogleSheets')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleWhatsApp}
                onMouseEnter={() => setHoveredBtn('c-wa')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor:
                    hoveredBtn === 'c-wa'
                      ? 'var(--md-sys-color-surface-container-high, #E2EAE4)'
                      : 'transparent',
                }}
              >
                <MessageSquare size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-primary, #0D6E52)' }} />
                <span>{t('exportWhatsApp')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleExcel}
                onMouseEnter={() => setHoveredBtn('c-xlsx')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor:
                    hoveredBtn === 'c-xlsx'
                      ? 'var(--md-sys-color-surface-container-high, #E2EAE4)'
                      : 'transparent',
                }}
              >
                <Table size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-secondary, #486358)' }} />
                <span>{t('exportExcel')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handleCsv}
                onMouseEnter={() => setHoveredBtn('c-csv')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor:
                    hoveredBtn === 'c-csv'
                      ? 'var(--md-sys-color-surface-container-high, #E2EAE4)'
                      : 'transparent',
                }}
              >
                <FileDown size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-secondary, #486358)' }} />
                <span>{t('exportCsv')}</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={handlePrint}
                onMouseEnter={() => setHoveredBtn('c-print')}
                onMouseLeave={() => setHoveredBtn(null)}
                style={{
                  ...menuItemStyle,
                  backgroundColor:
                    hoveredBtn === 'c-print'
                      ? 'var(--md-sys-color-surface-container-high, #E2EAE4)'
                      : 'transparent',
                }}
              >
                <Printer size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-secondary, #486358)' }} />
                <span>{t('exportPrint')}</span>
              </button>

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
      <div
        role="toolbar"
        aria-label="Export actions"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <button
          type="button"
          onClick={handleGoogleSheets}
          disabled={isDisabled || sheetsLoading}
          onMouseEnter={() => setHoveredBtn('sheets')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('sheets', true)}
        >
          <FileSpreadsheet size={15} strokeWidth={2} />
          <span>{sheetsLoading ? t('exporting') : t('exportGoogleSheets')}</span>
        </button>

        <button
          type="button"
          onClick={handleWhatsApp}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('wa')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('wa')}
        >
          <MessageSquare size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-primary, #0D6E52)' }} />
          <span>{t('exportWhatsApp')}</span>
        </button>

        <button
          type="button"
          onClick={handleExcel}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('xlsx')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('xlsx')}
        >
          <Table size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-secondary, #486358)' }} />
          <span>{t('exportExcel')}</span>
        </button>

        <button
          type="button"
          onClick={handleCsv}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('csv')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getPillStyle('csv')}
        >
          <FileDown size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-secondary, #486358)' }} />
          <span>{t('exportCsv')}</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          onMouseEnter={() => setHoveredBtn('print')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={{
            ...pillButtonBase,
            backgroundColor:
              hoveredBtn === 'print'
                ? 'var(--md-sys-color-surface-container-highest, #DAE4DD)'
                : 'var(--md-sys-color-surface-container-high, #E2EAE4)',
            borderRadius: hoveredBtn === 'print' ? 14 : 9999,
          }}
        >
          <Printer size={15} strokeWidth={2} style={{ color: 'var(--md-sys-color-secondary, #486358)' }} />
          <span>{t('exportPrint')}</span>
        </button>
      </div>

      {noticesBlock}
    </div>
  );
};

export default ExportBar;
