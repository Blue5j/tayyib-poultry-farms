import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, X } from 'lucide-react';
import {
  getUnseenReleases,
  markCurrentVersionSeen,
  type ReleaseNote,
} from '../lib/changelog';
import { useFarmStore } from '../lib/store';

export const UpdatesBoard: React.FC = () => {
  const { language, t } = useFarmStore();
  const [unseen, setUnseen] = useState<ReleaseNote[]>(() => getUnseenReleases());
  const [open, setOpen] = useState(false);

  const hasUnseen = unseen.length > 0;
  const latest = unseen[0] ?? null;

  const handleDismiss = () => {
    markCurrentVersionSeen();
    setOpen(false);
    setUnseen([]);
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

  if (!hasUnseen || !latest) return null;

  const ctaLabel = language === 'ur' ? 'نئی اپڈیٹ' : "What's New";
  const extraCount = unseen.length > 1 ? ` +${unseen.length - 1}` : '';

  return (
    <>
      {/* Prominent, Colorful, Detailed, Quirky Floating Ringing Bell Pill */}
      {!open && (
        <button
          type="button"
          className="updates-bell-fab no-print"
          onClick={() => setOpen(true)}
          aria-label={t('updatesBellLabel')}
          title={t('updatesBellLabel')}
        >
          <span className="updates-bell-halo" aria-hidden="true" />
          <span className="updates-bell-sheen-clip" aria-hidden="true">
            <span className="updates-bell-sheen" />
          </span>

          <span className="updates-bell-icon-stage" aria-hidden="true">
            <svg
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              className="updates-bell-svg"
              overflow="visible"
            >
              <path
                d="M5.5 11.5C3.2 14.2 3 18.2 4.8 21.2"
                stroke="#FDE68A"
                strokeWidth="2.1"
                strokeLinecap="round"
                className="updates-bell-wave"
              />
              <path
                d="M2.2 13.4C0.5 15.6 0.4 18.8 1.8 21.2"
                stroke="#34D399"
                strokeWidth="1.9"
                strokeLinecap="round"
                className="updates-bell-wave updates-bell-wave-2"
              />
              <path
                d="M30.5 11.5C32.8 14.2 33 18.2 31.2 21.2"
                stroke="#FDE68A"
                strokeWidth="2.1"
                strokeLinecap="round"
                className="updates-bell-wave"
              />
              <path
                d="M33.8 13.4C35.5 15.6 35.6 18.8 34.2 21.2"
                stroke="#34D399"
                strokeWidth="1.9"
                strokeLinecap="round"
                className="updates-bell-wave updates-bell-wave-2"
              />
              <path
                d="M7 5L7.8 7L9.8 7.8L7.8 8.6L7 10.6L6.2 8.6L4.2 7.8L6.2 7Z"
                fill="#FDE047"
                className="updates-bell-spark updates-bell-spark-1"
              />
              <path
                d="M29 4.5L29.8 6.5L31.8 7.3L29.8 8.1L29 10.1L28.2 8.1L26.2 7.3L28.2 6.5Z"
                fill="#34D399"
                className="updates-bell-spark updates-bell-spark-2"
              />
              <circle
                cx="32"
                cy="25"
                r="1.9"
                fill="#FB7185"
                className="updates-bell-spark updates-bell-spark-3"
              />
              <circle
                cx="4.5"
                cy="25.5"
                r="1.7"
                fill="#FBBF24"
                className="updates-bell-spark updates-bell-spark-4"
              />
              <g className="updates-bell-clapper" style={{ transformOrigin: '18px 18px' }}>
                <circle
                  cx="18"
                  cy="27.2"
                  r="3.2"
                  fill="#F59E0B"
                  stroke="#92400E"
                  strokeWidth="1.8"
                />
                <circle cx="17" cy="26.2" r="0.9" fill="#FEF3C7" />
              </g>
              <circle
                cx="18"
                cy="5.2"
                r="2.1"
                fill="#F59E0B"
                stroke="#92400E"
                strokeWidth="1.8"
              />
              <path
                d="M18 7.2c-5.4 0-8.8 3.8-8.8 9.2v4.8l-2.6 3.6c-.4.5 0 1.2.6 1.2h21.6c.6 0 1-.7.6-1.2l-2.6-3.6v-4.8c0-5.4-3.4-9.2-8.8-9.2Z"
                fill="#FBBF24"
                stroke="#92400E"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M8.6 22.8h18.8l1.6 2.2H7l1.6-2.2Z"
                fill="#F59E0B"
                stroke="none"
              />
              <path
                d="M13 11.4c-1.4 1.4-2.1 3.6-2.1 6.4"
                stroke="#FEF3C7"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path
                d="M14.2 8.2c1.2.8 2.5 1.1 3.8 1.1s2.6-.3 3.8-1.1"
                stroke="#F43F5E"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <circle cx="18" cy="9.2" r="2" fill="#F43F5E" stroke="#9F1239" strokeWidth="1.1" />
            </svg>
          </span>

          <span className="updates-bell-text">{ctaLabel}</span>
          <span className="updates-bell-ver-pill mono">
            <span className="updates-bell-live-dot" aria-hidden="true" />
            <span>
              v{latest.version}
              {extraCount}
            </span>
          </span>
        </button>
      )}

      {/* Big Mid-Screen Stacked Updates Board Modal (all unseen releases >= v1.13.0) */}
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
              <div className="updates-board-head">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span className="badge badge-feed mono" style={{ fontSize: 12 }}>
                      v{latest.version}
                    </span>
                    {unseen.length > 1 && (
                      <span className="badge badge-warn mono" style={{ fontSize: 11 }}>
                        {unseen.length} {language === 'ur' ? 'نئی اپڈیٹس' : 'updates'}
                      </span>
                    )}
                    <Sparkles size={14} style={{ color: 'var(--amber)' }} />
                  </div>
                  <h2
                    id="updates-board-title"
                    style={{ margin: 0, fontSize: 20, fontWeight: 800, color: 'var(--ink)', lineHeight: 1.25 }}
                  >
                    {t('updatesBellLabel')}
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

              <div className="updates-board-body updates-stack">
                {unseen.map((rel, idx) => {
                  const relTitle = language === 'ur' ? rel.titleUr : rel.titleEn;
                  const relSummary = language === 'ur' ? rel.shortSummaryUr : rel.shortSummaryEn;
                  const relBullets = language === 'ur' ? rel.bulletsUr : rel.bulletsEn;
                  return (
                    <section key={rel.version} className="updates-release-block">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <span
                          className={`badge mono ${idx === 0 ? 'badge-feed' : 'badge-neutral'}`}
                          style={{ fontSize: 12 }}
                        >
                          v{rel.version}
                        </span>
                        <span className="mono" style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          {rel.date}
                        </span>
                      </div>
                      <h3 style={{ margin: '0 0 6px', fontSize: 17, fontWeight: 800, color: 'var(--ink)' }}>
                        {relTitle}
                      </h3>
                      <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 500 }}>
                        {relSummary}
                      </p>
                      <ul className="updates-bullet-list">
                        {relBullets.map((b, i) => (
                          <li key={i} className="updates-bullet-item">
                            <span className="updates-bullet-dot" aria-hidden="true" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
