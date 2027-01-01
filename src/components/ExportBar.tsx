import React, { useState } from 'react';
import {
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
  buildWhatsAppComparisonText,
  buildWhatsAppFlockText,
  exportToCsv,
  exportToExcel,
  exportToGoogleSheets,
  shareToWhatsApp,
  type SheetExportPayload,
} from '../lib/exports';
import { useFarmStore } from '../lib/store';
import type { FlockSummary } from '../types';

export interface ExportBarProps {
  flockId?: string;
  mode: 'register' | 'dashboard' | 'comparison';
  selectedFlockIds?: string[];
}

const FONT_MONO = "'Roboto Mono', monospace";

const baseButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '0 12px',
  height: 36,
  backgroundColor: '#FFFFFF',
  color: '#202124',
  border: '1px solid #DADCE0',
  borderRadius: 8,
  fontSize: 13,
  fontWeight: 500,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  lineHeight: 1,
  transition: 'background-color 150ms ease, border-color 150ms ease',
};

export const ExportBar: React.FC<ExportBarProps> = ({
  flockId,
  mode,
  selectedFlockIds,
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

  const targetFlockId = flockId ?? selectedFlockId;
  const targetFlock = flocks.find((f) => f.id === targetFlockId) ?? flocks[0];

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
  };

  const handleCsv = () => {
    clearNotices();
    const built = buildPayload();
    if (!built) return;
    exportToCsv(built.filenameBase, built.payload.headers, built.payload.rows);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const isDisabled =
    mode === 'comparison'
      ? getComparisonSummaries().length === 0
      : !targetFlock;

  const getBtnStyle = (id: string, tonal = false): React.CSSProperties => {
    const hovered = hoveredBtn === id && !isDisabled;
    if (tonal) {
      return {
        ...baseButtonStyle,
        backgroundColor: sheetsLoading ? '#F1F3F4' : hovered ? '#D2EBE2' : '#E6F4EF',
        borderColor: hovered ? '#0D6E52' : '#B7DFD1',
        color: '#084C38',
        fontWeight: 600,
        opacity: isDisabled ? 0.5 : 1,
      };
    }
    return {
      ...baseButtonStyle,
      backgroundColor: hovered ? '#F8F9FA' : '#FFFFFF',
      borderColor: hovered ? '#BDC1C6' : '#DADCE0',
      opacity: isDisabled ? 0.5 : 1,
    };
  };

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
          style={getBtnStyle('sheets', true)}
        >
          <FileSpreadsheet size={15} strokeWidth={1.9} />
          <span>{sheetsLoading ? t('exporting') : t('exportGoogleSheets')}</span>
        </button>

        <button
          type="button"
          onClick={handleWhatsApp}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('wa')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getBtnStyle('wa')}
        >
          <MessageSquare size={15} strokeWidth={1.9} style={{ color: '#0D6E52' }} />
          <span>{t('exportWhatsApp')}</span>
        </button>

        <button
          type="button"
          onClick={handleExcel}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('xlsx')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getBtnStyle('xlsx')}
        >
          <Table size={15} strokeWidth={1.9} style={{ color: '#5F6368' }} />
          <span>{t('exportExcel')}</span>
        </button>

        <button
          type="button"
          onClick={handleCsv}
          disabled={isDisabled}
          onMouseEnter={() => setHoveredBtn('csv')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={getBtnStyle('csv')}
        >
          <FileDown size={15} strokeWidth={1.9} style={{ color: '#5F6368' }} />
          <span>{t('exportCsv')}</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          onMouseEnter={() => setHoveredBtn('print')}
          onMouseLeave={() => setHoveredBtn(null)}
          style={{
            ...baseButtonStyle,
            backgroundColor: hoveredBtn === 'print' ? '#F8F9FA' : '#FFFFFF',
            borderColor: hoveredBtn === 'print' ? '#BDC1C6' : '#DADCE0',
          }}
        >
          <Printer size={15} strokeWidth={1.9} style={{ color: '#5F6368' }} />
          <span>{t('exportPrint')}</span>
        </button>
      </div>

      {sheetUrl && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '8px 12px',
            backgroundColor: '#E6F4EA',
            border: '1px solid #CEEAD6',
            borderRadius: 8,
            color: '#137333',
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
                color: '#0D6E52',
                fontWeight: 600,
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
              color: '#137333',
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
            padding: '8px 12px',
            backgroundColor: '#E6F4EF',
            border: '1px solid #B7DFD1',
            borderRadius: 8,
            color: '#084C38',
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
              color: '#084C38',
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
            padding: '8px 12px',
            backgroundColor: '#FCE8E6',
            border: '1px solid #F6AEA9',
            borderRadius: 8,
            color: '#C5221F',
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
              color: '#C5221F',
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
    </div>
  );
};

export default ExportBar;
