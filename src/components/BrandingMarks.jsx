import React, { useId } from 'react';

/**
 * Approved Glophins logo mark: forward-angled rounded blue "G" with white-to-coral upper stroke.
 */
export function GlophinsGMark({ className = 'w-7 h-7' }) {
  const uid = useId().replace(/:/g, '');
  const bodyGrad = `g-body-${uid}`;
  const arcGrad = `g-arc-${uid}`;
  const coralGrad = `g-coral-${uid}`;

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bodyGrad} x1="0%" y1="40%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#56ADFF" />
          <stop offset="100%" stopColor="#0B5CE5" />
        </linearGradient>
        <linearGradient id={arcGrad} x1="10%" y1="65%" x2="72%" y2="8%">
          <stop offset="0%" stopColor="#8ECAFF" />
          <stop offset="55%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <linearGradient id={coralGrad} x1="55%" y1="10%" x2="92%" y2="24%">
          <stop offset="0%" stopColor="#FFA074" />
          <stop offset="100%" stopColor="#FF7A45" />
        </linearGradient>
      </defs>

      <path
        d="M 44 50 L 90 50 L 80 80 Q 72 94 48 94 L 24 94 Q 5 94 9 74 L 14 52 L 34 52 L 30 71 Q 28 77 35 77 L 54 77 Q 62 77 65 69 L 67 64 L 41 64 Z"
        fill={`url(#${bodyGrad})`}
      />
      <path
        d="M 11 60 L 17 34 Q 24 8 56 8 L 82 8 L 71 26 L 51 26 Q 37 26 34 40 L 29 60 Z"
        fill={`url(#${arcGrad})`}
      />
      <path
        d="M 64 8 L 92 8 L 79 27 L 56 27 Z"
        fill={`url(#${coralGrad})`}
      />
    </svg>
  );
}

export function GlophinsLogoRow({ iconClass = 'w-7 h-7', textClass = 'text-[17px]' }) {
  return (
    <div className="inline-flex items-center gap-2 select-none" aria-label="Glophins VaultX logo">
      <GlophinsGMark className={iconClass} />
      <span className={`font-display font-bold tracking-tight text-white ${textClass}`}>
        Glophins
      </span>
    </div>
  );
}

export function VaultXCircleEmblem({ className = 'w-14 h-14' }) {
  const uid = useId().replace(/:/g, '');
  const sphereGrad = `emblem-sphere-${uid}`;
  const innerGGrad = `emblem-g-${uid}`;

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={sphereGrad} x1="12%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="32%" stopColor="#DCEBFF" />
          <stop offset="70%" stopColor="#56ADFF" />
          <stop offset="100%" stopColor="#0D4AC5" />
        </linearGradient>
        <linearGradient id={innerGGrad} x1="25%" y1="25%" x2="75%" y2="75%">
          <stop offset="0%" stopColor="#02236E" />
          <stop offset="100%" stopColor="#0B5CE5" />
        </linearGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill={`url(#${sphereGrad})`} />
      <path
        d="M 92.5 61.5 A 44 44 0 0 1 25 86.5"
        fill="none"
        stroke="rgba(1, 25, 79, 0.25)"
        strokeWidth="6"
      />
      <path
        d="M 72 59 A 24 24 0 1 1 68 35"
        fill="none"
        stroke={`url(#${innerGGrad})`}
        strokeWidth="16"
        strokeLinecap="round"
      />
      <line
        x1="52"
        y1="52"
        x2="77"
        y2="52"
        stroke="#02236E"
        strokeWidth="12.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function VaultXShieldPadlock({ className = 'w-24 h-24', darkVariant = true }) {
  const uid = useId().replace(/:/g, '');
  const outerGrad = `shield-outer-${uid}`;
  const innerGrad = `shield-inner-${uid}`;
  const lockGrad = `shield-lock-${uid}`;

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={outerGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          {darkVariant ? (
            <>
              <stop offset="0%" stopColor="#8ECAFF" />
              <stop offset="50%" stopColor="#56ADFF" />
              <stop offset="100%" stopColor="#0B5CE5" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#0B5CE5" />
              <stop offset="55%" stopColor="#063A9F" />
              <stop offset="100%" stopColor="#03236E" />
            </>
          )}
        </linearGradient>
        <linearGradient id={innerGrad} x1="20%" y1="0%" x2="80%" y2="100%">
          {darkVariant ? (
            <>
              <stop offset="0%" stopColor="#0D4AC5" />
              <stop offset="55%" stopColor="#063A9F" />
              <stop offset="100%" stopColor="#03236E" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#0B5CE5" />
              <stop offset="55%" stopColor="#0D4AC5" />
              <stop offset="100%" stopColor="#03236E" />
            </>
          )}
        </linearGradient>
        <linearGradient id={lockGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DCEBFF" />
        </linearGradient>
      </defs>

      <path
        d="M 50 4 L 90 18.7 C 90 55.5 76 84.5 50 96 C 24 84.5 10 55.5 10 18.7 Z"
        fill={`url(#${outerGrad})`}
      />
      <path
        d="M 50 11 L 83 23.5 C 83 54.7 74 78.2 50 89 C 26 78.2 17 54.7 17 23.5 Z"
        fill={`url(#${innerGrad})`}
      />
      <path
        d="M 50 11 L 83 23.5 C 83 54.7 74 78.2 50 89 Z"
        fill="rgba(1, 25, 79, 0.16)"
      />
      <path
        d="M 39 46 L 39 39 A 11 11 0 0 1 61 39 L 61 46"
        fill="none"
        stroke="#DCEBFF"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <rect x="31" y="44" width="38" height="26" rx="5" fill={`url(#${lockGrad})`} />
      <circle cx="50" cy="54.4" r="3.6" fill="#061C4E" />
      <path d="M 48 54.4 L 52 54.4 L 53 64.2 L 47 64.2 Z" fill="#061C4E" />
    </svg>
  );
}

export function VaultXUploadShield({ className = 'w-20 h-20' }) {
  const uid = useId().replace(/:/g, '');
  const shieldGrad = `upload-shield-${uid}`;

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={shieldGrad} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0B5CE5" />
          <stop offset="55%" stopColor="#063A9F" />
          <stop offset="100%" stopColor="#03236E" />
        </linearGradient>
      </defs>
      <path
        d="M 50 5 L 88 19 C 88 58 74 82 50 95 C 26 82 12 58 12 19 Z"
        fill={`url(#${shieldGrad})`}
      />
      <line x1="50" y1="30" x2="50" y2="61" stroke="#DCEBFF" strokeWidth="8.5" strokeLinecap="round" />
      <path
        d="M 34 44 L 50 28 L 66 44"
        fill="none"
        stroke="#DCEBFF"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="31" y1="66" x2="69" y2="66" stroke="#DCEBFF" strokeWidth="7.8" strokeLinecap="round" />
    </svg>
  );
}

export function VaultXWaveOverlay({ className = 'absolute inset-0 w-full h-full pointer-events-none' }) {
  const uid = useId().replace(/:/g, '');
  const backGrad = `wave-back-${uid}`;
  const frontGrad = `wave-front-${uid}`;

  return (
    <svg
      viewBox="0 0 400 500"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={backGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(12, 94, 224, 0.65)" />
          <stop offset="100%" stopColor="rgba(5, 66, 178, 0.75)" />
        </linearGradient>
        <linearGradient id={frontGrad} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="rgba(5, 66, 178, 0.85)" />
          <stop offset="100%" stopColor="rgba(86, 173, 255, 0.38)" />
        </linearGradient>
      </defs>
      <path
        d="M 60 500 C 140 290, 328 210, 400 70 L 400 500 Z"
        fill="rgba(5, 66, 178, 0.16)"
      />
      <path
        d="M 0 400 C 104 360, 216 470, 400 390 L 400 500 L 0 500 Z"
        fill={`url(#${backGrad})`}
      />
      <path
        d="M 0 445 C 120 480, 264 390, 400 450 L 400 500 L 0 500 Z"
        fill={`url(#${frontGrad})`}
      />
    </svg>
  );
}

const MONOGRAM_PALETTE = [
  '#0B5CE5',
  '#0F766E',
  '#4338CA',
  '#0369A1',
  '#7C3AED',
  '#B45309',
];

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function ServiceBrandBadge({ name = '', sizeClass = 'w-10 h-10', textClass = 'text-base' }) {
  const uid = useId().replace(/:/g, '');
  const key = name.trim().toLowerCase();

  if (key.includes('google') || key.includes('gmail')) {
    return (
      <svg viewBox="0 0 48 48" className={`${sizeClass} shrink-0`} aria-hidden="true">
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
    );
  }

  if (key.includes('github')) {
    return (
      <svg viewBox="0 0 100 100" className={`${sizeClass} shrink-0`} aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="#181717" />
        <circle cx="50" cy="49" r="21" fill="#FFFFFF" />
        <path d="M 34 37 L 31 24 L 44 30 Z" fill="#FFFFFF" />
        <path d="M 66 37 L 69 24 L 56 30 Z" fill="#FFFFFF" />
        <rect x="36" y="64" width="28" height="30" rx="12" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('facebook')) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-[10px] bg-[#1877F2] flex items-end justify-center overflow-hidden select-none`}
        aria-hidden="true"
      >
        <span className="text-white font-extrabold leading-none text-[26px] mb-0.5">f</span>
      </div>
    );
  }

  if (key.includes('instagram')) {
    const igGrad = `ig-${uid}`;
    return (
      <svg viewBox="0 0 100 100" className={`${sizeClass} shrink-0`} aria-hidden="true">
        <defs>
          <linearGradient id={igGrad} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FCAF45" />
            <stop offset="35%" stopColor="#F77737" />
            <stop offset="68%" stopColor="#E1306C" />
            <stop offset="100%" stopColor="#833AB4" />
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="88" height="88" rx="26" fill={`url(#${igGrad})`} />
        <rect x="22" y="22" width="56" height="56" rx="15" fill="none" stroke="#FFFFFF" strokeWidth="7.5" />
        <circle cx="50" cy="50" r="13.5" fill="none" stroke="#FFFFFF" strokeWidth="7" />
        <circle cx="67" cy="33" r="4.2" fill="#FFFFFF" />
      </svg>
    );
  }

  if (key.includes('amazon')) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-full bg-white border border-vault-borderCard relative flex items-center justify-center select-none`}
        aria-hidden="true"
      >
        <span className="text-[#111827] font-extrabold text-[22px] leading-none -mt-1.5">a</span>
        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
          <path
            d="M 20 72 Q 50 90 80 72"
            fill="none"
            stroke="#FF9900"
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M 72 68 L 82 72 L 76 81"
            fill="none"
            stroke="#FF9900"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    );
  }

  if (key.includes('youtube')) {
    return (
      <svg viewBox="0 0 100 100" className={`${sizeClass} shrink-0`} aria-hidden="true">
        <rect x="4" y="18" width="92" height="64" rx="18" fill="#FF0000" />
        <path d="M 42 36 L 65 50 L 42 64 Z" fill="#FFFFFF" />
      </svg>
    );
  }

  const initial = (name.trim()[0] || 'V').toUpperCase();
  const bg = MONOGRAM_PALETTE[hashCode(key) % MONOGRAM_PALETTE.length];
  return (
    <div
      className={`${sizeClass} shrink-0 rounded-xl flex items-center justify-center text-white font-bold select-none ${textClass}`}
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      {initial}
    </div>
  );
}
