import React from 'react';

export function SunSeedLogo({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="26" fill="#F59E0B" />
      <path
        d="M32 13C24 23 21 31 21 38C21 44.5 26 49.5 32 49.5C38 49.5 43 44.5 43 38C43 31 40 23 32 13Z"
        fill="#FFF8EC"
      />
      <path
        d="M32 23C27.5 29.5 25.5 34.5 25.5 39C25.5 42.6 28.4 45.5 32 45.5C35.6 45.5 38.5 42.6 38.5 39C38.5 34.5 36.5 29.5 32 23Z"
        fill="#3730A3"
      />
      <circle cx="32" cy="6" r="3" fill="#F59E0B" />
      <circle cx="52" cy="14" r="2.5" fill="#3730A3" />
      <circle cx="12" cy="14" r="2.5" fill="#3730A3" />
    </svg>
  );
}

/**
 * Warm flat rounded illustration of everyday artisans (baker, weaver, tailor, carpenter)
 */
export function ArtisansHeroIllustration({ compact = false }) {
  return (
    <svg
      viewBox="0 0 360 150"
      fill="none"
      aria-hidden="true"
      style={{ width: '100%', maxHeight: compact ? 115 : 150 }}
    >
      <rect x="8" y="16" width="344" height="122" rx="28" fill="#FEF3C7" />
      <circle cx="66" cy="40" r="18" fill="#FDE68A" />
      <circle cx="298" cy="44" r="22" fill="#E0E7FF" />

      {/* Baker */}
      <g transform="translate(26, 46)">
        <circle cx="34" cy="24" r="16" fill="#B45309" />
        <path d="M18 20C18 10 50 10 50 20Z" fill="#FFFFFF" />
        <rect x="14" y="42" width="40" height="44" rx="16" fill="#F59E0B" />
        <circle cx="34" cy="66" r="10" fill="#FFF8EC" />
        <text x="34" y="71" fontSize="13" textAnchor="middle">🎂</text>
      </g>

      {/* Weaver / Saree Maker */}
      <g transform="translate(106, 40)">
        <circle cx="34" cy="24" r="16" fill="#78350F" />
        <circle cx="48" cy="18" r="6" fill="#1E1B4B" />
        <rect x="14" y="42" width="40" height="50" rx="16" fill="#3730A3" />
        <path d="M18 44L48 86" stroke="#F59E0B" strokeWidth="5" strokeLinecap="round" />
        <text x="34" y="74" fontSize="14" textAnchor="middle">🧶</text>
      </g>

      {/* Tailor */}
      <g transform="translate(186, 46)">
        <circle cx="34" cy="24" r="16" fill="#92400E" />
        <rect x="14" y="42" width="40" height="44" rx="16" fill="#16A34A" />
        <circle cx="34" cy="66" r="10" fill="#FFF8EC" />
        <text x="34" y="71" fontSize="13" textAnchor="middle">🧵</text>
      </g>

      {/* Carpenter */}
      <g transform="translate(266, 42)">
        <circle cx="34" cy="24" r="16" fill="#78350F" />
        <rect x="14" y="42" width="40" height="48" rx="16" fill="#D97706" />
        <circle cx="34" cy="68" r="10" fill="#FFF8EC" />
        <text x="34" y="73" fontSize="13" textAnchor="middle">🪚</text>
      </g>
    </svg>
  );
}

export function EmptyIllustration() {
  return (
    <svg width="110" height="90" viewBox="0 0 110 90" fill="none" aria-hidden="true">
      <circle cx="55" cy="45" r="38" fill="#FEF3C7" />
      <rect x="30" y="32" width="50" height="36" rx="12" fill="#FFFFFF" stroke="#E8DFCC" strokeWidth="2" />
      <path d="M40 46H70M40 55H58" stroke="#3730A3" strokeWidth="3" strokeLinecap="round" />
      <circle cx="78" cy="28" r="10" fill="#F59E0B" />
    </svg>
  );
}
