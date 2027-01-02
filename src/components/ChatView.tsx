import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  BarChart3,
  Bell,
  BellOff,
  BookOpen,
  CalendarDays,
  ClipboardEdit,
  GitCompare,
  Layers,
  Link2,
  Maximize2,
  MessageCircle,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { getTodayIso } from '../lib/calculations';
import { getNotificationPermissionStatus, type PushPermissionResult } from '../lib/messaging';
import { useFarmStore } from '../lib/store';
import type {
  ChatAttachment,
  ChatAttachmentType,
  ChatChartKind,
  ChatMessage,
} from '../types';

function formatTimeShort(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return iso.slice(11, 16);
  }
}

function getDatePart(iso: string): string {
  return iso.slice(0, 10);
}

const CHART_KINDS: Array<{ id: ChatChartKind; labelEn: string; labelUr: string }> = [
  { id: 'feed', labelEn: 'Daily & Cumulative Feed Chart', labelUr: 'فیڈ چارٹ' },
  { id: 'mortality', labelEn: 'Daily & Cumulative Mortality Chart', labelUr: 'اموات چارٹ' },
  { id: 'survival', labelEn: 'Flock Survival Pulse', labelUr: 'فلاک بقا کی شرح' },
  { id: 'feedPerBird', labelEn: 'Feed / Bird (kg)', labelUr: 'فی پرندہ فیڈ (کلو)' },
  { id: 'cumMortalityPct', labelEn: 'Cum. Mortality (%)', labelUr: 'کل اموات (%)' },
  { id: 'dailyFeed', labelEn: 'Daily Feed (Bags)', labelUr: 'روزانہ فیڈ (بوریاں)' },
  { id: 'cumFeed', labelEn: 'Cum. Feed (Bags)', labelUr: 'کل فیڈ (بوریاں)' },
];

export const ChatView: React.FC = () => {
  const {
    currentUser,
    flocks,
    logs,
    messages,
    users,
    language,
    t,
    sendMessage,
    deleteMessage,
    markChatRead,
    pendingChatAttachment,
    setPendingChatAttachment,
    setOpenReference,
    enablePushNotifications,
    getComputedLogs,
    getFlockSummary,
  } = useFarmStore();

  const resolveSenderRole = (m: ChatMessage): 'Manager' | 'Supervisor' | 'Undefined' => {
    if (m.senderRole) return m.senderRole;
    const found = users.find((u) => u.uid === m.senderUid);
    return found?.role ?? 'Undefined';
  };

  const getRoleLabel = (role: 'Manager' | 'Supervisor' | 'Undefined') =>
    role === 'Manager'
      ? t('roleManager')
      : role === 'Supervisor'
      ? t('roleSupervisor')
      : t('roleUndefined');

  const getRoleBadgeClass = (role: 'Manager' | 'Supervisor' | 'Undefined') =>
    role === 'Manager'
      ? 'role-badge role-badge-manager'
      : role === 'Supervisor'
      ? 'role-badge role-badge-supervisor'
      : 'role-badge role-badge-undefined';

  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [sending, setSending] = useState(false);

  // Push notification UI state
  const [pushState, setPushState] = useState<PushPermissionResult | 'default'>(() =>
    getNotificationPermissionStatus()
  );
  const [enablingPush, setEnablingPush] = useState(false);

  // Scroll tracking
  const feedRef = useRef<HTMLDivElement | null>(null);
  const [isScrolledUp, setIsScrolledUp] = useState(false);

  // Reference Picker modal state
  const [showPicker, setShowPicker] = useState(false);
  const [pickerType, setPickerType] = useState<ChatAttachmentType | null>(null);
  const [pickerFlockId, setPickerFlockId] = useState<string>(flocks[0]?.id ?? '');
  const [pickerLogId, setPickerLogId] = useState<string>('');
  const [pickerChartKind, setPickerChartKind] = useState<ChatChartKind>('feed');
  const [pickerDate, setPickerDate] = useState<string>(getTodayIso());
  const [pickerCompareIds, setPickerCompareIds] = useState<string[]>(() =>
    flocks.slice(0, 2).map((f) => f.id)
  );

  // Auto-load pendingChatAttachment from "Discuss in chat" entry points
  useEffect(() => {
    if (pendingChatAttachment) {
      setAttachment(pendingChatAttachment);
      setPendingChatAttachment(null);
    }
  }, [pendingChatAttachment, setPendingChatAttachment]);

  // Mark chat read while visible
  useEffect(() => {
    markChatRead();
  }, [messages.length, markChatRead]);

  // Auto-scroll to bottom when new messages arrive if near bottom
  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    if (!isScrolledUp) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, isScrolledUp]);

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsScrolledUp(distFromBottom > 120);
  };

  const scrollToLatest = () => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setIsScrolledUp(false);
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if ((!text.trim() && !attachment) || sending) return;
    setSending(true);
    try {
      await sendMessage(text.trim(), attachment);
      setText('');
      setAttachment(null);
      setIsScrolledUp(false);
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleEnablePush = async () => {
    setEnablingPush(true);
    try {
      const res = await enablePushNotifications();
      setPushState(res);
    } finally {
      setEnablingPush(false);
    }
  };

  const openPicker = () => {
    setPickerType(null);
    setPickerFlockId(flocks[0]?.id ?? '');
    setPickerLogId('');
    setPickerChartKind('feed');
    setPickerDate(getTodayIso());
    setPickerCompareIds(flocks.slice(0, 2).map((f) => f.id));
    setShowPicker(true);
  };

  const pickerFlockLogs = useMemo(
    () => (pickerFlockId ? [...getComputedLogs(pickerFlockId)].reverse() : []),
    [pickerFlockId, getComputedLogs]
  );

  const confirmPickerSelection = () => {
    if (!pickerType) return;
    const flock = flocks.find((f) => f.id === pickerFlockId);

    if (pickerType === 'log') {
      const targetLog =
        pickerFlockLogs.find((l) => l.id === pickerLogId) ?? pickerFlockLogs[0];
      if (!flock || !targetLog) return;
      setAttachment({
        type: 'log',
        flockId: flock.id,
        logId: targetLog.id,
        date: targetLog.date,
        label: `${flock.flockNumber} · Day ${targetLog.flockAgeDay} (${targetLog.date})`,
      });
    } else if (pickerType === 'flock') {
      if (!flock) return;
      setAttachment({
        type: 'flock',
        flockId: flock.id,
        label: `${flock.flockNumber} · ${flock.shedName}`,
      });
    } else if (pickerType === 'chart') {
      if (!flock) return;
      const ck = CHART_KINDS.find((c) => c.id === pickerChartKind);
      const ckLabel = language === 'ur' ? ck?.labelUr : ck?.labelEn;
      setAttachment({
        type: 'chart',
        flockId: flock.id,
        chartKind: pickerChartKind,
        label: `${flock.flockNumber} · ${ckLabel ?? pickerChartKind}`,
      });
    } else if (pickerType === 'comparison') {
      const ids = pickerCompareIds.length > 0 ? pickerCompareIds : flocks.slice(0, 2).map((f) => f.id);
      const names = ids
        .map((id) => flocks.find((f) => f.id === id)?.flockNumber ?? id)
        .join(' vs ');
      setAttachment({
        type: 'comparison',
        flockIds: ids,
        chartKind: pickerChartKind,
        label: `Compare: ${names}`,
      });
    } else if (pickerType === 'day') {
      setAttachment({
        type: 'day',
        date: pickerDate,
        label: `Calendar · ${pickerDate}`,
      });
    } else if (pickerType === 'register') {
      if (!flock) return;
      setAttachment({
        type: 'register',
        flockId: flock.id,
        label: `${flock.flockNumber} · ${t('tabRegister')}`,
      });
    }

    setShowPicker(false);
  };

  const renderAttachmentIcon = (type: ChatAttachmentType) => {
    switch (type) {
      case 'log':
        return <ClipboardEdit size={15} />;
      case 'flock':
        return <Layers size={15} />;
      case 'chart':
        return <BarChart3 size={15} />;
      case 'comparison':
        return <GitCompare size={15} />;
      case 'day':
        return <CalendarDays size={15} />;
      case 'register':
        return <BookOpen size={15} />;
    }
  };

  const getAttachmentMiniSummary = (att: ChatAttachment): string => {
    if (att.type === 'log' && att.flockId) {
      const computed = getComputedLogs(att.flockId);
      const row =
        computed.find((l) => l.id === att.logId) ??
        computed.find((l) => l.date === att.date);
      if (!row) return t('chatDeletedItem');
      return `Feed ${row.dailyFeedBags} ${t('bagsShort')} (${row.dailyFeedKg} ${t('kgShort')}) · Mort ${row.dailyMortality24h}`;
    }
    if ((att.type === 'flock' || att.type === 'register' || att.type === 'chart') && att.flockId) {
      const sum = getFlockSummary(att.flockId);
      if (!sum) return t('chatDeletedItem');
      return `Day ${sum.currentAgeDay} · Feed ${sum.cumulativeFeedBags} ${t('bagsShort')} · Mort ${sum.cumulativeMortality} (${sum.cumulativeMortalityPct}%)`;
    }
    if (att.type === 'day' && att.date) {
      const count = logs.filter((l) => l.date === att.date && l.entryStatus !== 'rejected').length;
      return `${count} ${count === 1 ? 'log' : 'logs'}`;
    }
    if (att.type === 'comparison' && att.flockIds) {
      return `${att.flockIds.length} flocks`;
    }
    return '';
  };

  const todayIso = getTodayIso();

  // Group messages with day separators
  const feedItems = useMemo(() => {
    const out: Array<{ kind: 'day'; date: string } | { kind: 'msg'; msg: ChatMessage }> = [];
    let lastDate = '';
    for (const m of messages) {
      const d = getDatePart(m.createdAt);
      if (d !== lastDate) {
        out.push({ kind: 'day', date: d });
        lastDate = d;
      }
      out.push({ kind: 'msg', msg: m });
    }
    return out;
  }, [messages]);

  return (
    <div className="view-enter chat-shell">
      {/* Compact Deep-Forest Chat Hero + Push Notifications Pill */}
      <section className="hero-banner" style={{ marginBottom: 14, padding: '16px 20px' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <MessageCircle size={22} style={{ color: 'var(--forest-mint)' }} />
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>{t('chatTitle')}</h2>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.82)' }}>
                {t('chatSubtitle')}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {pushState === 'granted' ? (
              <span className="hero-pill hero-pill-mint">
                <Bell size={13} />
                <span>{t('chatNotificationsEnabled')}</span>
              </span>
            ) : pushState === 'denied' ? (
              <span className="hero-pill">
                <BellOff size={13} />
                <span>{t('chatNotificationsDenied')}</span>
              </span>
            ) : pushState === 'unsupported' ? (
              <span className="hero-pill">
                <BellOff size={13} />
                <span>{t('chatNotificationsUnsupported')}</span>
              </span>
            ) : (
              <button
                type="button"
                className="hero-pill hero-pill-amber"
                onClick={() => void handleEnablePush()}
                disabled={enablingPush}
              >
                <Bell size={13} />
                <span>
                  {pushState === 'no-vapid'
                    ? t('chatNotificationsNoVapid')
                    : t('chatEnableNotifications')}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Scrollable Message Feed */}
      <div className="chat-feed-wrap">
        <div
          ref={feedRef}
          className="chat-feed"
          onScroll={handleFeedScroll}
          aria-live="polite"
        >
          {feedItems.length === 0 ? (
            <div className="chat-empty">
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
                <MessageCircle size={24} />
              </span>
              <h3 style={{ margin: '10px 0 4px', fontSize: 17, fontWeight: 700 }}>
                {t('chatEmptyTitle')}
              </h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)', maxWidth: 360 }}>
                {t('chatEmptyBody')}
              </p>
            </div>
          ) : (
            feedItems.map((item, idx) => {
              if (item.kind === 'day') {
                return (
                  <div key={`day-${item.date}-${idx}`} className="chat-day-sep mono">
                    <span>{item.date === todayIso ? t('calendarTodayBtn') : item.date}</span>
                  </div>
                );
              }

              const m = item.msg;
              const isMine = currentUser?.uid === m.senderUid;
              const canDelete = isMine || currentUser?.role === 'Manager';
              const senderRole = resolveSenderRole(m);
              const initials = (m.senderName || 'U').trim().charAt(0).toUpperCase();

              return (
                <div
                  key={m.id}
                  className={`chat-row ${isMine ? 'chat-row-mine' : ''}`}
                >
                  {!isMine && (
                    <span className="user-avatar chat-msg-avatar" aria-hidden="true">
                      {initials}
                    </span>
                  )}

                  <div className={`chat-bubble ${isMine ? 'chat-bubble-mine' : ''}`}>
                    <div className="chat-bubble-meta">
                      <span className="chat-sender">{m.senderName}</span>
                      <span className={getRoleBadgeClass(senderRole)}>
                        {getRoleLabel(senderRole)}
                      </span>
                      <span className="chat-time mono">{formatTimeShort(m.createdAt)}</span>
                      {canDelete && (
                        <button
                          type="button"
                          className="chat-del-btn"
                          onClick={() => void deleteMessage(m.id)}
                          title={t('chatDeleteMessage')}
                          aria-label={t('chatDeleteMessage')}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>

                    {m.attachment && (
                      <button
                        type="button"
                        className={`chat-ref-card ${isMine ? 'chat-ref-card-mine' : ''}`}
                        onClick={() =>
                          setOpenReference(m.attachment!, {
                            linkedByName: m.senderName,
                            messageId: m.id,
                          })
                        }
                      >
                        <div className="chat-ref-top">
                          <span className="chat-ref-icon">
                            {renderAttachmentIcon(m.attachment.type)}
                          </span>
                          <div style={{ minWidth: 0, flex: 1, textAlign: 'start' }}>
                            <div className="chat-ref-label">{m.attachment.label}</div>
                            <div className="chat-ref-sub mono">
                              {getAttachmentMiniSummary(m.attachment)}
                            </div>
                          </div>
                          <span className="chat-ref-open">
                            <Maximize2 size={12} />
                            <span>{t('chatOpenFullscreen')}</span>
                          </span>
                        </div>
                      </button>
                    )}

                    {m.text && (
                      <div className="chat-text" dir="auto">
                        {m.text}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {isScrolledUp && (
          <button
            type="button"
            className="btn btn-sm btn-primary chat-jump-pill"
            onClick={scrollToLatest}
          >
            <ArrowDown size={14} />
            <span>{t('chatJumpLatest')}</span>
          </button>
        )}
      </div>

      {/* Sticky Composer */}
      <form className="chat-composer" onSubmit={handleSend}>
        {attachment && (
          <div className="chat-attached-chip">
            <span className="chat-ref-icon">{renderAttachmentIcon(attachment.type)}</span>
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              <strong>{t('chatReferringTo')}:</strong> {attachment.label}
            </span>
            <button
              type="button"
              className="modal-close-btn"
              style={{ width: 26, height: 26 }}
              onClick={() => setAttachment(null)}
              aria-label={t('cancel')}
            >
              <X size={14} />
            </button>
          </div>
        )}

        <div className="chat-composer-row">
          <button
            type="button"
            className="btn btn-sm btn-tonal"
            onClick={openPicker}
            title={t('chatLinkBtn')}
            aria-label={t('chatLinkBtn')}
            style={{ minHeight: 44 }}
          >
            <Link2 size={16} />
            <span>{t('chatLinkBtn')}</span>
          </button>

          <textarea
            id="chat-composer-input"
            className="chat-input"
            dir="auto"
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t('chatPlaceholder')}
          />

          <button
            type="submit"
            className="btn btn-sm btn-primary"
            disabled={sending || (!text.trim() && !attachment)}
            style={{ minHeight: 44, paddingInline: 18 }}
          >
            <Send size={15} />
            <span>{t('chatSend')}</span>
          </button>
        </div>
      </form>

      {/* PORTALED STEP-BASED REFERENCE PICKER MODAL */}
      {showPicker &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="modal-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chat-picker-title"
          >
            <div className="modal-box">
              <div className="modal-head">
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 16 }}
                  id="chat-picker-title"
                >
                  <Link2 size={17} style={{ color: 'var(--forest)' }} />
                  <span>{t('chatLinkPickerTitle')}</span>
                </div>
                <button
                  type="button"
                  className="modal-close-btn"
                  onClick={() => setShowPicker(false)}
                  aria-label={t('cancel')}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Step 1: Choose Reference Type */}
                <div className="chip-row">
                  {(
                    [
                      { id: 'log', label: t('chatLinkTypeLog'), icon: <ClipboardEdit size={14} /> },
                      { id: 'flock', label: t('chatLinkTypeFlock'), icon: <Layers size={14} /> },
                      { id: 'chart', label: t('chatLinkTypeChart'), icon: <BarChart3 size={14} /> },
                      { id: 'comparison', label: t('chatLinkTypeComparison'), icon: <GitCompare size={14} /> },
                      { id: 'day', label: t('chatLinkTypeDay'), icon: <CalendarDays size={14} /> },
                      { id: 'register', label: t('chatLinkTypeRegister'), icon: <BookOpen size={14} /> },
                    ] as Array<{ id: ChatAttachmentType; label: string; icon: React.ReactNode }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`chip-btn ${pickerType === opt.id ? 'chip-btn-active' : ''}`}
                      onClick={() => setPickerType(opt.id)}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>

                {/* Step 2: Specific Target Picker */}
                {pickerType &&
                  (pickerType === 'log' ||
                    pickerType === 'flock' ||
                    pickerType === 'chart' ||
                    pickerType === 'register') && (
                    <div className="field">
                      <label className="field-label">{t('selectFlock')}</label>
                      <select
                        className="field-select"
                        value={pickerFlockId}
                        onChange={(e) => {
                          setPickerFlockId(e.target.value);
                          setPickerLogId('');
                        }}
                      >
                        {flocks.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.flockNumber} · {f.shedName}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                {pickerType === 'log' && (
                  <div className="field">
                    <label className="field-label">{t('logDate')}</label>
                    <select
                      className="field-select mono"
                      value={pickerLogId || pickerFlockLogs[0]?.id || ''}
                      onChange={(e) => setPickerLogId(e.target.value)}
                    >
                      {pickerFlockLogs.length === 0 ? (
                        <option value="">{t('noLogsYet')}</option>
                      ) : (
                        pickerFlockLogs.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.date} (Day {l.flockAgeDay}) — Feed {l.dailyFeedBags}b · Mort {l.dailyMortality24h}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                )}

                {(pickerType === 'chart' || pickerType === 'comparison') && (
                  <div className="field">
                    <label className="field-label">{t('chatLinkTypeChart')}</label>
                    <select
                      className="field-select"
                      value={pickerChartKind}
                      onChange={(e) => setPickerChartKind(e.target.value as ChatChartKind)}
                    >
                      {CHART_KINDS.map((ck) => (
                        <option key={ck.id} value={ck.id}>
                          {language === 'ur' ? ck.labelUr : ck.labelEn}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {pickerType === 'comparison' && (
                  <div className="field">
                    <label className="field-label">{t('selectFlocksToCompare')}</label>
                    <div className="chip-row">
                      {flocks.map((f) => {
                        const checked = pickerCompareIds.includes(f.id);
                        return (
                          <button
                            key={f.id}
                            type="button"
                            className={`chip-btn ${checked ? 'chip-btn-active' : ''}`}
                            onClick={() =>
                              setPickerCompareIds((prev) =>
                                prev.includes(f.id)
                                  ? prev.filter((id) => id !== f.id)
                                  : [...prev, f.id]
                              )
                            }
                          >
                            {f.flockNumber}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {pickerType === 'day' && (
                  <div className="field">
                    <label className="field-label">{t('colDate')}</label>
                    <input
                      type="date"
                      className="field-input mono"
                      value={pickerDate}
                      onChange={(e) => setPickerDate(e.target.value)}
                    />
                  </div>
                )}

                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowPicker(false)}
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={
                      !pickerType ||
                      (pickerType === 'log' && pickerFlockLogs.length === 0) ||
                      ((pickerType === 'flock' ||
                        pickerType === 'chart' ||
                        pickerType === 'register') &&
                        !pickerFlockId)
                    }
                    onClick={confirmPickerSelection}
                  >
                    <Link2 size={14} />
                    <span>{t('chatLinkBtn')}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
