import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  MessageSquareShare,
  Save,
} from 'lucide-react';
import {
  computeFlockAgeDay,
  getTodayIso,
  roundTo,
} from '../lib/calculations';
import { buildWhatsAppDailyText, shareToWhatsApp } from '../lib/exports';
import { HEALTH_TAG_OPTIONS, getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { ComputedDailyLog, HealthTag } from '../types';
import { ExportBar } from './ExportBar';

interface DailyLogViewProps {
  initialDate?: string | null;
  onClearInitialDate?: () => void;
  onGoToAdmin?: () => void;
}

export const DailyLogView: React.FC<DailyLogViewProps> = ({
  initialDate,
  onClearInitialDate,
  onGoToAdmin,
}) => {
  const {
    currentUser,
    flocks,
    selectedFlockId,
    setSelectedFlockId,
    settings,
    language,
    t,
    getComputedLogs,
    getFlockSummary,
    submitDailyLog,
  } = useFarmStore();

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

  const [logDate, setLogDate] = useState<string>(() => initialDate || getTodayIso());
  const [dayFeedStr, setDayFeedStr] = useState<string>('');
  const [nightFeedStr, setNightFeedStr] = useState<string>('');
  const [dayMortStr, setDayMortStr] = useState<string>('');
  const [nightMortStr, setNightMortStr] = useState<string>('');
  const [healthTags, setHealthTags] = useState<HealthTag[]>(['normal']);
  const [remarks, setRemarks] = useState<string>('');

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'approved' | 'queued';
    text: string;
    logDate: string;
  } | null>(null);

  useEffect(() => {
    if (initialDate) {
      setLogDate(initialDate);
      onClearInitialDate?.();
    }
  }, [initialDate, onClearInitialDate]);

  // Populate form when flock or date matches an existing log
  const existingForDate: ComputedDailyLog | undefined = useMemo(
    () => computedLogs.find((l) => l.date === logDate),
    [computedLogs, logDate]
  );

  useEffect(() => {
    if (existingForDate) {
      setDayFeedStr(String(existingForDate.dayFeedBags));
      setNightFeedStr(String(existingForDate.nightFeedBags));
      setDayMortStr(
        existingForDate.dayMortality === null ? '' : String(existingForDate.dayMortality)
      );
      setNightMortStr(
        existingForDate.nightMortality === null ? '' : String(existingForDate.nightMortality)
      );
      setHealthTags(
        existingForDate.healthTags.length > 0 ? existingForDate.healthTags : ['normal']
      );
      setRemarks(existingForDate.remarks || '');
    } else {
      setDayFeedStr('');
      setNightFeedStr('');
      setDayMortStr('');
      setNightMortStr('');
      setHealthTags(['normal']);
      setRemarks('');
    }
    setErrors([]);
    setWarnings([]);
  }, [existingForDate, selectedFlockId, logDate]);

  // Live calculations for the selected date
  const bagWeightKg = settings.feedBagWeightKg || selectedFlock?.bagWeightKg || 50;
  const parsedDayFeed = dayFeedStr.trim() === '' ? 0 : Number(dayFeedStr);
  const parsedNightFeed = nightFeedStr.trim() === '' ? 0 : Number(nightFeedStr);
  const safeDayFeed = Number.isFinite(parsedDayFeed) && parsedDayFeed >= 0 ? parsedDayFeed : 0;
  const safeNightFeed = Number.isFinite(parsedNightFeed) && parsedNightFeed >= 0 ? parsedNightFeed : 0;

  const parsedDayMort = dayMortStr.trim() === '' ? null : Number(dayMortStr);
  const parsedNightMort = nightMortStr.trim() === '' ? null : Number(nightMortStr);
  const safeDayMort = parsedDayMort !== null && Number.isFinite(parsedDayMort) && parsedDayMort >= 0 ? parsedDayMort : 0;
  const safeNightMort =
    parsedNightMort !== null && Number.isFinite(parsedNightMort) && parsedNightMort >= 0
      ? parsedNightMort
      : 0;

  const priorLogs = useMemo(
    () => computedLogs.filter((l) => l.date < logDate),
    [computedLogs, logDate]
  );

  const priorCumFeedBags =
    priorLogs.length > 0 ? priorLogs[priorLogs.length - 1].cumulativeFeedBags : 0;
  const priorCumMort =
    priorLogs.length > 0 ? priorLogs[priorLogs.length - 1].cumulativeMortality : 0;

  const dailyFeed24hBags = roundTo(safeDayFeed + safeNightFeed, 3);
  const dailyFeed24hKg = roundTo(dailyFeed24hBags * bagWeightKg, 2);
  const liveCumFeedBags = roundTo(priorCumFeedBags + dailyFeed24hBags, 3);
  const liveCumFeedKg = roundTo(liveCumFeedBags * bagWeightKg, 2);

  const dailyMort24h = safeDayMort + safeNightMort;
  const liveCumMort = priorCumMort + dailyMort24h;
  const openingBirds = selectedFlock ? selectedFlock.initialBirdCount - priorCumMort : 0;
  const liveRemainingBirds = selectedFlock ? selectedFlock.initialBirdCount - liveCumMort : 0;
  const mortExceedsRemaining = selectedFlock ? dailyMort24h > openingBirds : false;

  const ageDay = selectedFlock
    ? computeFlockAgeDay(selectedFlock.placementDate, logDate, settings.placementIsDayOne)
    : 0;

  const ml = settings.mortalityLabels;
  const mortLabel1 = language === 'ur' ? ml.col1Ur : ml.col1En;
  const mortLabel2 = language === 'ur' ? ml.col2Ur : ml.col2En;
  const mortLabel3 = language === 'ur' ? ml.col3Ur : ml.col3En;
  const mortLabel4 = language === 'ur' ? ml.col4Ur : ml.col4En;

  const toggleHealthTag = (tag: HealthTag) => {
    setHealthTags((prev) => {
      if (tag === 'normal') {
        return ['normal'];
      }
      const withoutNormal = prev.filter((item) => item !== 'normal');
      if (withoutNormal.includes(tag)) {
        const next = withoutNormal.filter((item) => item !== tag);
        return next.length > 0 ? next : ['normal'];
      }
      return [...withoutNormal, tag];
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFlock) return;

    setSaving(true);
    setErrors([]);
    setWarnings([]);
    setStatusMessage(null);

    try {
      const res = await submitDailyLog({
        flockId: selectedFlock.id,
        date: logDate,
        dayFeedBags: Number.isFinite(parsedDayFeed) ? parsedDayFeed : -1,
        nightFeedBags: Number.isFinite(parsedNightFeed) ? parsedNightFeed : -1,
        dayMortality: parsedDayMort,
        nightMortality: parsedNightMort,
        remarks,
        healthTags,
      });

      if (!res.ok) {
        setErrors(res.errors ?? ['Unable to save daily log.']);
        if (res.warnings) setWarnings(res.warnings);
      } else if (res.log) {
        if (res.warnings && res.warnings.length > 0) {
          setWarnings(res.warnings);
        }
        const isQueued = res.log.entryStatus === 'queued';
        setStatusMessage({
          type: isQueued ? 'queued' : 'approved',
          text: isQueued ? t('queuedSuccess') : t('savedSuccess'),
          logDate: res.log.date,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleShareWhatsApp = () => {
    if (!selectedFlock) return;
    const targetLog =
      computedLogs.find((l) => l.date === logDate) ??
      computedLogs[computedLogs.length - 1];
    if (!targetLog) return;
    const text = buildWhatsAppDailyText(selectedFlock, targetLog, settings, language);
    void shareToWhatsApp(text);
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
            <Calendar size={22} />
          </span>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
            {language === 'ur' ? 'ابھی تک کوئی فلاک موجود نہیں' : 'No flocks created yet'}
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', maxWidth: 380 }}>
            {language === 'ur'
              ? 'روزانہ فیڈ اور اموات کا اندراج شروع کرنے کے لیے ایڈمن موڈ کھولیں اور اپنا پہلا فلاک بنائیں۔'
              : 'Unlock Admin Mode to create your first flock and start logging daily feed and mortality.'}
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

  const recentEntries = [...computedLogs].reverse().slice(0, 10);

  return (
    <div>
      {/* First-Entry Review Notice for unpermitted employees */}
      {currentUser && !currentUser.permitted && (
        <div className="notice-box notice-warn" role="status">
          <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <div style={{ fontWeight: 700 }}>{t('firstEntryNoticeTitle')}</div>
            <div style={{ marginTop: 2 }}>{t('firstEntryNoticeBody')}</div>
          </div>
        </div>
      )}

      {/* Missing Log Dates Strip */}
      {summary && summary.missingDates.length > 0 && (
        <div className="missing-strip">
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
                onClick={() => setLogDate(d)}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Daily Entry Panel */}
      <form className="ledger-panel" onSubmit={handleSubmit}>
        <div className="ledger-panel-header">
          <h2 className="ledger-panel-title">
            <Calendar size={16} />
            <span>{t('tabDailyLog')}</span>
          </h2>
          <span className="badge badge-neutral mono">
            {selectedFlock.shedName} · {selectedFlock.flockNumber}
          </span>
        </div>

        <div className="ledger-panel-body">
          {/* Flock & Date Selector */}
          <div className="field-grid" style={{ marginBottom: 14 }}>
            <div className="field">
              <label className="field-label" htmlFor="daily-flock-select">
                {t('selectFlock')}
              </label>
              <select
                id="daily-flock-select"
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

            <div className="field">
              <label className="field-label" htmlFor="daily-date-input">
                {t('logDate')}
              </label>
              <input
                id="daily-date-input"
                type="date"
                className="field-input mono"
                value={logDate}
                min={selectedFlock.placementDate}
                onChange={(e) => setLogDate(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Placement / Age / Birds Placed / Remaining Strip */}
          <div className="kpi-strip">
            <div className="kpi-cell">
              <div className="kpi-label">{t('placementDate')}</div>
              <div className="kpi-value">{selectedFlock.placementDate}</div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">{t('flockAge')}</div>
              <div className="kpi-value">
                {ageDay >= 1 ? `${t('dayLabel')} ${ageDay}` : '—'}
              </div>
            </div>
            <div className="kpi-cell">
              <div className="kpi-label">{t('birdsPlaced')}</div>
              <div className="kpi-value">{selectedFlock.initialBirdCount.toLocaleString()}</div>
            </div>
            <div className={`kpi-cell ${liveRemainingBirds < 0 ? 'kpi-mort' : ''}`}>
              <div className="kpi-label">{t('remainingBirds')}</div>
              <div className="kpi-value">{liveRemainingBirds.toLocaleString()}</div>
            </div>
          </div>

          {existingForDate && (
            <div className="notice-box notice-warn" style={{ padding: '8px 12px' }}>
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                {t('editExistingNotice')} ({existingForDate.date})
              </span>
            </div>
          )}

          {/* FEED SECTION */}
          <div className="ledger-section section-feed">
            <div className="ledger-section-head">
              <span>{t('feedSection')}</span>
              <span className="mono">1 bag = {bagWeightKg} kg</span>
            </div>
            <div className="ledger-panel-body">
              <div className="field-grid-4">
                <div className="field">
                  <label className="field-label" htmlFor="day-feed-input">
                    {t('dayFeed')}
                  </label>
                  <input
                    id="day-feed-input"
                    type="text"
                    inputMode="decimal"
                    className="field-input field-input-num"
                    value={dayFeedStr}
                    onChange={(e) => setDayFeedStr(e.target.value)}
                    placeholder="0"
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="night-feed-input">
                    {t('nightFeed')}
                  </label>
                  <input
                    id="night-feed-input"
                    type="text"
                    inputMode="decimal"
                    className="field-input field-input-num"
                    value={nightFeedStr}
                    onChange={(e) => setNightFeedStr(e.target.value)}
                    placeholder="0"
                  />
                </div>

                <div className="field">
                  <span className="field-label">{t('dailyFeed24h')}</span>
                  <div className="computed-box computed-box-feed">
                    <span className="computed-val">
                      {dailyFeed24hBags} {t('bagsShort')}
                    </span>
                    <span className="computed-sub">
                      {dailyFeed24hKg.toLocaleString()} {t('kgShort')}
                    </span>
                  </div>
                </div>

                <div className="field">
                  <span className="field-label">{t('cumFeed')}</span>
                  <div className="computed-box computed-box-feed">
                    <span className="computed-val">
                      {liveCumFeedBags} {t('bagsShort')}
                    </span>
                    <span className="computed-sub">
                      {liveCumFeedKg.toLocaleString()} {t('kgShort')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-COLUMN MORTALITY SECTION */}
          <div className="ledger-section section-mort">
            <div className="ledger-section-head">
              <span>{t('mortalitySection')}</span>
              <span className="mono">
                {t('remainingBirds')}: {liveRemainingBirds.toLocaleString()}
              </span>
            </div>
            <div className="ledger-panel-body">
              <div className="field-grid-4">
                <div className="field">
                  <label className="field-label" htmlFor="day-mort-input">
                    {mortLabel1}
                  </label>
                  <input
                    id="day-mort-input"
                    type="text"
                    inputMode="numeric"
                    className="field-input field-input-num"
                    value={dayMortStr}
                    onChange={(e) => setDayMortStr(e.target.value)}
                    placeholder="—"
                  />
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="night-mort-input">
                    {mortLabel2}
                  </label>
                  <input
                    id="night-mort-input"
                    type="text"
                    inputMode="numeric"
                    className="field-input field-input-num"
                    value={nightMortStr}
                    onChange={(e) => setNightMortStr(e.target.value)}
                    placeholder="—"
                  />
                </div>

                <div className="field">
                  <span className="field-label">{mortLabel3}</span>
                  <div className="computed-box computed-box-mort">
                    <span className="computed-val">{dailyMort24h}</span>
                    <span className="computed-sub">{t('birdsShort')}</span>
                  </div>
                </div>

                <div className="field">
                  <span className="field-label">{mortLabel4}</span>
                  <div className="computed-box computed-box-mort">
                    <span className="computed-val">{liveCumMort}</span>
                    <span className="computed-sub">
                      {selectedFlock.initialBirdCount > 0
                        ? `${roundTo((liveCumMort / selectedFlock.initialBirdCount) * 100, 2)}%`
                        : '0%'}
                    </span>
                  </div>
                </div>
              </div>

              {mortExceedsRemaining && (
                <div className="notice-box notice-mort" style={{ marginTop: 12, marginBottom: 0 }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    {language === 'ur'
                      ? `انتباہ: درج شدہ اموات (${dailyMort24h}) باقی پرندوں (${Math.max(0, openingBirds)}) سے زیادہ ہیں۔`
                      : `Warning: Entered mortality (${dailyMort24h}) exceeds remaining opening birds (${Math.max(0, openingBirds)}).`}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* HEALTH CHIPS & URDU REMARKS */}
          <div className="ledger-section section-neutral">
            <div className="ledger-section-head">
              <span>{t('remarksSection')}</span>
            </div>
            <div className="ledger-panel-body">
              <div className="chip-row" style={{ marginBottom: 12 }}>
                {HEALTH_TAG_OPTIONS.map((opt) => {
                  const active = healthTags.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={`chip-btn chip-btn-${opt.id} ${active ? 'chip-btn-active' : ''}`}
                      onClick={() => toggleHealthTag(opt.id)}
                      aria-pressed={active}
                    >
                      <span>{opt.labelUr}</span>
                      <span style={{ opacity: 0.75, fontSize: 12 }}>{opt.labelEn}</span>
                    </button>
                  );
                })}
              </div>

              <div className="field">
                <textarea
                  id="daily-remarks-input"
                  className="field-textarea"
                  dir="auto"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={t('remarksPlaceholder')}
                />
              </div>
            </div>
          </div>

          {/* Errors / Warnings / Success */}
          {errors.length > 0 && (
            <div className="notice-box notice-mort">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                {errors.map((err, i) => (
                  <div key={i}>{err}</div>
                ))}
              </div>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="notice-box notice-warn">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                {warnings.map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
              </div>
            </div>
          )}

          {statusMessage && (
            <div
              className={`notice-box ${
                statusMessage.type === 'queued' ? 'notice-warn' : 'notice-feed'
              }`}
              role="status"
            >
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <strong>{statusMessage.text}</strong> ({statusMessage.logDate})
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <button
              type="submit"
              className="btn btn-primary btn-pill"
              disabled={saving}
              style={{ flex: '1 1 200px' }}
            >
              <Save size={17} />
              <span>{existingForDate ? t('updateEntry') : t('saveEntry')}</span>
            </button>

            <button
              type="button"
              className="btn btn-tonal btn-pill"
              onClick={handleShareWhatsApp}
              disabled={computedLogs.length === 0}
              style={{ flex: '0 1 auto' }}
            >
              <MessageSquareShare size={17} />
              <span>{t('shareWhatsAppToday')}</span>
            </button>

            {existingForDate && (
              <ExportBar
                mode="single-log"
                flockId={selectedFlock.id}
                logId={existingForDate.id}
                compact
              />
            )}
          </div>
        </div>
      </form>

      {/* RECENT ENTRIES LIST */}
      <div className="ledger-panel">
        <div className="ledger-panel-header">
          <h3 className="ledger-panel-title">{t('recentEntries')}</h3>
          <span className="mono" style={{ fontSize: 12 }}>
            {computedLogs.length} {t('colLoggedDays')}
          </span>
        </div>

        <div className="table-scroll" style={{ border: 'none' }}>
          <table className="ledger-table">
            <thead>
              <tr>
                <th>{t('colDate')}</th>
                <th>{t('colDay')}</th>
                <th className="col-feed">{t('col24hFeed')}</th>
                <th className="col-feed">{t('colCumFeed')}</th>
                <th className="col-mort">{mortLabel3}</th>
                <th className="col-mort">{mortLabel4}</th>
                <th>{t('colRemarks')}</th>
                <th className="no-print">{t('exportThisLog')}</th>
              </tr>
            </thead>
            <tbody>
              {recentEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 20, color: 'var(--ink-muted)' }}>
                    {t('noLogsYet')}
                  </td>
                </tr>
              ) : (
                recentEntries.map((row) => (
                  <tr
                    key={row.id}
                    className={row.entryStatus === 'queued' ? 'row-queued' : ''}
                    onClick={() => setLogDate(row.date)}
                    style={{ cursor: 'pointer' }}
                    title="Click to review or edit"
                  >
                    <td className="mono" style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {row.date}
                    </td>
                    <td className="num-cell">{row.flockAgeDay}</td>
                    <td className="num-cell">{row.dailyFeedBags}</td>
                    <td className="num-cell" style={{ fontWeight: 700, color: 'var(--feed-text)' }}>
                      {row.cumulativeFeedBags}
                    </td>
                    <td className="num-cell">{row.dailyMortality24h}</td>
                    <td className="num-cell" style={{ fontWeight: 700, color: 'var(--mort-text)' }}>
                      {row.cumulativeMortality}
                    </td>
                    <td>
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
                    <td className="no-print" onClick={(e) => e.stopPropagation()}>
                      <ExportBar
                        mode="single-log"
                        flockId={selectedFlock.id}
                        logId={row.id}
                        compact
                      />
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
