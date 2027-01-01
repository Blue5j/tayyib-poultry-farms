import React, { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Flame, Sparkles, Trophy } from 'lucide-react';
import { useFarmStore } from '../lib/store';
import type { StreakInfo } from '../types';

export interface HenMascotProps {
  mood: 'happy' | 'ecstatic' | 'crestfallen';
  size?: number;
  flapping?: boolean;
  speedMs?: number;
}

export const HenMascot: React.FC<HenMascotProps> = ({
  mood,
  size = 132,
  flapping = false,
  speedMs = 360,
}) => {
  const isSad = mood === 'crestfallen';
  const isEcstatic = mood === 'ecstatic';

  const bodyFill = isSad ? '#94A3B8' : isEcstatic ? '#F59E0B' : '#FBBF24';
  const bellyFill = isSad ? '#CBD5E1' : '#FEF3C7';
  const wingFill = isSad ? '#64748B' : isEcstatic ? '#D97706' : '#F59E0B';
  const combFill = isSad ? '#94A3B8' : '#DC2626';
  const beakFill = isSad ? '#94A3B8' : '#EA580C';

  const flapStyle = flapping
    ? ({ '--flap-ms': `${speedMs}ms` } as React.CSSProperties)
    : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={flapping ? 'hen-hop' : isSad ? 'hen-droop' : ''}
      style={flapStyle}
      aria-hidden="true"
    >
      {/* Shadow ellipse */}
      <ellipse
        cx="80"
        cy="144"
        rx={isSad ? 38 : 34}
        ry="7"
        fill="rgba(10, 30, 22, 0.22)"
      />

      {/* Feet */}
      <path
        d="M66 126V140M66 140L58 143M66 140L72 143M94 126V140M94 140L88 143M94 140L102 143"
        stroke={isSad ? '#64748B' : '#D97706'}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Left Wing (articulated) */}
      <g
        className={flapping ? 'hen-wing-left' : ''}
        style={{ transformOrigin: '46px 86px' }}
      >
        <path
          d={
            isSad
              ? 'M48 82C26 92 22 118 36 124C46 128 54 114 54 96Z'
              : 'M48 84C22 72 12 90 22 106C30 118 48 112 54 96Z'
          }
          fill={wingFill}
          stroke="#141916"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>

      {/* Right Wing (articulated) */}
      <g
        className={flapping ? 'hen-wing-right' : ''}
        style={{ transformOrigin: '114px 86px' }}
      >
        <path
          d={
            isSad
              ? 'M112 82C134 92 138 118 124 124C114 128 106 114 106 96Z'
              : 'M112 84C138 72 148 90 138 106C130 118 112 112 106 96Z'
          }
          fill={wingFill}
          stroke="#141916"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      </g>

      {/* Plump Hen Body */}
      <ellipse
        cx="80"
        cy="92"
        rx="38"
        ry="36"
        fill={bodyFill}
        stroke="#141916"
        strokeWidth="3.2"
      />

      {/* Soft Belly Patch */}
      <ellipse cx="80" cy="102" rx="24" ry="20" fill={bellyFill} opacity="0.9" />

      {/* Comb on top of head */}
      <path
        d={
          isSad
            ? 'M68 48C66 38 76 38 78 46C82 38 92 40 90 50C86 54 72 54 68 48Z'
            : 'M65 50C60 34 73 30 78 42C82 28 96 32 93 46C99 40 104 48 96 54Z'
        }
        fill={combFill}
        stroke="#141916"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />

      {/* Golden Champion Crown for Ecstatic Tier 3+ */}
      {isEcstatic && (
        <path
          d="M64 32L70 18L80 26L90 18L96 32Z"
          fill="#FDE047"
          stroke="#854D0E"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}

      {/* Head */}
      <circle
        cx="80"
        cy="66"
        r="24"
        fill={bodyFill}
        stroke="#141916"
        strokeWidth="3.2"
      />

      {/* Rosy Cheeks (happy/ecstatic) */}
      {!isSad && (
        <>
          <ellipse cx="64" cy="73" rx="4.5" ry="2.8" fill="#FB7185" opacity="0.65" />
          <ellipse cx="96" cy="73" rx="4.5" ry="2.8" fill="#FB7185" opacity="0.65" />
        </>
      )}

      {/* Eyes */}
      {isSad ? (
        <>
          {/* Sad droopy eyes */}
          <path d="M64 63L74 66" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
          <path d="M96 63L86 66" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" />
          <circle cx="69" cy="68" r="2.6" fill="#1E293B" />
          <circle cx="91" cy="68" r="2.6" fill="#1E293B" />
          {/* Little tear / raindrop */}
          <path
            d="M62 74C62 74 58 80 62 82C66 80 62 74 62 74Z"
            fill="#38BDF8"
            stroke="#0284C7"
            strokeWidth="1.4"
          />
        </>
      ) : isEcstatic ? (
        <>
          {/* Joyful curved happy eyes */}
          <path d="M64 66C66 60 72 60 74 66" stroke="#141916" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M86 66C88 60 94 60 96 66" stroke="#141916" strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          {/* Bright sparkling eyes */}
          <circle cx="69" cy="64" r="4" fill="#141916" />
          <circle cx="91" cy="64" r="4" fill="#141916" />
          <circle cx="70.5" cy="62.5" r="1.4" fill="#FFFFFF" />
          <circle cx="92.5" cy="62.5" r="1.4" fill="#FFFFFF" />
        </>
      )}

      {/* Beak */}
      <path
        d={
          isSad
            ? 'M74 75L80 81L86 75Z'
            : 'M73 72L80 82L87 72Z'
        }
        fill={beakFill}
        stroke="#141916"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Wattle under beak */}
      <ellipse
        cx="80"
        cy="86"
        rx="4.2"
        ry="5.2"
        fill={combFill}
        stroke="#141916"
        strokeWidth="2"
      />
    </svg>
  );
};

interface HenStreakOverlayProps {
  open: boolean;
  streak: StreakInfo;
  onClose: () => void;
}

const CHEERS_EN = [
  'Great job keeping the shed ledger spotless!',
  'Unstoppable momentum — your flock data is golden!',
  'Another day logged! Consistency builds healthy flocks!',
  'Legendary farm discipline — keep the streak soaring!',
  'Royal Farm Champion! Every single day counts!',
];

const CHEERS_UR = [
  'شاباش! روزانہ شیڈ رجسٹر بالکل مکمل ہے۔',
  'زبردست تسلسل! آپ کے فلاک کا ریکارڈ شاندار ہے۔',
  'ایک اور دن کامیابی سے درج ہو گیا!',
  'بہترین فارم ڈسپلن — سلسلہ جاری رکھیں!',
  'فارم چیمپئن! آپ کی محنت رنگ لا رہی ہے۔',
];

const CONFETTI_COLORS = [
  '#34D399',
  '#FBBF24',
  '#F97316',
  '#A7F3D0',
  '#FDE047',
  '#FB7185',
  '#38BDF8',
];

export const HenStreakOverlay: React.FC<HenStreakOverlayProps> = ({
  open,
  streak,
  onClose,
}) => {
  const { language, t } = useFarmStore();

  const count = Math.max(1, streak.currentStreak);
  const tier = Math.max(1, streak.tier);
  // Infinite scaling: particle count grows smoothly with streak
  const particleCount = Math.min(48, 12 + count * 2);
  const flapSpeedMs = Math.max(170, 380 - tier * 35);

  const particles = useMemo(
    () =>
      Array.from({ length: particleCount }, (_, i) => {
        const angle = (i * 137.5) % 360;
        const left = (i * 29 + 7) % 94;
        const delay = ((i * 73) % 700) / 1000;
        const duration = 1.4 + ((i * 37) % 10) * 0.14;
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        const size = 8 + (i % 4) * 3;
        return { id: i, angle, left, delay, duration, color, size };
      }),
    [particleCount]
  );

  if (!open) return null;

  const cheer =
    language === 'ur'
      ? CHEERS_UR[(count - 1) % CHEERS_UR.length]
      : CHEERS_EN[(count - 1) % CHEERS_EN.length];

  const tierName = language === 'ur' ? streak.tierNameUr : streak.tierNameEn;
  const mood: 'happy' | 'ecstatic' = tier >= 3 ? 'ecstatic' : 'happy';

  const overlayContent = (
    <div
      className={`hen-overlay hen-overlay-tier-${tier}`}
      role="dialog"
      aria-modal="true"
      aria-label={t('streakLoggedBanner')}
      onClick={onClose}
    >
      {/* Spinning golden sunburst rays for Tier 3+ (7+ days) */}
      {tier >= 3 && <div className="hen-sunburst" aria-hidden="true" />}

      {/* Confetti / Feather shower */}
      <div className="hen-particles-layer" aria-hidden="true">
        {particles.map((p) => (
          <span
            key={p.id}
            className="hen-confetti"
            style={{
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 0.65,
              backgroundColor: p.color,
              animationDelay: `${p.delay}s`,
              animationDuration: `${p.duration}s`,
              transform: `rotate(${p.angle}deg)`,
            }}
          />
        ))}
      </div>

      {/* Fireworks bursts for Tier 4+ (14+ days) */}
      {tier >= 4 && (
        <div className="hen-fireworks-layer" aria-hidden="true">
          <span className="hen-firework" style={{ top: '20%', left: '18%' }} />
          <span className="hen-firework" style={{ top: '24%', right: '18%', animationDelay: '0.28s' }} />
          {tier >= 5 && (
            <span className="hen-firework" style={{ top: '14%', left: '50%', animationDelay: '0.52s' }} />
          )}
        </div>
      )}

      {/* Center Celebration Content */}
      <div className="hen-overlay-card" onClick={(e) => e.stopPropagation()}>
        <div className="hen-tier-pill">
          {tier >= 3 ? <Trophy size={15} /> : <Flame size={15} />}
          <span>{tierName}</span>
          <Sparkles size={14} />
        </div>

        {/* EXACT LAYERING: Giant Streak Number in back, Flapping SVG Hen directly IN FRONT OF IT */}
        <div className="hen-stage">
          <div className="hen-halo" aria-hidden="true" />
          <div
            className={`hen-giant-num mono ${tier >= 4 ? 'hen-giant-num-gold' : ''}`}
            aria-label={`${count} ${t('streakDaysLabel')}`}
          >
            {count}
          </div>
          <div className="hen-mascot-front">
            <HenMascot mood={mood} size={152} flapping speedMs={flapSpeedMs} />
          </div>
        </div>

        <h2 className="hen-overlay-title">
          {count} {t('streakDaysLabel')}!
        </h2>
        <p className="hen-overlay-cheer">{cheer}</p>

        <div className="hen-overlay-meta mono">
          <span>
            {t('bestStreakLabel')}: {Math.max(count, streak.bestStreak)}
          </span>
          <span>·</span>
          <span>{t('streakLoggedBanner')}</span>
        </div>

        <button
          type="button"
          className="btn btn-hero hen-continue-btn"
          onClick={onClose}
        >
          <span>{t('streakContinueBtn')}</span>
        </button>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return overlayContent;
  return createPortal(overlayContent, document.body);
};
