import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, MessageCircle } from 'lucide-react';
import { getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { UnitDisplay } from '../types';
import { ExportBar } from './ExportBar';

interface RegisterViewProps {
  onSelectDateForLog?: (date: string) => void;
  onGoToAdmin?: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  onSelectDateForLog,
  onGoToAdmin,
}) => {
  const {
    flocks,
    selectedFlockId,
    setSelectedFlockId,
    settings,
    language,
    t,
    getComputedLogs,
    getFlockSummary,
    discussInChat,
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
      <div className="ledger-panel" style={{ maxWidth: 540, margin: '28px auto' }}>
        <div
          className="ledger-panel-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            padding: '36px 24px',
            gap: 12,
          }}
        >
          <span
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              backgroundColor: 'var(--brand-tonal)',
              color: 'var(--brand)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BookOpen size={22} />
          </span>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
            {language === 'ur' ? 'رجسٹر خالی ہے' : 'No flocks created yet'}
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', maxWidth: 380 }}>
            {language === 'ur'
              ? 'شیڈ کا روزانہ رجسٹر دیکھنے کے لیے ایڈمن موڈ میں اپنا پہلا فلاک بنائیں۔'
              : 'Unlock Admin Mode to create your first flock. Daily feed and mortality entries will appear here.'}
          </p>
          {onGoToAdmin && (
            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={onGoToAdmin}
              style={{ marginTop: 6 }}
            >
              <span>{language === 'ur' ? 'ایڈمن ٹیب کھولیں' : 'Go to Admin'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="view-enter">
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
              <th className="no-print">{t('exportThisLog')}</th>
            </tr>
          </thead>
          <tbody>
            {((selectedFlock.openingFeedBags ?? 0) > 0 || (selectedFlock.openingMortality ?? 0) > 0) && (
              <tr style={{ backgroundColor: 'var(--amber-bg)' }}>
                <td className="sticky-col mono" style={{ fontWeight: 700, whiteSpace: 'nowrap', backgroundColor: 'var(--amber-bg)' }}>
                  {selectedFlock.openingAsOfDate || selectedFlock.placementDate}
                </td>
                <td className="num-cell">—</td>
                <td className="num-cell">—</td>
                <td className="num-cell">—</td>
                <td className="num-cell">—</td>
                <td className="num-cell" style={{ fontWeight: 700, color: 'var(--amber-deep)' }}>
                  {formatFeed(
                    selectedFlock.openingFeedBags ?? 0,
                    Math.round((selectedFlock.openingFeedBags ?? 0) * bagWeightKg * 100) / 100
                  )}
                </td>
                <td className="num-cell">—</td>
                <td className="num-cell">—</td>
                <td className="num-cell">—</td>
                <td className="num-cell" style={{ fontWeight: 700, color: 'var(--crimson)' }}>
                  {selectedFlock.openingMortality ?? 0}
                </td>
                <td>
                  <span className="badge badge-warn">{t('openingBalanceRow')}</span>
                </td>
                <td className="no-print">—</td>
              </tr>
            )}
            {computedLogs.length === 0 ? (
              (selectedFlock.openingFeedBags ?? 0) === 0 && (selectedFlock.openingMortality ?? 0) === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: 24, color: 'var(--ink-muted)' }}>
                    {t('noLogsYet')}
                  </td>
                </tr>
              ) : null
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
                  <td className="no-print">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <ExportBar
                        mode="single-log"
                        flockId={selectedFlock.id}
                        logId={row.id}
                        compact
                      />
                      <button
                        type="button"
                        className="btn btn-sm btn-tonal"
                        style={{ paddingInline: 10 }}
                        onClick={() =>
                          discussInChat({
                            type: 'log',
                            flockId: selectedFlock.id,
                            logId: row.id,
                            date: row.date,
                            label: `${selectedFlock.flockNumber} · Day ${row.flockAgeDay} (${row.date})`,
                          })
                        }
                        title={t('chatDiscussInChat')}
                        aria-label={t('chatDiscussInChat')}
                      >
                        <MessageCircle size={14} />
                      </button>
                    </div>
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
