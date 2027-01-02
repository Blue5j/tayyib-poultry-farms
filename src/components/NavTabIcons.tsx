import React from 'react';

interface PulseIconProps {
  triggerKey: number;
}

/**
 * 1. Daily Log — Clipboard + Writing Pen
 * On click/activate, the pen glides across the clipboard writing 2 ink strokes.
 */
export const DailyLogIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="nav-svg"
      overflow="visible"
      aria-hidden="true"
    >
      {/* Clipboard body */}
      <path d="M9 4H6.5A2.5 2.5 0 0 0 4 6.5v12A2.5 2.5 0 0 0 6.5 21h9a2.5 2.5 0 0 0 2.5-2.5V14" />
      <path d="M18 8V6.5A2.5 2.5 0 0 0 15.5 4H14" />
      {/* Top metal clip */}
      <rect x="8.5" y="2.5" width="6" height="3" rx="1" />

      {/* Ink lines that draw on click */}
      <g key={`lines-${triggerKey}`}>
        <line
          x1="7.5"
          y1="10.5"
          x2="13.5"
          y2="10.5"
          className={anim ? 'nav-ink-line-1' : ''}
        />
        <line
          x1="7.5"
          y1="14.5"
          x2="12"
          y2="14.5"
          className={anim ? 'nav-ink-line-2' : ''}
        />
      </g>

      {/* Quirky writing pen */}
      <g
        key={`pen-${triggerKey}`}
        className={anim ? 'nav-pen-write' : ''}
        style={{ transformOrigin: '16px 13px' }}
      >
        <path d="M14.2 13.8L19.6 8.4a1.4 1.4 0 0 1 2 2l-5.4 5.4-2.8.8.8-2.8Z" />
      </g>
    </svg>
  );
};

/**
 * 2. Calendar — Page-Flipping Calendar
 * On click/activate, the front page peels/flips up and over revealing a fresh page.
 */
export const CalendarIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="nav-svg"
      overflow="visible"
      aria-hidden="true"
    >
      {/* Calendar frame */}
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      {/* Top binder rings */}
      <line x1="8" y1="2.8" x2="8" y2="6.6" />
      <line x1="16" y1="2.8" x2="16" y2="6.6" />
      {/* Header divider */}
      <line x1="3.5" y1="9.5" x2="20.5" y2="9.5" />

      {/* Fresh page dots underneath */}
      <circle cx="8.5" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="13.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="17" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none" />

      {/* Flippable front page layer */}
      <g
        key={`cal-${triggerKey}`}
        className={anim ? 'nav-cal-flip' : 'nav-cal-rest'}
        style={{ transformOrigin: '12px 9.5px' }}
      >
        <path
          d="M5.2 10.4h13.6v8.2a1.2 1.2 0 0 1-1.2 1.2H6.4a1.2 1.2 0 0 1-1.2-1.2v-8.2Z"
          fill="currentColor"
          fillOpacity="0.14"
          stroke="none"
        />
        <line x1="8" y1="14.5" x2="16" y2="14.5" strokeWidth="1.5" />
      </g>
    </svg>
  );
};

/**
 * 3. Register — Closed Book -> Opens & STAYS Open While Active, Closes When Leaving
 * State-driven smooth CSS transition on .nav-book.is-open
 */
export const RegisterBookIcon: React.FC<{ isOpen: boolean }> = ({ isOpen }) => {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`nav-svg nav-book ${isOpen ? 'is-open' : ''}`}
      overflow="visible"
      aria-hidden="true"
    >
      {/* Closed ledger book layer */}
      <g className="nav-book-closed">
        <path d="M6 4.5A2 2 0 0 1 8 2.5h10.5v19H8a2 2 0 0 1-2-2v-15Z" />
        <line x1="9" y1="2.5" x2="9" y2="21.5" />
        <line x1="12" y1="8" x2="15.8" y2="8" />
        <line x1="12" y1="11.5" x2="15.8" y2="11.5" />
        {/* Bookmark tab */}
        <path d="M13 21.5v-3.5l1.5 1.2L16 18v3.5" strokeWidth="1.5" />
      </g>

      {/* Open two-page ledger book layer */}
      <g className="nav-book-open">
        {/* Left page */}
        <path d="M12 6.5c-1.8-1.4-4.6-1.8-8.5-1.5v13.5c3.9-.3 6.7.1 8.5 1.5" />
        {/* Right page */}
        <path d="M12 6.5c1.8-1.4 4.6-1.8 8.5-1.5v13.5c-3.9-.3-6.7.1-8.5 1.5" />
        {/* Center spine */}
        <line x1="12" y1="6.5" x2="12" y2="20" />
        {/* Ruled ledger lines on open pages */}
        <line x1="6" y1="9.8" x2="9.5" y2="9.8" strokeWidth="1.5" />
        <line x1="6" y1="13.2" x2="9.5" y2="13.2" strokeWidth="1.5" />
        <line x1="14.5" y1="9.8" x2="18" y2="9.8" strokeWidth="1.5" />
        <line x1="14.5" y1="13.2" x2="18" y2="13.2" strokeWidth="1.5" />
      </g>
    </svg>
  );
};

/**
 * 4. Charts — Dancing Bar Graph
 * 4 bars bounce in a staggered spring wave on click/activate.
 */
export const ChartsBarIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="nav-svg"
      overflow="visible"
      aria-hidden="true"
    >
      {/* Baseline */}
      <line x1="3" y1="20" x2="21" y2="20" strokeWidth="1.9" />
      {/* 4 dancing bars */}
      <g key={`bars-${triggerKey}`}>
        <line
          x1="6"
          y1="19.5"
          x2="6"
          y2="12.5"
          className={anim ? 'nav-bar nav-bar-1' : 'nav-bar'}
        />
        <line
          x1="10"
          y1="19.5"
          x2="10"
          y2="7.5"
          className={anim ? 'nav-bar nav-bar-2' : 'nav-bar'}
        />
        <line
          x1="14"
          y1="19.5"
          x2="14"
          y2="10.5"
          className={anim ? 'nav-bar nav-bar-3' : 'nav-bar'}
        />
        <line
          x1="18"
          y1="19.5"
          x2="18"
          y2="5"
          className={anim ? 'nav-bar nav-bar-4' : 'nav-bar'}
        />
      </g>
    </svg>
  );
};

/**
 * 5. Chat — Typing Speech Bubble
 * Rounded bubble pops + 3 dots ripple in a quirky staggered typing bounce.
 */
export const ChatBubbleIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="nav-svg"
      overflow="visible"
      aria-hidden="true"
    >
      <g
        key={`chat-${triggerKey}`}
        className={anim ? 'nav-bubble-pop' : ''}
        style={{ transformOrigin: '12px 12px' }}
      >
        <path d="M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19.5l1.5-4.3A7.5 7.5 0 1 1 20 11.5Z" />
        <circle
          cx="9.2"
          cy="11.5"
          r="1.15"
          fill="currentColor"
          stroke="none"
          className={anim ? 'nav-chat-dot nav-chat-dot-1' : ''}
        />
        <circle
          cx="12.5"
          cy="11.5"
          r="1.15"
          fill="currentColor"
          stroke="none"
          className={anim ? 'nav-chat-dot nav-chat-dot-2' : ''}
        />
        <circle
          cx="15.8"
          cy="11.5"
          r="1.15"
          fill="currentColor"
          stroke="none"
          className={anim ? 'nav-chat-dot nav-chat-dot-3' : ''}
        />
      </g>
    </svg>
  );
};

const LOCK_SPARKS = [
  { tx: '-13px', ty: '-12px', color: '#F59E0B', delay: '0ms' },
  { tx: '13px', ty: '-13px', color: '#34D399', delay: '30ms' },
  { tx: '0px', ty: '-16px', color: '#FDE047', delay: '15ms' },
  { tx: '-15px', ty: '2px', color: '#10B981', delay: '45ms' },
  { tx: '15px', ty: '2px', color: '#FB923C', delay: '35ms' },
  { tx: '7px', ty: '-15px', color: '#A7F3D0', delay: '55ms' },
];

/**
 * 6. Admin — Closed Padlock -> Unlocks with Elastic BOING + Sparks When Entering Admin Mode!
 * Rattles quirks when clicked while locked; stays unlocked while isAdminMode is true.
 */
export const AdminLockIcon: React.FC<{
  isUnlocked: boolean;
  rattleKey: number;
  unlockBurstKey: number;
}> = ({ isUnlocked, rattleKey, unlockBurstKey }) => {
  return (
    <span className="nav-lock-wrap" aria-hidden="true">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`nav-svg nav-lock ${isUnlocked ? 'is-unlocked' : ''}`}
        overflow="visible"
      >
        <g
          key={isUnlocked ? `boing-${unlockBurstKey}` : `rattle-${rattleKey}`}
          className={
            isUnlocked && unlockBurstKey > 0
              ? 'nav-lock-boing'
              : !isUnlocked && rattleKey > 0
              ? 'nav-lock-rattle'
              : ''
          }
          style={{ transformOrigin: '12px 15px' }}
        >
          {/* Shackle (springs UP & swings open when .is-unlocked) */}
          <path
            d="M8.5 11V7.8a3.5 3.5 0 0 1 7 0V11"
            className="nav-lock-shackle"
          />
          {/* Padlock body */}
          <rect x="5.5" y="11" width="13" height="9.5" rx="2.5" />
          {/* Keyhole */}
          <circle cx="12" cy="15.2" r="1.15" fill="currentColor" stroke="none" />
          <line x1="12" y1="16.3" x2="12" y2="17.8" strokeWidth="1.6" />
        </g>
      </svg>

      {/* Joyful golden/emerald sparks bursting outward on unlock */}
      {isUnlocked && unlockBurstKey > 0 && (
        <span key={`sparks-${unlockBurstKey}`} className="nav-lock-sparks">
          {LOCK_SPARKS.map((s, idx) => (
            <span
              key={idx}
              className="nav-lock-spark"
              style={
                {
                  backgroundColor: s.color,
                  animationDelay: s.delay,
                  '--tx': s.tx,
                  '--ty': s.ty,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}
    </span>
  );
};
