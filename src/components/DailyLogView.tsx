import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Clock,
  CloudRain,
  HeartPulse,
  MessageCircle,
  MessageSquarePlus,
  MessageSquareShare,
  Pill,
  Save,
  Smile,
  Syringe,
  Thermometer,
  Wheat,
  X,
} from 'lucide-react';
import {
  computeFlockAgeDay,
  computeLoggingStreak,
  detectLogAnomalies,
  getTodayIso,
  roundTo,
} from '../lib/calculations';
import { buildWhatsAppDailyText, shareToWhatsApp } from '../lib/exports';
import { HEALTH_TAG_OPTIONS, getHealthTagLabel } from '../lib/i18n';
import { useFarmStore } from '../lib/store';
import type { AnomalyWarning, ComputedDailyLog, DailyLogInput, HealthTag, StreakInfo } from '../types';
import { ExportBar } from './ExportBar';
import { HenStreakOverlay } from './HenStreakOverlay';

interface DailyLogViewProps {
  initialDate?: string | null;
  onClearInitialDate?: () => void;
  onGoToAdmin?: () => void;
}

const HEALTH_ICONS: Record<HealthTag, React.ReactNode> = {
  normal: <Smile size={15} />,
  illness: <Thermometer size={15} />,
  medicine: <Pill size={15} />,
  vaccine: <Syringe size={15} />,
  weather: <CloudRain size={15} />,
};

const SPARK_VECTORS = [
  { tx: '-18px', ty: '-16px', color: '#059669' },
  { tx: '18px', ty: '-16px', color: '#D97706' },
  { tx: '-22px', ty: '4px', color: '#34D399' },
  { tx: '22px', ty: '4px', color: '#0A4D3C' },
  { tx: '0px', ty: '-22px', color: '#F59E0B' },
];

export const DailyLogView: React.FC<DailyLogViewProps> = ({
  initialDate,
  onClearInitialDate,
  onGoToAdmin,
}) => {
  const {
    currentUser,
    flocks,
    logs,
    selectedFlockId,
    setSelectedFlockId,
    settings,
    language,
    t,
    getComputedLogs,
    getFlockSummary,
    submitDailyLog,
    discussInChat,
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

  // Progressive disclosure toggles (keep secondary clutter tucked away)
  const [showMissingDates, setShowMissingDates] = useState(false);
  const [showRemarksBox, setShowRemarksBox] = useState(false);
  const [showRecentEntries, setShowRecentEntries] = useState(true);

  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<{
    id: number;
    type: 'approved' | 'queued';
    text: string;
    logDate: string;
  } | null>(null);

  // Typo / Anomaly Guard modal state
  const [anomalyWarnings, setAnomalyWarnings] = useState<AnomalyWarning[]>([]);
  const [pendingSubmitInput, setPendingSubmitInput] = useState<DailyLogInput | null>(null);

  // Full-screen Duolingo-style Flapping Hen Streak Celebration
  const [celebrationStreak, setCelebrationStreak] = useState<StreakInfo | null>(null);

  useEffect(() => {
    if (initialDate) {
      setLogDate(initialDate);
      onClearInitialDate?.();
    }
  }, [initialDate, onClearInitialDate]);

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
      if (existingForDate.remarks?.trim()) {
        setShowRemarksBox(true);
      }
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

  // Tactile stepper helpers
  const stepFeed = (setter: React.Dispatch<React.SetStateAction<string>>, current: string, delta: number) => {
    const base = current.trim() === '' ? 0 : Number(current);
    const safe = Number.isFinite(base) ? base : 0;
    const next = Math.max(0, roundTo(safe + delta, 2));
    setter(String(next));
  };

  const stepMort = (setter: React.Dispatch<React.SetStateAction<string>>, current: string, delta: number) => {
    const base = current.trim() === '' ? 0 : Number(current);
    const safe = Number.isFinite(base) ? base : 0;
    const next = Math.max(0, Math.round(safe + delta));
    setter(String(next));
  };

  // Live calculations
  const bagWeightKg = settings.feedBagWeightKg || selectedFlock?.bagWeightKg || 50;
  const parsedDayFeed = dayFeedStr.trim() === '' ? 0 : Number(dayFeedStr);
  const parsedNightFeed = nightFeedStr.trim() === '' ? 0 : Number(nightFeedStr);
  const safeDayFeed = Number.isFinite(parsedDayFeed) && parsedDayFeed >= 0 ? parsedDayFeed : 0;
  const safeNightFeed = Number.isFinite(parsedNightFeed) && parsedNightFeed >= 0 ? parsedNightFeed : 0;

  const parsedDayMort = dayMortStr.trim() === '' ? null : Number(dayMortStr);
  const parsedNightMort = nightMortStr.trim() === '' ? null : Number(nightMortStr);
  const safeDayMort =
    parsedDayMort !== null && Number.isFinite(parsedDayMort) && parsedDayMort >= 0
      ? parsedDayMort
      : 0;
  const safeNightMort =
    parsedNightMort !== null && Number.isFinite(parsedNightMort) && parsedNightMort >= 0
      ? parsedNightMort
      : 0;

  const priorLogs = useMemo(
    () => computedLogs.filter((l) => l.date < logDate),
    [computedLogs, logDate]
  );

  const priorCumFeedBags =
    priorLogs.length > 0
      ? priorLogs[priorLogs.length - 1].cumulativeFeedBags
      : Math.max(0, selectedFlock?.openingFeedBags ?? 0);
  const priorCumMort =
    priorLogs.length > 0
      ? priorLogs[priorLogs.length - 1].cumulativeMortality
      : Math.max(0, selectedFlock?.openingMortality ?? 0);

  const dailyFeed24hBags = roundTo(safeDayFeed + safeNightFeed, 3);
  const dailyFeed24hKg = roundTo(dailyFeed24hBags * bagWeightKg, 2);
  const liveCumFeedBags = roundTo(priorCumFeedBags + dailyFeed24hBags, 3);
  const liveCumFeedKg = roundTo(liveCumFeedBags * bagWeightKg, 2);

  const dailyMort24h = safeDayMort + safeNightMort;
  const liveCumMort = priorCumMort + dailyMort24h;
  const openingBirds = selectedFlock ? selectedFlock.initialBirdCount - priorCumMort : 0;
  const liveRemainingBirds = selectedFlock ? selectedFlock.initialBirdCount - liveCumMort : 0;
  const mortExceedsRemaining = selectedFlock ? dailyMort24h > openingBirds : false;

  const survivalPct =
    selectedFlock && selectedFlock.initialBirdCount > 0
      ? roundTo(Math.max(0, (liveRemainingBirds / selectedFlock.initialBirdCount) * 100), 2)
      : 100;

  const ageDay = selectedFlock
    ? computeFlockAgeDay(selectedFlock.placementDate, logDate, settings.placementIsDayOne)
    : 0;
  const cycleProgressPct = Math.min(100, Math.max(4, Math.round((Math.max(1, ageDay) / 35) * 100)));

  const ml = settings.mortalityLabels;
  const mortLabel1 = language === 'ur' ? ml.col1Ur : ml.col1En;
  const mortLabel2 = language === 'ur' ? ml.col2Ur : ml.col2En;
  const mortLabel3 = language === 'ur' ? ml.col3Ur : ml.col3En;
  const mortLabel4 = language === 'ur' ? ml.col4Ur : ml.col4En;

  const toggleHealthTag = (tag: HealthTag) => {
    setHealthTags((prev) => {
      if (tag === 'normal') return ['normal'];
      const withoutNormal = prev.filter((item) => item !== 'normal');
      if (withoutNormal.includes(tag)) {
        const next = withoutNormal.filter((item) => item !== tag);
        return next.length > 0 ? next : ['normal'];
      }
      return [...withoutNormal, tag];
    });
  };

  const executeSave = async (input: DailyLogInput) => {
    setSaving(true);
    setErrors([]);
    setWarnings([]);
    setStatusMessage(null);

    try {
      const res = await submitDailyLog(input);

      if (!res.ok) {
        setErrors(res.errors ?? ['Unable to save daily log.']);
        if (res.warnings) setWarnings(res.warnings);
      } else if (res.log) {
        if (res.warnings && res.warnings.length > 0) {
          setWarnings(res.warnings);
        }
        const isQueued = res.log.entryStatus === 'queued';
        setStatusMessage({
          id: Date.now(),
          type: isQueued ? 'queued' : 'approved',
          text: isQueued ? t('queuedSuccess') : t('savedSuccess'),
          logDate: res.log.date,
        });

        // Compute updated streak including the newly saved log and launch Hen Celebration!
        const nextLogs = [
          ...logs.filter((l) => l.id !== res.log!.id),
          res.log,
        ];
        const nextStreak = computeLoggingStreak(nextLogs, getTodayIso());
        setCelebrationStreak(nextStreak);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFlock) return;

    const input: DailyLogInput = {
      flockId: selectedFlock.id,
      date: logDate,
      dayFeedBags: Number.isFinite(parsedDayFeed) ? parsedDayFeed : -1,
      nightFeedBags: Number.isFinite(parsedNightFeed) ? parsedNightFeed : -1,
      dayMortality: parsedDayMort,
      nightMortality: parsedNightMort,
      remarks,
      healthTags,
    };

    // Run Typo / Anomaly Guard before saving
    const detected = detectLogAnomalies(input, selectedFlock, logs);
    if (detected.length > 0) {
      setAnomalyWarnings(detected);
      setPendingSubmitInput(input);
      return;
    }

    await executeSave(input);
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
      <div className="ledger-panel view-enter" style={{ maxWidth: 520, margin: '28px auto' }}>
        <div
          className="ledger-panel-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            padding: '40px 24px',
            gap: 12,
          }}
        >
          <span
            style={{
              width: 52,
              height: 52,
              borderRadius: 18,
              backgroundColor: 'var(--forest)',
              color: 'var(--forest-mint)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Calendar size={24} />
          </span>
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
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
              className="btn btn-primary"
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
  const missingCount = summary?.missingDates.length ?? 0;

  return (
    <div className="view-enter">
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

      <form onSubmit={handleSubmit}>
        {/* DEEP-FOREST FLOCK HERO BANNER */}
        <section className="hero-banner">
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <select
                id="daily-flock-select"
                aria-label={t('selectFlock')}
                className="hero-select"
                value={selectedFlock.id}
                onChange={(e) => setSelectedFlockId(e.target.value)}
              >
                {flocks.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.flockNumber} · {f.shedName}
                  </option>
                ))}
              </select>

              <input
                id="daily-date-input"
                aria-label={t('logDate')}
                type="date"
                className="hero-date mono"
                value={logDate}
                min={selectedFlock.placementDate}
                onChange={(e) => setLogDate(e.target.value)}
                required
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              <span className="hero-pill hero-pill-mint mono">
                {ageDay >= 1 ? `${t('dayLabel')} ${ageDay}` : '—'}
              </span>
              <span className="hero-pill mono">
                {survivalPct}% {language === 'ur' ? 'زندہ' : 'Alive'}
              </span>
              <span className="hero-pill mono">
                {liveRemainingBirds.toLocaleString()} / {selectedFlock.initialBirdCount.toLocaleString()}
              </span>
              {missingCount > 0 && (
                <button
                  type="button"
                  className="hero-pill hero-pill-amber"
                  onClick={() => setShowMissingDates((v) => !v)}
                  aria-expanded={showMissingDates}
                >
                  <AlertTriangle size={13} />
                  <span>
                    {missingCount} {t('missingDatesTitle')}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`accordion-chevron ${showMissingDates ? 'accordion-chevron-open' : ''}`}
                    style={{ color: 'inherit' }}
                  />
                </button>
              )}
            </div>
          </div>

          {/* Animated Flock Cycle Progress Bar */}
          <div style={{ marginTop: 12 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 11,
                color: 'rgba(255,255,255,0.78)',
                marginBottom: 4,
              }}
              className="mono"
            >
              <span>
                {t('placementDate')}: {selectedFlock.placementDate} · {selectedFlock.breed}
              </span>
              <span>
                {ageDay >= 1 ? `${t('dayLabel')} ${ageDay} / 35` : ''}
              </span>
            </div>
            <div className="cycle-track" aria-hidden="true">
              <div className="cycle-fill" style={{ width: `${cycleProgressPct}%` }} />
            </div>
          </div>

          {/* Tucked Missing Dates Tray (expands only when tapped) */}
          {showMissingDates && summary && summary.missingDates.length > 0 && (
            <div
              style={{
                marginTop: 14,
                paddingTop: 12,
                borderTop: '1px solid rgba(255,255,255,0.16)',
              }}
            >
              <div className="chip-row">
                {summary.missingDates.slice(0, 14).map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="date-chip"
                    onClick={() => {
                      setLogDate(d);
                      setShowMissingDates(false);
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {existingForDate && (
          <div className="notice-box notice-warn" style={{ padding: '10px 14px' }}>
            <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              {t('editExistingNotice')} ({existingForDate.date})
            </span>
          </div>
        )}

        {/* TACTILE BIG-NUMBER ENTRY CARDS (FEED + MORTALITY) */}
        <div className="entry-cards-grid">
          {/* FEED FOCAL CARD (WARM GRAIN AMBER) */}
          <section className="focal-card focal-card-accent-feed">
            <div className="focal-card-head">
              <h2 className="focal-card-title" style={{ color: 'var(--amber-deep)' }}>
                <Wheat size={18} style={{ color: 'var(--amber)' }} />
                <span>{t('feedSection')}</span>
              </h2>
              <span className="badge badge-warn mono">1 bag = {bagWeightKg} kg</span>
            </div>

            <div className="focal-card-body">
              <div className="big-num-grid">
                <div className="big-num-well">
                  <label className="field-label" htmlFor="day-feed-input">
                    {t('dayFeed')}
                  </label>
                  <input
                    id="day-feed-input"
                    type="text"
                    inputMode="decimal"
                    className="big-num-input"
                    value={dayFeedStr}
                    onChange={(e) => setDayFeedStr(e.target.value)}
                    placeholder="0"
                  />
                  <div className="stepper-row">
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-feed"
                      onClick={() => stepFeed(setDayFeedStr, dayFeedStr, -1)}
                      aria-label="Decrease Day Feed by 1"
                    >
                      -1
                    </button>
                    {settings.allowPartialBags && (
                      <button
                        type="button"
                        className="stepper-pill stepper-pill-feed"
                        onClick={() => stepFeed(setDayFeedStr, dayFeedStr, 0.5)}
                        aria-label="Increase Day Feed by 0.5"
                      >
                        +0.5
                      </button>
                    )}
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-feed"
                      onClick={() => stepFeed(setDayFeedStr, dayFeedStr, 1)}
                      aria-label="Increase Day Feed by 1"
                    >
                      +1
                    </button>
                  </div>
                </div>

                <div className="big-num-well">
                  <label className="field-label" htmlFor="night-feed-input">
                    {t('nightFeed')}
                  </label>
                  <input
                    id="night-feed-input"
                    type="text"
                    inputMode="decimal"
                    className="big-num-input"
                    value={nightFeedStr}
                    onChange={(e) => setNightFeedStr(e.target.value)}
                    placeholder="0"
                  />
                  <div className="stepper-row">
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-feed"
                      onClick={() => stepFeed(setNightFeedStr, nightFeedStr, -1)}
                      aria-label="Decrease Night Feed by 1"
                    >
                      -1
                    </button>
                    {settings.allowPartialBags && (
                      <button
                        type="button"
                        className="stepper-pill stepper-pill-feed"
                        onClick={() => stepFeed(setNightFeedStr, nightFeedStr, 0.5)}
                        aria-label="Increase Night Feed by 0.5"
                      >
                        +0.5
                      </button>
                    )}
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-feed"
                      onClick={() => stepFeed(setNightFeedStr, nightFeedStr, 1)}
                      aria-label="Increase Night Feed by 1"
                    >
                      +1
                    </button>
                  </div>
                </div>
              </div>

              <div className="live-totals-row">
                <div className="live-total-tile live-total-feed">
                  <span className="live-total-label">{t('dailyFeed24h')}</span>
                  <span key={`24h-f-${dailyFeed24hBags}`} className="live-total-num num-pop">
                    {dailyFeed24hBags} {t('bagsShort')}
                  </span>
                  <span className="live-total-sub">
                    {dailyFeed24hKg.toLocaleString()} {t('kgShort')}
                  </span>
                </div>
                <div className="live-total-tile live-total-feed">
                  <span className="live-total-label">{t('cumFeed')}</span>
                  <span key={`cum-f-${liveCumFeedBags}`} className="live-total-num num-pop">
                    {liveCumFeedBags} {t('bagsShort')}
                  </span>
                  <span className="live-total-sub">
                    {liveCumFeedKg.toLocaleString()} {t('kgShort')}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* MORTALITY FOCAL CARD (TERRACOTTA CRIMSON) */}
          <section className="focal-card focal-card-accent-mort">
            <div className="focal-card-head">
              <h2 className="focal-card-title" style={{ color: 'var(--crimson-deep)' }}>
                <HeartPulse size={18} style={{ color: 'var(--crimson)' }} />
                <span>{t('mortalitySection')}</span>
              </h2>
              <span className="badge badge-mort mono">
                {t('remainingBirds')}: {liveRemainingBirds.toLocaleString()}
              </span>
            </div>

            <div className="focal-card-body">
              <div className="big-num-grid">
                <div className="big-num-well">
                  <label className="field-label" htmlFor="day-mort-input">
                    {mortLabel1}
                  </label>
                  <input
                    id="day-mort-input"
                    type="text"
                    inputMode="numeric"
                    className="big-num-input"
                    value={dayMortStr}
                    onChange={(e) => setDayMortStr(e.target.value)}
                    placeholder="—"
                  />
                  <div className="stepper-row">
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-mort"
                      onClick={() => stepMort(setDayMortStr, dayMortStr, -1)}
                      aria-label="Decrease Day Mortality by 1"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-mort"
                      onClick={() => stepMort(setDayMortStr, dayMortStr, 1)}
                      aria-label="Increase Day Mortality by 1"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-mort"
                      onClick={() => stepMort(setDayMortStr, dayMortStr, 5)}
                      aria-label="Increase Day Mortality by 5"
                    >
                      +5
                    </button>
                  </div>
                </div>

                <div className="big-num-well">
                  <label className="field-label" htmlFor="night-mort-input">
                    {mortLabel2}
                  </label>
                  <input
                    id="night-mort-input"
                    type="text"
                    inputMode="numeric"
                    className="big-num-input"
                    value={nightMortStr}
                    onChange={(e) => setNightMortStr(e.target.value)}
                    placeholder="—"
                  />
                  <div className="stepper-row">
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-mort"
                      onClick={() => stepMort(setNightMortStr, nightMortStr, -1)}
                      aria-label="Decrease Night Mortality by 1"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-mort"
                      onClick={() => stepMort(setNightMortStr, nightMortStr, 1)}
                      aria-label="Increase Night Mortality by 1"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="stepper-pill stepper-pill-mort"
                      onClick={() => stepMort(setNightMortStr, nightMortStr, 5)}
                      aria-label="Increase Night Mortality by 5"
                    >
                      +5
                    </button>
                  </div>
                </div>
              </div>

              <div className="live-totals-row">
                <div className="live-total-tile live-total-mort">
                  <span className="live-total-label">{mortLabel3}</span>
                  <span key={`24h-m-${dailyMort24h}`} className="live-total-num num-pop">
                    {dailyMort24h}
                  </span>
                  <span className="live-total-sub">{t('birdsShort')}</span>
                </div>
                <div className="live-total-tile live-total-mort">
                  <span className="live-total-label">{mortLabel4}</span>
                  <span key={`cum-m-${liveCumMort}`} className="live-total-num num-pop">
                    {liveCumMort}
                  </span>
                  <span className="live-total-sub">
                    {selectedFlock.initialBirdCount > 0
                      ? `${roundTo((liveCumMort / selectedFlock.initialBirdCount) * 100, 2)}%`
                      : '0%'}
                  </span>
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
          </section>
        </div>

        {/* EXPRESSIVE HEALTH CHIPS + TUCKED URDU REMARKS */}
        <div className="ledger-panel" style={{ padding: '16px 20px' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div className="chip-row">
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
                    {HEALTH_ICONS[opt.id]}
                    <span>{opt.labelUr}</span>
                    <span style={{ opacity: 0.78, fontSize: 12 }}>{opt.labelEn}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowRemarksBox((v) => !v)}
              aria-expanded={showRemarksBox}
            >
              <MessageSquarePlus size={15} />
              <span>
                {language === 'ur' ? 'ریمارکس شامل کریں' : 'Add Urdu Note'}
                {remarks.trim() ? ' •' : ''}
              </span>
            </button>
          </div>

          {showRemarksBox && (
            <div className="field" style={{ marginTop: 12 }}>
              <textarea
                id="daily-remarks-input"
                className="field-textarea"
                dir="auto"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={t('remarksPlaceholder')}
              />
            </div>
          )}
        </div>

        {/* Errors / Warnings / Save Celebration */}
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
            key={statusMessage.id}
            className={statusMessage.type === 'queued' ? 'notice-box notice-warn' : 'celebrate-banner'}
            role="status"
          >
            {statusMessage.type === 'approved' ? (
              <span className="celebrate-check-wrap" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <path className="celebrate-check-path" d="M20 6L9 17l-5-5" />
                </svg>
                {SPARK_VECTORS.map((s, idx) => (
                  <span
                    key={idx}
                    className="spark-dot"
                    style={
                      {
                        backgroundColor: s.color,
                        '--tx': s.tx,
                        '--ty': s.ty,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </span>
            ) : (
              <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div style={{ flex: 1 }}>
              <strong>{statusMessage.text}</strong> ({statusMessage.logDate})
            </div>
          </div>
        )}

        {/* HERO SAVE CTA + SECONDARY ACTIONS */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 20 }}>
          <button
            type="submit"
            className="btn btn-hero"
            disabled={saving}
            style={{ flex: '1 1 240px' }}
          >
            <Save size={19} />
            <span>{existingForDate ? t('updateEntry') : t('saveEntry')}</span>
          </button>

          <button
            type="button"
            className="btn btn-tonal"
            onClick={handleShareWhatsApp}
            disabled={computedLogs.length === 0}
          >
            <MessageSquareShare size={17} />
            <span>{t('shareWhatsAppToday')}</span>
          </button>

          {existingForDate && (
            <>
              <ExportBar
                mode="single-log"
                flockId={selectedFlock.id}
                logId={existingForDate.id}
                compact
              />
              <button
                type="button"
                className="btn btn-sm btn-tonal"
                onClick={() =>
                  discussInChat({
                    type: 'log',
                    flockId: selectedFlock.id,
                    logId: existingForDate.id,
                    date: existingForDate.date,
                    label: `${selectedFlock.flockNumber} · Day ${existingForDate.flockAgeDay} (${existingForDate.date})`,
                  })
                }
                title={t('chatDiscussInChat')}
              >
                <MessageCircle size={15} />
                <span>{t('chatDiscussInChat')}</span>
              </button>
            </>
          )}
        </div>
      </form>

      {/* RECENT ENTRIES (CLEAN COLLAPSIBLE CARD) */}
      <div className="accordion-card">
        <button
          type="button"
          className="accordion-trigger"
          onClick={() => setShowRecentEntries((v) => !v)}
          aria-expanded={showRecentEntries}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h3 className="ledger-panel-title">{t('recentEntries')}</h3>
            <span className="badge badge-neutral mono">
              {computedLogs.length} {t('colLoggedDays')}
            </span>
          </div>
          <ChevronDown
            size={18}
            className={`accordion-chevron ${showRecentEntries ? 'accordion-chevron-open' : ''}`}
          />
        </button>

        {showRecentEntries && (
          <div className="table-scroll">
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
                    <td colSpan={8} style={{ textAlign: 'center', padding: 22, color: 'var(--ink-muted)' }}>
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
                      <td className="num-cell" style={{ fontWeight: 700, color: 'var(--amber-deep)' }}>
                        {row.cumulativeFeedBags}
                      </td>
                      <td className="num-cell">{row.dailyMortality24h}</td>
                      <td className="num-cell" style={{ fontWeight: 700, color: 'var(--crimson)' }}>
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
        )}
      </div>
      {/* TYPO / ANOMALY GUARD CONFIRMATION MODAL (portaled to document.body) */}
      {anomalyWarnings.length > 0 &&
        pendingSubmitInput &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="modal-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="anomaly-guard-title"
          >
            <div className="modal-box">
              <div className="modal-head">
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 16 }}
                  id="anomaly-guard-title"
                >
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      backgroundColor: 'var(--amber-bg)',
                      color: 'var(--amber)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <AlertTriangle size={17} />
                  </span>
                  <span>{t('anomalyTitle')}</span>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => {
                    setAnomalyWarnings([]);
                    setPendingSubmitInput(null);
                  }}
                  aria-label={t('cancel')}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="modal-body">
                <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-secondary)' }}>
                  {t('anomalySubtitle')}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
                  {anomalyWarnings.map((a, i) => (
                    <div key={i} className="notice-box notice-warn" style={{ marginBottom: 0 }}>
                      <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        <div style={{ fontWeight: 700 }}>
                          {a.field === 'feed' ? t('feedSection') : t('mortalitySection')}
                        </div>
                        <div className="mono" style={{ fontSize: 13, marginTop: 2 }}>
                          <strong>
                            {a.enteredValue} {a.unit}
                          </strong>{' '}
                          {t('anomalyVsAvg')}{' '}
                          <strong>
                            {a.recentAverage} {a.unit}
                          </strong>
                          {a.multiplier > 0 ? ` (${a.multiplier}×)` : ''}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      setAnomalyWarnings([]);
                      setPendingSubmitInput(null);
                    }}
                  >
                    {t('anomalyGoBack')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-tonal"
                    onClick={async () => {
                      const toSave = pendingSubmitInput;
                      setAnomalyWarnings([]);
                      setPendingSubmitInput(null);
                      await executeSave(toSave);
                    }}
                  >
                    {t('anomalySaveAnyway')}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* FULL-SCREEN DUOLINGO-STYLE FLAPPING HEN CELEBRATION */}
      {celebrationStreak && (
        <HenStreakOverlay
          open={Boolean(celebrationStreak)}
          streak={celebrationStreak}
          onClose={() => setCelebrationStreak(null)}
        />
      )}
    </div>
  );
};
