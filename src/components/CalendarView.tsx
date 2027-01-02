import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  MessageCircle,
  Pencil,
  Trophy,
} from 'lucide-react';
import { computeLoggingStreak, getTodayIso } from '../lib/calculations';
import { useFarmStore } from '../lib/store';
import { HenMascot } from './HenStreakOverlay';

interface CalendarViewProps {
  onSelectDateForLog?: (date: string) => void;
}

const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_UR = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];

function formatMonthLabel(year: number, monthIndex: number, lang: 'en' | 'ur'): string {
  const dt = new Date(Date.UTC(year, monthIndex, 1));
  return new Intl.DateTimeFormat(lang === 'ur' ? 'ur-PK' : 'en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ onSelectDateForLog }) => {
  const { currentUser, users, flocks, logs, language, t, discussInChat } = useFarmStore();

  const todayIso = getTodayIso();
  const [todayYear, todayMonth] = todayIso.split('-').map(Number);

  const [viewYear, setViewYear] = useState<number>(todayYear);
  const [viewMonth, setViewMonth] = useState<number>(todayMonth - 1); // 0-indexed
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  const isSupervisor = currentUser?.role === 'Supervisor';
  const supervisors = useMemo(
    () => users.filter((u) => (u.role ?? 'Supervisor') === 'Supervisor'),
    [users]
  );
  const [selectedSupervisorUid, setSelectedSupervisorUid] = useState<string>('all');
  const [hoveredDayIso, setHoveredDayIso] = useState<string | null>(null);

  // Filter logs & streak according to role:
  // - Supervisors see their own logging streak & farm schedule
  // - Managers / Undefined see Supervisors' logs & streaks (All Supervisors or individual Supervisor)
  const supervisorUids = useMemo(
    () => new Set(supervisors.map((s) => s.uid)),
    [supervisors]
  );

  const scopedLogs = useMemo(() => {
    if (isSupervisor) return logs;
    if (selectedSupervisorUid !== 'all') {
      return logs.filter((l) => l.submittedByUid === selectedSupervisorUid);
    }
    if (supervisorUids.size > 0) {
      return logs.filter((l) => supervisorUids.has(l.submittedByUid));
    }
    return logs;
  }, [isSupervisor, logs, selectedSupervisorUid, supervisorUids]);

  const streak = useMemo(
    () =>
      computeLoggingStreak(
        scopedLogs,
        todayIso,
        !isSupervisor && selectedSupervisorUid !== 'all' ? selectedSupervisorUid : undefined
      ),
    [scopedLogs, todayIso, isSupervisor, selectedSupervisorUid]
  );

  const loggedDateSet = useMemo(() => new Set(streak.loggedDates), [streak.loggedDates]);

  // Earliest tracking date (earliest flock placement date, or earliest log date, or today)
  const trackingStartIso = useMemo(() => {
    const candidates: string[] = [];
    for (const f of flocks) {
      if (f.placementDate) candidates.push(f.placementDate);
    }
    for (const d of streak.loggedDates) {
      candidates.push(d);
    }
    if (candidates.length === 0) return todayIso;
    candidates.sort();
    return candidates[0];
  }, [flocks, streak.loggedDates, todayIso]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonth - 1);
    setSelectedDayIso(todayIso);
  };

  // Build calendar grid cells for viewYear / viewMonth
  const calendarCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const cells: Array<{
      iso: string | null;
      day: number | null;
      status: 'logged' | 'missing' | 'future' | 'before' | null;
    }> = [];

    for (let i = 0; i < firstDow; i++) {
      cells.push({ iso: null, day: null, status: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(viewYear, viewMonth, d);
      let status: 'logged' | 'missing' | 'future' | 'before';
      if (loggedDateSet.has(iso)) {
        status = 'logged';
      } else if (iso >= todayIso) {
        // Current day (todayIso) is NEVER red/missing — always grey until logged!
        status = 'future';
      } else if (iso >= trackingStartIso) {
        status = 'missing';
      } else {
        status = 'before';
      }
      cells.push({ iso, day: d, status });
    }
    return cells;
  }, [viewYear, viewMonth, loggedDateSet, todayIso, trackingStartIso]);

  const selectedDayLogs = useMemo(() => {
    if (!selectedDayIso) return [];
    return scopedLogs.filter((l) => l.date === selectedDayIso && l.entryStatus !== 'rejected');
  }, [scopedLogs, selectedDayIso]);

  const weekdays = language === 'ur' ? WEEKDAYS_UR : WEEKDAYS_EN;
  const tierName = language === 'ur' ? streak.tierNameUr : streak.tierNameEn;

  const henMood: 'happy' | 'ecstatic' | 'crestfallen' = streak.isReset
    ? 'crestfallen'
    : streak.tier >= 3
    ? 'ecstatic'
    : 'happy';

  return (
    <div className="view-enter">
      {/* Manager / Non-Supervisor View: Supervisor Switcher Bar */}
      {!isSupervisor && (
        <div
          className="ledger-panel"
          style={{
            padding: '12px 18px',
            marginBottom: 14,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--ink)' }}>
            {t('calendarSupervisorFilter')}:
          </span>
          <div className="chip-row">
            <button
              type="button"
              className={`chip-btn ${selectedSupervisorUid === 'all' ? 'chip-btn-active' : ''}`}
              onClick={() => setSelectedSupervisorUid('all')}
            >
              {t('allSupervisors')}
            </button>
            {supervisors.map((sup) => (
              <button
                key={sup.uid}
                type="button"
                className={`chip-btn ${selectedSupervisorUid === sup.uid ? 'chip-btn-active' : ''}`}
                onClick={() => setSelectedSupervisorUid(sup.uid)}
              >
                {sup.displayName}
              </button>
            ))}
            {supervisors.length === 0 && (
              <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                {t('noSupervisorsYet')}
              </span>
            )}
          </div>
        </div>
      )}

      {/* STREAK HERO CARD — ONLY shown for Supervisor users (removed for Manager/non-Supervisor!) */}
      {isSupervisor && (
        <section
          className={`streak-hero-card ${streak.isReset ? 'streak-hero-reset' : ''}`}
        >
          <div className="streak-hero-left">
            <div className="streak-hero-stage">
              <span className="streak-hero-num mono">{streak.currentStreak}</span>
              <div className="streak-hero-hen">
                <HenMascot
                  mood={henMood}
                  size={96}
                  flapping={!streak.isReset && streak.currentStreak > 0}
                  speedMs={Math.max(200, 380 - streak.tier * 30)}
                />
              </div>
            </div>

            <div>
              {streak.isReset ? (
                <>
                  <span className="badge badge-mort" style={{ marginBottom: 6 }}>
                    {t('streakResetTitle')}
                  </span>
                  <h2 style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 800 }}>
                    0 {t('streakDaysLabel')}
                  </h2>
                  <p style={{ margin: 0, fontSize: 13, opacity: 0.9, maxWidth: 420 }}>
                    {t('streakResetBody')}
                  </p>
                </>
              ) : (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span className="hero-pill hero-pill-mint">
                      {streak.tier >= 3 ? <Trophy size={13} /> : <Flame size={13} />}
                      <span>{tierName}</span>
                    </span>
                    {streak.daysUntilReset !== null && (
                      <span className="hero-pill mono">
                        {streak.daysUntilReset}d {t('daysUntilResetLabel')}
                      </span>
                    )}
                  </div>
                  <h2 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 800 }}>
                    {streak.currentStreak} {t('streakDaysLabel')}
                  </h2>
                  <p style={{ margin: 0, fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>
                    {t('streakKeepGoing')} · {t('bestStreakLabel')}:{' '}
                    <strong className="mono">{streak.bestStreak}</strong>
                  </p>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* INTERACTIVE CALENDAR (TODAY -> INFINITE FUTURE) */}
      <div className="ledger-panel">
        <div className="ledger-panel-header">
          <div>
            <h2 className="ledger-panel-title">
              <CalendarDays size={18} style={{ color: 'var(--forest)' }} />
              <span>{t('calendarTitle')}</span>
            </h2>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
              {t('calendarSubtitle')}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={goPrevMonth}
              aria-label="Previous Month"
            >
              <ChevronLeft size={16} />
            </button>
            <span
              className="mono"
              style={{ fontWeight: 700, fontSize: 15, minWidth: 150, textAlign: 'center' }}
            >
              {formatMonthLabel(viewYear, viewMonth, language)}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={goNextMonth}
              aria-label="Next Month"
            >
              <ChevronRight size={16} />
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={goToday}>
              {t('calendarTodayBtn')}
            </button>
          </div>
        </div>

        <div className="ledger-panel-body">
          {/* Legend */}
          <div className="cal-legend">
            <span className="cal-legend-item">
              <span className="cal-dot cal-dot-logged" />
              <span>{t('legendLogged')}</span>
            </span>
            <span className="cal-legend-item">
              <span className="cal-dot cal-dot-missing" />
              <span>{t('legendMissing')}</span>
            </span>
            <span className="cal-legend-item">
              <span className="cal-dot cal-dot-future" />
              <span>{t('legendFuture')}</span>
            </span>
          </div>

          {/* Weekday Headers */}
          <div className="cal-grid cal-weekdays">
            {weekdays.map((wd) => (
              <div key={wd} className="cal-weekday">
                {wd}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="cal-grid">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso || cell.day === null) {
                return <div key={`empty-${idx}`} className="cal-cell-empty" />;
              }
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDayIso;
              const isNonGreyDay = cell.status === 'logged' || cell.status === 'missing';
              const showSupPopover =
                !isSupervisor &&
                selectedSupervisorUid === 'all' &&
                isNonGreyDay &&
                hoveredDayIso === cell.iso &&
                supervisors.length > 0;

              return (
                <div
                  key={cell.iso}
                  style={{ position: 'relative' }}
                  onMouseEnter={() => {
                    if (!isSupervisor && selectedSupervisorUid === 'all' && isNonGreyDay) {
                      setHoveredDayIso(cell.iso);
                    }
                  }}
                  onMouseLeave={() => {
                    if (hoveredDayIso === cell.iso) setHoveredDayIso(null);
                  }}
                >
                  <button
                    type="button"
                    className={`cal-cell ${isToday ? 'cal-cell-today' : ''} ${
                      isSelected ? 'cal-cell-selected' : ''
                    }`}
                    style={{ width: '100%' }}
                    onFocus={() => {
                      if (!isSupervisor && selectedSupervisorUid === 'all' && isNonGreyDay) {
                        setHoveredDayIso(cell.iso);
                      }
                    }}
                    onBlur={() => {
                      if (hoveredDayIso === cell.iso) setHoveredDayIso(null);
                    }}
                    onClick={() => {
                      if (cell.status === 'missing' && onSelectDateForLog) {
                        onSelectDateForLog(cell.iso!);
                      } else {
                        setSelectedDayIso(cell.iso);
                      }
                    }}
                    title={`${cell.iso}${cell.status ? ` (${cell.status})` : ''}`}
                  >
                    <span className="cal-day-num mono">{cell.day}</span>
                    {cell.status === 'logged' && <span className="cal-dot cal-dot-logged" />}
                    {cell.status === 'missing' && <span className="cal-dot cal-dot-missing" />}
                    {cell.status === 'future' && <span className="cal-dot cal-dot-future" />}
                  </button>

                  {showSupPopover && (
                    <div className="cal-sup-popover" role="tooltip">
                      <div className="cal-sup-popover-title mono">
                        {t('supervisorStatusTitle')} · {cell.iso}
                      </div>
                      <div className="cal-sup-popover-list">
                        {supervisors.map((sup) => {
                          const didLog = logs.some(
                            (l) =>
                              l.date === cell.iso &&
                              l.entryStatus !== 'rejected' &&
                              l.submittedByUid === sup.uid
                          );
                          return (
                            <div key={sup.uid} className="cal-sup-popover-row">
                              <span
                                className={`cal-dot ${didLog ? 'cal-dot-logged' : 'cal-dot-missing'}`}
                              />
                              <span style={{ fontWeight: 600 }}>{sup.displayName}</span>
                              <span
                                style={{
                                  marginInlineStart: 'auto',
                                  fontSize: 11,
                                  color: didLog ? '#059669' : '#dc2626',
                                }}
                              >
                                {didLog ? t('loggedStatus') : t('notLoggedStatus')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Selected Day Quick Summary */}
          {selectedDayIso && (
            <div className="cal-detail-card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  marginBottom: selectedDayLogs.length > 0 ? 10 : 0,
                }}
              >
                <div className="mono" style={{ fontWeight: 700, fontSize: 14 }}>
                  {selectedDayIso}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-tonal"
                    onClick={() =>
                      discussInChat({
                        type: 'day',
                        date: selectedDayIso,
                        label: `Calendar · ${selectedDayIso}`,
                      })
                    }
                  >
                    <MessageCircle size={13} />
                    <span>{t('chatDiscussInChat')}</span>
                  </button>
                  {onSelectDateForLog && selectedDayIso <= todayIso && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onSelectDateForLog(selectedDayIso)}
                    >
                      <Pencil size={13} />
                      <span>{t('tabDailyLog')}</span>
                    </button>
                  )}
                </div>
              </div>

              {selectedDayLogs.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  {selectedDayIso > todayIso ? t('legendFuture') : t('noLogsYet')}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedDayLogs.map((l) => {
                    const f = flocks.find((fl) => fl.id === l.flockId);
                    const totalFeed = l.dayFeedBags + l.nightFeedBags;
                    const totalMort = (l.dayMortality ?? 0) + (l.nightMortality ?? 0);
                    return (
                      <div key={l.id} className="cal-log-item">
                        <div className="mono" style={{ fontWeight: 700 }}>
                          {f?.flockNumber ?? l.flockId} · Feed {totalFeed} {t('bagsShort')} · Mort {totalMort}
                        </div>
                        {l.remarks && (
                          <div dir="auto" style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 2 }}>
                            {l.remarks}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
