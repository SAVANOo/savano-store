import React, { useId } from 'react';
import { getActiveSeason, type SeasonId } from '../../../../src/utils/seasonal';

interface Props {
  size?: number;
  animated?: boolean;
  showSeasonal?: boolean;
  season?: SeasonId | null;
}

export const SavanoLogoDesktop: React.FC<Props> = ({
  size = 36,
  animated = false,
  showSeasonal = false,
  season,
}) => {
  const uid = useId().replace(/:/g, '');
  const activeSeason = showSeasonal ? (season === undefined ? getActiveSeason() : season) : null;

  return (
    <span
      className={`logo-box${animated ? ' logo-animated' : ''}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <defs>
          <linearGradient id={`cube-${uid}`} x1="13" y1="10" x2="51" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E2028" />
            <stop offset="100%" stopColor="#121215" />
          </linearGradient>
        </defs>
        <polygon points="32,10 51,20 32,30 13,20" fill="#F8FAFC" stroke="#050506" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="13,20 32,30 32,52 13,42" fill={`url(#cube-${uid})`} stroke="#2E2E36" strokeWidth="1.5" strokeLinejoin="round" />
        <polygon points="51,20 32,30 32,52 51,42" fill="#121215" stroke="#2E2E36" strokeWidth="1.5" strokeLinejoin="round" />
        <path className="seal-ribbon" d="M22.5 15L41.5 25V38" stroke="#22C55E" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M26 30L19 26.5V31.5L26 35V40L19 36.5" stroke="#F8FAFC" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />

        {activeSeason === 'christmas' && (
          <g transform="translate(21 -2)">
            <path d="M4 16 C6 5, 16 1, 23 6 L20 17 Z" fill="#DC2626" stroke="#991B1B" strokeWidth="1" />
            <rect x="2" y="14.5" width="20" height="4.2" rx="2.1" fill="#F8FAFC" />
            <circle cx="24" cy="6.5" r="2.6" fill="#F8FAFC" />
          </g>
        )}
        {activeSeason === 'new-year' && (
          <g transform="translate(40 0)">
            <path d="M11 2 L12.8 7.5 L18.5 9.2 L12.8 11 L11 16.5 L9.2 11 L3.5 9.2 L9.2 7.5 Z" fill="#FDE68A" stroke="#F59E0B" strokeWidth="0.7" />
          </g>
        )}
        {activeSeason === 'carnival' && (
          <g transform="translate(32 2)">
            <path d="M2 8 C7 3, 14 11, 20 6" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
            <path d="M4 12 C9 7, 15 14, 22 9" stroke="#22C55E" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        )}
        {activeSeason === 'easter' && (
          <g transform="translate(22 0)">
            <ellipse cx="7" cy="8" rx="2.7" ry="6.2" transform="rotate(-12 7 8)" fill="#18181D" stroke="#F8FAFC" strokeWidth="1.4" />
            <ellipse cx="15" cy="8" rx="2.7" ry="6.2" transform="rotate(12 15 8)" fill="#18181D" stroke="#F8FAFC" strokeWidth="1.4" />
          </g>
        )}
        {activeSeason === 'junina' && (
          <g transform="translate(14 1)">
            <path d="M2 3 Q18 8 34 3" stroke="#9494A3" strokeWidth="1" fill="none" />
            <polygon points="7,4 13,5 10,11" fill="#F59E0B" />
            <polygon points="15,5 21,5 18,11.5" fill="#22C55E" />
            <polygon points="23,5 29,4 26,11" fill="#DC2626" />
          </g>
        )}
        {activeSeason === 'halloween' && (
          <g transform="translate(19 -1)">
            <ellipse cx="14" cy="14" rx="11" ry="2.6" fill="#18181D" stroke="#3F3F46" strokeWidth="1" />
            <path d="M8 14 L13 2 L20 14 Z" fill="#18181D" stroke="#3F3F46" strokeWidth="1" />
            <rect x="11" y="10.8" width="6" height="2" rx="0.6" fill="#F59E0B" />
          </g>
        )}
      </svg>
    </span>
  );
};
