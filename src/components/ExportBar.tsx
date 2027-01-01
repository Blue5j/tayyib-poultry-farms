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

const FONT_MONO = "'IBM Plex Mono', monospace";

const buttonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  padding: '7px 11px',
  minHeight: 36,
  backgroundColor: '#FFFFFF',
  color: '#1A1917',
  border: '1px solid #1A1917',
  borderRadius: 0,
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
  lineHeight: 1.2,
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

  return (
    <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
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
          onClick={handleGoogleSheets}
          disabled={isDisabled || sheetsLoading}
          style={{
            ...buttonStyle,
            backgroundColor: sheetsLoading ? '#F4F1EA' : '#ECFDF3',
            borderColor: '#166534',
            color: '#166534',
            opacity: isDisabled ? 0.5 : 1,
          }}
        >
          <FileSpreadsheet size={14} strokeWidth={2} />
          <span>{sheetsLoading ? t('exporting') : t('exportGoogleSheets')}</span>
        </button>

        <button
          type="button"
          onClick={handleWhatsApp}
          disabled={isDisabled}
          style={{
            ...buttonStyle,
            opacity: isDisabled ? 0.5 : 1,
          }}
        >
          <MessageSquare size={14} strokeWidth={2} />
          <span>{t('exportWhatsApp')}</span>
        </button>

        <button
          type="button"
          onClick={handleExcel}
          disabled={isDisabled}
          style={{
            ...buttonStyle,
            opacity: isDisabled ? 0.5 : 1,
          }}
        >
          <Table size={14} strokeWidth={2} />
          <span>{t('exportExcel')}</span>
        </button>

        <button
          type="button"
          onClick={handleCsv}
          disabled={isDisabled}
          style={{
            ...buttonStyle,
            opacity: isDisabled ? 0.5 : 1,
          }}
        >
          <FileDown size={14} strokeWidth={2} />
          <span>{t('exportCsv')}</span>
        </button>

        <button
          type="button"
          onClick={handlePrint}
          style={buttonStyle}
        >
          <Printer size={14} strokeWidth={2} />
          <span>{t('exportPrint')}</span>
        </button>
      </div>

      {sheetUrl && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '6px 10px',
            backgroundColor: '#ECFDF3',
            border: '1px solid #166534',
            color: '#166534',
            fontSize: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <strong>{t('sheetCreated')}:</strong>
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: '#14532D',
                fontWeight: 700,
                textDecoration: 'underline',
                fontFamily: FONT_MONO,
              }}
            >
              <span>{t('openSheet')}</span>
              <ExternalLink size={12} strokeWidth={2} />
            </a>
          </div>
          <button
            type="button"
            onClick={() => setSheetUrl(null)}
            aria-label="Dismiss"
            style={{
              background: 'transparent',
              border: 'none',
              color: '#166534',
              cursor: 'pointer',
              padding: 2,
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
            gap: 8,
            padding: '6px 10px',
            backgroundColor: '#F4F1EA',
            border: '1px solid #1A1917',
            color: '#1A1917',
            fontSize: 12,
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
              color: '#1A1917',
              cursor: 'pointer',
              padding: 2,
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
            gap: 8,
            padding: '6px 10px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #991B1B',
            color: '#991B1B',
            fontSize: 12,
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
              color: '#991B1B',
              cursor: 'pointer',
              padding: 2,
              display: 'inline-flex',
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
};

export default ExportBar;
