import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X } from 'lucide-react';
import {
  getLatestRelease,
  hasUnseenUpdate,
  markCurrentVersionSeen,
} from '../lib/changelog';
import { useFarmStore } from '../lib/store';

export const UpdatesBoard: React.FC = () => {
  const { language, t } = useFarmStore();
  const [hasUnseen, setHasUnseen] = useState<boolean>(() => hasUnseenUpdate());
  const [open, setOpen] = useState(false);

  const release = getLatestRelease();

  const handleDismiss = () => {
    markCurrentVersionSeen();
    setOpen(false);
    setHasUnseen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!hasUnseen && !open) return null;

  const title = language === 'ur' ? release.titleUr : release.titleEn;
  const summary = language === 'ur' ? release.shortSummaryUr : release.shortSummaryEn;
  const bullets = language === 'ur' ? release.bulletsUr : release.bulletsEn;

  return (
    <>
      {/* Floating Persistent Ringing Bell Button (bottom-right) */}
      {hasUnseen && !open && (
        <button
          type="button"
          className="updates-bell-fab no-print"
          onClick={() => setOpen(true)}
          aria-label={t('updatesBellLabel')}
          title={t('updatesBellLabel')}
        >
          <span className="updates-bell-dot" aria-hidden="true" />
          <svg
            width="28"
            height="28"
            viewBox="0 0 32 32"
            fill="none"
            className="updates-bell-svg"
            overflow="visible"
            aria-hidden="true"
          >
            {/* Sound wave arcs */}
            <path
              d="M6.5 9.5C4.5 11.8 4.2 15.2 5.8 18"
              stroke="#FDE047"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="updates-bell-wave"
            />
            <path
              d="M25.5 9.5C27.5 11.8 27.8 15.2 26.2 18"
              stroke="#FDE047"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="updates-bell-wave"
            />
            {/* Bell dome */}
            <path
              d="M16 5.5c-4.5 0-7.5 3.3-7.5 7.8v4.2l-2 2.8h19l-2-2.8v-4.2c0-4.5-3-7.8-7.5-7.8Z"
              fill="#FBBF24"
              stroke="#141916"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {/* Top loop */}
            <circle cx="16" cy="4.2" r="1.5" fill="#F59E0B" stroke="#141916" strokeWidth="1.6" />
            {/* Swinging clapper */}
            <path
              d="M13.3 20.5a2.8 2.8 0 0 0 5.4 0"
              fill="#F59E0B"
              stroke="#141916"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}

      {/* Big Mid-Screen Updates Board Modal (portaled to document.body, 100% full-screen backdrop) */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="modal-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-labelledby="updates-board-title"
            onClick={handleDismiss}
          >
            <div
              className="modal-box updates-board-box"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header: monospace version + expressive title on left, big round pill Cross on right */}
              <div className="updates-board-head">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <span className="badge badge-feed mono" style={{ fontSize: 12 }}>
                      v{release.version}
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                      {release.date}
                    </span>
                    <Sparkles size={14} style={{ color: 'var(--amber)' }} />
                  </div>
                  <h2
                    id="updates-board-title"
                    style={{ margin: 0, fontSize: 21, fontWeight: 800, color: 'var(--ink)', lineHeight: 1.25 }}
                  >
                    {title}
                  </h2>
                </div>

                <button
                  type="button"
                  className="btn btn-pill updates-close-pill"
                  onClick={handleDismiss}
                  aria-label={t('cancel')}
                >
                  <X size={22} />
                </button>
              </div>

              <hr className="updates-board-sep" />

              <div className="updates-board-body">
                <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--ink-secondary)', fontWeight: 500 }}>
                  {summary}
                </p>

                <ul className="updates-bullet-list">
                  {bullets.map((b, i) => (
                    <li key={i} className="updates-bullet-item">
                      <span className="updates-bullet-dot" aria-hidden="true" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
