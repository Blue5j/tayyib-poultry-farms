import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen } from 'lucide-react';
import { getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { UnitDisplay } from '../types';
import { ExportBar } from './ExportBar';

interface RegisterViewProps {
  onSelectDateForLog?: (date: string) => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({ onSelectDateForLog }) => {
  const {
    flocks,
    selectedFlockId,
    setSelectedFlockId,
    settings,
    language,
    t,
    getComputedLogs,
    getFlockSummary,
  } = useFarmStore();

  const [unit, setUnit] = useState<UnitDisplay>('both');

  const selectedFlock = useMemo(
    () => flocks.find((f) => f.id === selectedFlockId) ?? flocks[0] ?? null,
    [flocks, selectedFlockId]
  );

  const computedLogs = useMemo(
    () => (selectedFlock ? getComputedLogs(selectedFlock.id) : []),
    [selectedFlock, getComputedLogs]
  );

  const summary = useMemo(
    () => (selectedFlock ? getFlockSummary(selectedFlock.id) : null),
    [selectedFlock, getFlockSummary]
  );

  const bagWeightKg = settings.feedBagWeightKg || selectedFlock?.bagWeightKg || 50;
  const ml = settings.mortalityLabels;
  const mortLabel1 = language === 'ur' ? ml.col1Ur : ml.col1En;
  const mortLabel2 = language === 'ur' ? ml.col2Ur : ml.col2En;
  const mortLabel3 = language === 'ur' ? ml.col3Ur : ml.col3En;
  const mortLabel4 = language === 'ur' ? ml.col4Ur : ml.col4En;

  const formatFeed = (bags: number, kg: number) => {
    if (unit === 'bags') return `${bags}`;
    if (unit === 'kg') return `${kg.toLocaleString()}`;
    return `${bags} (${kg.toLocaleString()} kg)`;
  };

  if (!selectedFlock) {
    return (
      <div className="ledger-panel">
        <div className="ledger-panel-body">{t('noLogsYet')}</div>
      </div>
    );
  }

  return (
    <div>
      {/* Controls & Export Strip */}
      <div className="ledger-panel no-print">
        <div className="ledger-panel-header">
          <h2 className="ledger-panel-title">
            <BookOpen size={16} />
            <span>{t('registerTitle')}</span>
          </h2>

          <div className="seg-group" role="group" aria-label="Feed Unit Toggle">
            {(['bags', 'kg', 'both'] as UnitDisplay[]).map((u) => (
              <button
                key={u}
                type="button"
                className={`seg-btn ${unit === u ? 'seg-btn-active' : ''}`}
                onClick={() => setUnit(u)}
              >
                {u === 'bags' ? t('unitBags') : u === 'kg' ? t('unitKg') : t('unitBoth')}
              </button>
            ))}
          </div>
        </div>

        <div className="ledger-panel-body">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
              alignItems: 'flex-end',
              justifyContent: 'space-between',
            }}
          >
            <div className="field" style={{ flex: '1 1 260px', maxWidth: 420 }}>
              <label className="field-label" htmlFor="register-flock-select">
                {t('selectFlock')}
              </label>
              <select
                id="register-flock-select"
                className="field-select"
                value={selectedFlock.id}
                onChange={(e) => setSelectedFlockId(e.target.value)}
              >
                {flocks.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.flockNumber} — {f.shedName} ({f.status === 'active' ? t('statusActive') : t('statusClosed')})
                  </option>
                ))}
              </select>
            </div>

            <ExportBar mode="register" flockId={selectedFlock.id} />
          </div>
        </div>
      </div>

      {/* Missing Dates Strip */}
      {summary && summary.missingDates.length > 0 && (
        <div className="missing-strip no-print">
          <div className="missing-strip-title">
            <AlertTriangle size={15} />
            <span>
              {t('missingDatesTitle')} ({summary.missingDates.length})
            </span>
          </div>
          <div className="chip-row">
            {summary.missingDates.slice(0, 12).map((d) => (
              <button
                key={d}
                type="button"
                className="date-chip"
                onClick={() => onSelectDateForLog?.(d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Flock Metadata Summary Bar (visible on screen & print) */}
      <div className="kpi-strip">
        <div className="kpi-cell">
          <div className="kpi-label">
            {selectedFlock.flockNumber} · {selectedFlock.shedName}
          </div>
          <div className="kpi-value">{selectedFlock.placementDate}</div>
          <div className="kpi-sub">
            {selectedFlock.breed} · {selectedFlock.supervisorName}
          </div>
        </div>
        <div className="kpi-cell kpi-feed">
          <div className="kpi-label">{t('cumFeedKpi')}</div>
          <div className="kpi-value">
            {summary ? `${summary.cumulativeFeedBags} ${t('bagsShort')}` : '0'}
          </div>
          <div className="kpi-sub mono">
            {summary ? `${summary.cumulativeFeedKg.toLocaleString()} ${t('kgShort')}` : '0 kg'}
          </div>
        </div>
        <div className="kpi-cell kpi-mort">
          <div className="kpi-label">{t('cumMortalityKpi')}</div>
          <div className="kpi-value">{summary ? summary.cumulativeMortality : 0}</div>
          <div className="kpi-sub mono">
            {summary ? `${summary.cumulativeMortalityPct}%` : '0%'}
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">{t('remainingBirdsKpi')}</div>
          <div className="kpi-value">
            {summary ? summary.remainingBirds.toLocaleString() : selectedFlock.initialBirdCount.toLocaleString()}
          </div>
          <div className="kpi-sub mono">
            / {selectedFlock.initialBirdCount.toLocaleString()}
          </div>
        </div>
      </div>

      {/* 11-Column Paper Register Table */}
      <div className="table-scroll">
        <table className="ledger-table">
          <thead>
            <tr>
              <th className="sticky-col">{t('colDate')}</th>
              <th>{t('colDay')}</th>
              <th className="col-feed">{t('colDayFeed')}</th>
              <th className="col-feed">{t('colNightFeed')}</th>
              <th className="col-feed">{t('col24hFeed')}</th>
              <th className="col-feed">{t('colCumFeed')}</th>
              <th className="col-mort">{mortLabel1}</th>
              <th className="col-mort">{mortLabel2}</th>
              <th className="col-mort">{mortLabel3}</th>
              <th className="col-mort">{mortLabel4}</th>
              <th>{t('colRemarks')}</th>
            </tr>
          </thead>
          <tbody>
            {computedLogs.length === 0 ? (
              <tr>
                <td colSpan={11} style={{ textAlign: 'center', padding: 24, color: 'var(--ink-muted)' }}>
                  {t('noLogsYet')}
                </td>
              </tr>
            ) : (
              computedLogs.map((row) => (
                <tr key={row.id} className={row.entryStatus === 'queued' ? 'row-queued' : ''}>
                  <td className="sticky-col mono" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {row.date}
                  </td>
                  <td className="num-cell">{row.flockAgeDay}</td>
                  <td className="num-cell">
                    {formatFeed(row.dayFeedBags, Math.round(row.dayFeedBags * bagWeightKg * 100) / 100)}
                  </td>
                  <td className="num-cell">
                    {formatFeed(
                      row.nightFeedBags,
                      Math.round(row.nightFeedBags * bagWeightKg * 100) / 100
                    )}
                  </td>
                  <td className="num-cell" style={{ fontWeight: 600 }}>
                    {formatFeed(row.dailyFeedBags, row.dailyFeedKg)}
                  </td>
                  <td className="num-cell" style={{ fontWeight: 700, color: 'var(--feed-text)' }}>
                    {formatFeed(row.cumulativeFeedBags, row.cumulativeFeedKg)}
                  </td>
                  <td className="num-cell">
                    {row.dayMortality === null ? '—' : row.dayMortality}
                  </td>
                  <td className="num-cell">
                    {row.nightMortality === null ? '—' : row.nightMortality}
                  </td>
                  <td className="num-cell" style={{ fontWeight: 600 }}>
                    {row.dailyMortality24h}
                  </td>
                  <td className="num-cell" style={{ fontWeight: 700, color: 'var(--mort-text)' }}>
                    {row.cumulativeMortality}
                  </td>
                  <td style={{ minWidth: 180 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: row.remarks ? 4 : 0 }}>
                      {row.entryStatus === 'queued' && (
                        <span className="badge badge-warn">{t('queuedBadge')}</span>
                      )}
                      {row.isEdited && <span className="badge badge-neutral">{t('editedBadge')}</span>}
                      {row.isBackdated && (
                        <span className="badge badge-warn">{t('backdatedBadge')}</span>
                      )}
                      {row.healthTags
                        .filter((tg) => tg !== 'normal')
                        .map((tg) => (
                          <span
                            key={tg}
                            className={`badge ${tg === 'illness' ? 'badge-mort' : 'badge-feed'}`}
                          >
                            {getHealthTagLabel(tg, language)}
                          </span>
                        ))}
                    </div>
                    {row.remarks && (
                      <div dir="auto" style={{ fontSize: 13 }}>
                        {row.remarks}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
