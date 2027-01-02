import React from 'react';

interface PulseIconProps {
  triggerKey: number;
}

const TapRipple: React.FC<{ triggerKey: number; color: string }> = ({ triggerKey, color }) =>
  triggerKey > 0 ? (
    <span
      key={`rip-${triggerKey}`}
      className="nav-tap-burst"
      style={{ borderColor: color }}
      aria-hidden="true"
    />
  ) : null;

/**
 * 1. Daily Log — Clipboard + Vibrant Amber Pen Writing with Emerald Ink & Sparkles!
 */
export const DailyLogIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  return (
    <span className="nav-icon-stage" aria-hidden="true">
      <TapRipple triggerKey={triggerKey} color="#F59E0B" />
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="nav-svg"
        overflow="visible"
      >
        {/* Clipboard body with happy bounce */}
        <g
          key={`clip-${triggerKey}`}
          className={anim ? 'nav-clip-bounce' : ''}
          style={{ transformOrigin: '12px 15px' }}
        >
          <rect
            x="4"
            y="5"
            width="16"
            height="19"
            rx="3"
            fill="currentColor"
            fillOpacity="0.08"
          />
          {/* Top metal clip */}
          <rect x="8.5" y="2.8" width="7" height="3.6" rx="1.2" fill="#F59E0B" stroke="currentColor" strokeWidth="1.6" />

          {/* Glowing bright emerald ink lines that draw on click */}
          <line
            x1="7.5"
            y1="12"
            x2="16.5"
            y2="12"
            stroke="#10B981"
            strokeWidth="2.4"
            className={anim ? 'nav-ink-line-1' : ''}
          />
          <line
            x1="7.5"
            y1="16.5"
            x2="15"
            y2="16.5"
            stroke="#10B981"
            strokeWidth="2.4"
            className={anim ? 'nav-ink-line-2' : ''}
          />
        </g>

        {/* Bold warm amber pen sweeping across the clipboard */}
        <g
          key={`pen-${triggerKey}`}
          className={anim ? 'nav-pen-write' : ''}
          style={{ transformOrigin: '19px 15px' }}
        >
          <path
            d="M16.5 16.5L23.5 9.5a1.8 1.8 0 0 1 2.6 2.6L19.1 19.1l-3.8 1.2 1.2-3.8Z"
            fill="#F59E0B"
            stroke="#141916"
            strokeWidth="1.6"
          />
          <path d="M15.3 20.3l1.8-.6-1.2-1.2-.6 1.8Z" fill="#141916" stroke="none" />
        </g>

        {/* 2 ink sparkles popping off the pen tip */}
        {anim && (
          <g key={`inksp-${triggerKey}`}>
            <circle cx="15" cy="11" r="1.8" fill="#34D399" stroke="none" className="nav-ink-spark-1" />
            <circle cx="14" cy="16" r="1.6" fill="#FBBF24" stroke="none" className="nav-ink-spark-2" />
          </g>
        )}
      </svg>
    </span>
  );
};

/**
 * 2. Calendar — UNMISTAKABLE Flying Tear-Off Page Flip!
 * Crimson top header + crisp white sheet; on click the front page ("31") curls & flies off
 * top-right while the fresh page ("1") underneath pops up with a juicy spring bounce!
 */
export const CalendarIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  const now = new Date();
  const todayNum = now.getDate();
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  const yesterdayNum = y.getDate();
  return (
    <span className="nav-icon-stage" aria-hidden="true">
      <TapRipple triggerKey={triggerKey} color="#EF4444" />
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="nav-svg"
        overflow="visible"
      >
        {/* Base fresh calendar page underneath (pops up on click!) */}
        <g
          key={`cal-base-${triggerKey}`}
          className={anim ? 'nav-cal-fresh-pop' : ''}
          style={{ transformOrigin: '14px 15px' }}
        >
          {/* White/crisp calendar card */}
          <rect x="3.5" y="5.5" width="21" height="19" rx="3.2" fill="#FFFFFF" stroke="currentColor" />
          {/* Bold crimson header strip */}
          <path
            d="M3.5 8.7A3.2 3.2 0 0 1 6.7 5.5h14.6a3.2 3.2 0 0 1 3.2 3.2v2.3h-21V8.7Z"
            fill="#EF4444"
            stroke="none"
          />
          <line x1="3.5" y1="11" x2="24.5" y2="11" stroke="currentColor" strokeWidth="1.6" />
          {/* Top binder rings */}
          <line x1="9" y1="3" x2="9" y2="7.2" stroke="currentColor" strokeWidth="2.3" />
          <line x1="19" y1="3" x2="19" y2="7.2" stroke="currentColor" strokeWidth="2.3" />
          {/* Fresh revealed date (today's real local day) */}
          <text
            x="14"
            y="20.8"
            textAnchor="middle"
            fill="#0A4D3C"
            stroke="none"
            fontSize="10.5"
            fontWeight="800"
            fontFamily="var(--font-mono)"
          >
            {todayNum}
          </text>
        </g>

        {/* Flying tear-off front page layer (visibly curls, lifts UP & flies off top-right!) */}
        {anim && (
          <g
            key={`cal-fly-${triggerKey}`}
            className="nav-cal-page-fly"
            style={{ transformOrigin: '14px 11px' }}
          >
            <rect
              x="4"
              y="10.5"
              width="20"
              height="13.5"
              rx="2.5"
              fill="#FEF3C7"
              stroke="#D97706"
              strokeWidth="1.6"
            />
            <text
              x="14"
              y="20.5"
              textAnchor="middle"
              fill="#92400E"
              stroke="none"
              fontSize="9.5"
              fontWeight="800"
              fontFamily="var(--font-mono)"
            >
              {yesterdayNum}
            </text>
          </g>
        )}
      </svg>
    </span>
  );
};

/**
 * 3. Register — Dramatic Opening Book with Golden Ribbon Bookmark (Stays Open While Active!)
 */
export const RegisterBookIcon: React.FC<{ isOpen: boolean }> = ({ isOpen }) => {
  return (
    <span className="nav-icon-stage" aria-hidden="true">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`nav-svg nav-book ${isOpen ? 'is-open' : ''}`}
        overflow="visible"
      >
        {/* Closed ledger book with warm golden ribbon bookmark */}
        <g className="nav-book-closed">
          <path
            d="M6.5 4.5A2.5 2.5 0 0 1 9 2h12.5v21H9a2.5 2.5 0 0 1-2.5-2.5v-16Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <line x1="10.5" y1="2.2" x2="10.5" y2="22.8" strokeWidth="2.1" />
          <line x1="13.5" y1="8.5" x2="18.5" y2="8.5" strokeWidth="1.7" />
          <line x1="13.5" y1="12.5" x2="18.5" y2="12.5" strokeWidth="1.7" />
          {/* Golden ribbon bookmark peeking out bottom */}
          <path
            d="M14.5 22.5v4l2-1.4 2 1.4v-4Z"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="1.2"
          />
        </g>

        {/* Dramatic wide-open two-page ledger spread (stays open while active!) */}
        <g className="nav-book-open">
          {/* Left page */}
          <path
            d="M14 6.5c-2.2-1.7-5.6-2.2-10.5-1.8v16c4.9-.4 8.3.1 10.5 1.8"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="currentColor"
          />
          {/* Right page */}
          <path
            d="M14 6.5c2.2-1.7 5.6-2.2 10.5-1.8v16c-4.9-.4-8.3.1-10.5 1.8"
            fill="#FFFFFF"
            fillOpacity="0.92"
            stroke="currentColor"
          />
          {/* Center spine + golden ribbon bookmark */}
          <line x1="14" y1="6.5" x2="14" y2="22.5" stroke="currentColor" strokeWidth="2" />
          <path
            d="M12.6 21.5v4.2l1.4-1.2 1.4 1.2v-4.2Z"
            fill="#F59E0B"
            stroke="#92400E"
            strokeWidth="1.1"
          />
          {/* Crisp ruled lines on both open pages */}
          <line x1="6.2" y1="10.2" x2="11.2" y2="10.2" stroke="#10B981" strokeWidth="1.8" />
          <line x1="6.2" y1="14.2" x2="11.2" y2="14.2" stroke="#0A4D3C" strokeWidth="1.6" />
          <line x1="16.8" y1="10.2" x2="21.8" y2="10.2" stroke="#F59E0B" strokeWidth="1.8" />
          <line x1="16.8" y1="14.2" x2="21.8" y2="14.2" stroke="#0A4D3C" strokeWidth="1.6" />
        </g>
      </svg>
    </span>
  );
};

/**
 * 4. Charts — Wildly Fun Multi-Color Dancing Bars + Golden Star Sparkle!
 */
export const ChartsBarIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  return (
    <span className="nav-icon-stage" aria-hidden="true">
      <TapRipple triggerKey={triggerKey} color="#10B981" />
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="nav-svg"
        overflow="visible"
      >
        {/* Baseline */}
        <line x1="3" y1="23.5" x2="25" y2="23.5" strokeWidth="2.1" />
        {/* 4 thick rounded-top multi-color dancing bars */}
        <g key={`bars-${triggerKey}`}>
          <rect
            x="4.5"
            y="14"
            width="4"
            height="9.5"
            rx="1.6"
            fill="#10B981"
            stroke="none"
            className={anim ? 'nav-bar nav-bar-1' : 'nav-bar'}
          />
          <rect
            x="10"
            y="9"
            width="4"
            height="14.5"
            rx="1.6"
            fill="#F59E0B"
            stroke="none"
            className={anim ? 'nav-bar nav-bar-2' : 'nav-bar'}
          />
          <rect
            x="15.5"
            y="12"
            width="4"
            height="11.5"
            rx="1.6"
            fill="#14B8A6"
            stroke="none"
            className={anim ? 'nav-bar nav-bar-3' : 'nav-bar'}
          />
          <rect
            x="21"
            y="6"
            width="4"
            height="17.5"
            rx="1.6"
            fill="#F97316"
            stroke="none"
            className={anim ? 'nav-bar nav-bar-4' : 'nav-bar'}
          />
          {/* Golden star sparkle popping above the tallest bar */}
          {anim && (
            <path
              d="M23 0.5L23.8 2.6L26 3.4L23.8 4.2L23 6.3L22.2 4.2L20 3.4L22.2 2.6Z"
              fill="#FBBF24"
              stroke="none"
              className="nav-chart-star"
              style={{ transformOrigin: '23px 3.4px' }}
            />
          )}
        </g>
      </svg>
    </span>
  );
};

/**
 * 5. Chat — Bouncy Comic Speech Bubble + Giant Jumping Multi-Tone Typing Dots!
 */
export const ChatBubbleIcon: React.FC<PulseIconProps> = ({ triggerKey }) => {
  const anim = triggerKey > 0;
  return (
    <span className="nav-icon-stage" aria-hidden="true">
      <TapRipple triggerKey={triggerKey} color="#10B981" />
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="nav-svg"
        overflow="visible"
      >
        <g
          key={`chat-${triggerKey}`}
          className={anim ? 'nav-bubble-pop' : ''}
          style={{ transformOrigin: '14px 14px' }}
        >
          <path
            d="M24 13.5a9.5 9.5 0 0 1-14.2 8.2L4 23.5l1.9-5.4A9.5 9.5 0 1 1 24 13.5Z"
            fill="currentColor"
            fillOpacity="0.1"
          />
          <circle
            cx="10.2"
            cy="13.8"
            r="1.75"
            fill="#F59E0B"
            stroke="none"
            className={anim ? 'nav-chat-dot nav-chat-dot-1' : ''}
          />
          <circle
            cx="14.5"
            cy="13.8"
            r="1.75"
            fill="#10B981"
            stroke="none"
            className={anim ? 'nav-chat-dot nav-chat-dot-2' : ''}
          />
          <circle
            cx="18.8"
            cy="13.8"
            r="1.75"
            fill="#F97316"
            stroke="none"
            className={anim ? 'nav-chat-dot nav-chat-dot-3' : ''}
          />
        </g>
      </svg>
    </span>
  );
};

const LOCK_SPARKS = [
  { tx: '-22px', ty: '-18px', color: '#FBBF24', delay: '0ms', size: 7 },
  { tx: '22px', ty: '-19px', color: '#34D399', delay: '30ms', size: 7 },
  { tx: '0px', ty: '-25px', color: '#FDE047', delay: '15ms', size: 8 },
  { tx: '-24px', ty: '2px', color: '#10B981', delay: '45ms', size: 6 },
  { tx: '24px', ty: '2px', color: '#F59E0B', delay: '35ms', size: 6 },
  { tx: '-14px', ty: '16px', color: '#A7F3D0', delay: '60ms', size: 6 },
  { tx: '15px', ty: '15px', color: '#FBBF24', delay: '50ms', size: 6 },
  { tx: '11px', ty: '-23px', color: '#34D399', delay: '25ms', size: 7 },
];

/**
 * 6. Admin — Cartoonish Shake When Locked -> HUGE Elastic BOING + 8 Star-Sparks + Golden Halo on Unlock!
 */
export const AdminLockIcon: React.FC<{
  isUnlocked: boolean;
  rattleKey: number;
  unlockBurstKey: number;
}> = ({ isUnlocked, rattleKey, unlockBurstKey }) => {
  return (
    <span className="nav-icon-stage nav-lock-wrap" aria-hidden="true">
      {/* Expanding golden halo ring on unlock */}
      {isUnlocked && unlockBurstKey > 0 && (
        <span key={`halo-${unlockBurstKey}`} className="nav-lock-halo" />
      )}

      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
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
          style={{ transformOrigin: '14px 18px' }}
        >
          {/* Shackle (flings wide open in golden/emerald when unlocked!) */}
          <path
            d="M9.5 13V9.2a4.5 4.5 0 0 1 9 0V13"
            className="nav-lock-shackle"
            stroke={isUnlocked ? '#FBBF24' : 'currentColor'}
            strokeWidth="2.4"
          />
          {/* Padlock body */}
          <rect
            x="6"
            y="13"
            width="16"
            height="11.5"
            rx="3"
            fill={isUnlocked ? '#10B981' : 'currentColor'}
            fillOpacity={isUnlocked ? 0.25 : 0.12}
            stroke={isUnlocked ? '#34D399' : 'currentColor'}
          />
          {/* Keyhole */}
          <circle
            cx="14"
            cy="18"
            r="1.5"
            fill={isUnlocked ? '#FBBF24' : 'currentColor'}
            stroke="none"
          />
          <line
            x1="14"
            y1="19.2"
            x2="14"
            y2="21.4"
            stroke={isUnlocked ? '#FBBF24' : 'currentColor'}
            strokeWidth="1.9"
          />
        </g>
      </svg>

      {/* 8 large bright golden & emerald stars/sparks exploding outward (24px radius!) */}
      {isUnlocked && unlockBurstKey > 0 && (
        <span key={`sparks-${unlockBurstKey}`} className="nav-lock-sparks">
          {LOCK_SPARKS.map((s, idx) => (
            <span
              key={idx}
              className="nav-lock-spark"
              style={
                {
                  width: s.size,
                  height: s.size,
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
