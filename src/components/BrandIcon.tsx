import React, { useId } from 'react';

interface BrandIconProps {
  size?: number;
  className?: string;
}

export const BrandIcon: React.FC<BrandIconProps> = ({ size = 40, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const skyId = `tpf-sky-${uid}`;
  const sunId = `tpf-sun-${uid}`;
  const roofId = `tpf-roof-${uid}`;
  const hillBackId = `tpf-hb-${uid}`;
  const hillFrontId = `tpf-hf-${uid}`;
  const frameId = `tpf-fr-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="Tayyib Poultry Farms"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={skyId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#063B2D" />
          <stop offset="55%" stopColor="#0A4D3C" />
          <stop offset="100%" stopColor="#0D6E52" />
        </linearGradient>
        <radialGradient id={sunId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="60%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </radialGradient>
        <linearGradient id={roofId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#F59E0B" />
          <stop offset="55%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id={hillBackId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <linearGradient id={hillFrontId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <clipPath id={frameId}>
          <rect x="0" y="0" width="512" height="512" rx="112" ry="112" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${frameId})`}>
        <rect x="0" y="0" width="512" height="512" fill={`url(#${skyId})`} />

        <g stroke="#FDE68A" strokeWidth="10" strokeLinecap="round" opacity="0.42">
          <line x1="256" y1="62" x2="256" y2="30" />
          <line x1="176" y1="84" x2="156" y2="56" />
          <line x1="336" y1="84" x2="356" y2="56" />
          <line x1="118" y1="142" x2="88" y2="124" />
          <line x1="394" y1="142" x2="424" y2="124" />
          <line x1="94" y1="214" x2="62" y2="210" />
          <line x1="418" y1="214" x2="450" y2="210" />
        </g>

        <circle cx="256" cy="212" r="118" fill="#FDE68A" opacity="0.16" />
        <circle cx="256" cy="212" r="88" fill={`url(#${sunId})`} />

        <path d="M-20 388 Q125 318 278 364 T532 346 L532 520 L-20 520 Z" fill={`url(#${hillBackId})`} />
        <path d="M-20 416 Q168 358 340 404 T532 384 L532 520 L-20 520 Z" fill={`url(#${hillFrontId})`} />

        <ellipse cx="256" cy="404" rx="146" ry="18" fill="#064E3B" opacity="0.45" />

        <g transform="translate(256 106)">
          <line x1="0" y1="42" x2="0" y2="6" stroke="#FDE68A" strokeWidth="6" strokeLinecap="round" />
          <line x1="-22" y1="24" x2="22" y2="24" stroke="#FDE68A" strokeWidth="5" strokeLinecap="round" />
          <path
            d="M-16 6 C-16 -6 -6 -14 4 -12 C10 -11 14 -6 17 -10 C20 -13 24 -10 21 -4 C19 1 13 6 4 7 L-10 7 C-16 7 -22 1 -24 -5 C-20 -3 -18 1 -16 6 Z"
            fill="#FBBF24"
          />
          <path d="M11 -11 C11 -17 16 -18 17 -13 C19 -17 24 -15 21 -10 Z" fill="#F43F5E" />
          <polygon points="21,-7 28,-4 21,-2" fill="#F59E0B" />
        </g>

        <polygon points="122,254 256,146 390,254 390,398 122,398" fill="#FFFBEB" />
        <g stroke="#F3E8D2" strokeWidth="4" opacity="0.8">
          <line x1="158" y1="234" x2="158" y2="394" />
          <line x1="354" y1="234" x2="354" y2="394" />
        </g>

        <path d="M84 266 L256 128 L428 266 L402 288 L256 170 L110 288 Z" fill={`url(#${roofId})`} />
        <path
          d="M108 268 L256 149 L404 268"
          fill="none"
          stroke="#FEF3C7"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <path
          d="M226 244 L226 218 A30 30 0 0 1 286 218 L286 244 Z"
          fill="#FBBF24"
          stroke="#92400E"
          strokeWidth="7"
          strokeLinejoin="round"
        />
        <line x1="256" y1="188" x2="256" y2="244" stroke="#92400E" strokeWidth="6" />
        <line x1="226" y1="220" x2="286" y2="220" stroke="#92400E" strokeWidth="6" />

        <rect x="190" y="280" width="132" height="118" rx="8" fill="#B45309" stroke="#78350F" strokeWidth="7" />
        <line x1="256" y1="280" x2="256" y2="398" stroke="#78350F" strokeWidth="7" />
        <g stroke="#FEF3C7" strokeWidth="6" strokeLinecap="round" opacity="0.92">
          <line x1="201" y1="292" x2="245" y2="386" />
          <line x1="245" y1="292" x2="201" y2="386" />
          <line x1="267" y1="292" x2="311" y2="386" />
          <line x1="311" y1="292" x2="267" y2="386" />
        </g>
        <circle cx="244" cy="340" r="5" fill="#FDE68A" />
        <circle cx="268" cy="340" r="5" fill="#FDE68A" />

        <rect x="112" y="392" width="288" height="16" rx="8" fill="#064E3B" />
      </g>
    </svg>
  );
};

export default BrandIcon;
