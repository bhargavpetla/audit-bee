'use client';

import { useId } from 'react';

interface Props {
  size?: number;
  className?: string;
}

/**
 * Audit Bee's assistant mark, drawn in the Hive palette: the pink to blue
 * gradient the Hive keeps for small AI marks, with ink and white details.
 */
export default function BeeLogo({ size = 32, className = '' }: Props) {
  const id = useId().replace(/:/g, '');
  const grad = `bee-grad-${id}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={grad} x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF74BD" />
          <stop offset="1" stopColor="#2424FF" />
        </linearGradient>
      </defs>
      {/* Wings */}
      <ellipse cx="14" cy="28" rx="8" ry="5" fill="#EEEEFF" stroke="#2424FF" strokeWidth="1" transform="rotate(-20 14 28)" />
      <ellipse cx="50" cy="28" rx="8" ry="5" fill="#EEEEFF" stroke="#2424FF" strokeWidth="1" transform="rotate(20 50 28)" />
      {/* Body and head */}
      <ellipse cx="32" cy="36" rx="16" ry="18" fill={`url(#${grad})`} />
      <circle cx="32" cy="20" r="10" fill={`url(#${grad})`} />
      {/* Stripes */}
      <rect x="16" y="30" width="32" height="4" rx="2" fill="#fff" fillOpacity="0.9" />
      <rect x="18" y="38" width="28" height="4" rx="2" fill="#fff" fillOpacity="0.9" />
      <rect x="20" y="46" width="24" height="3" rx="1.5" fill="#fff" fillOpacity="0.9" />
      {/* Eyes */}
      <circle cx="28" cy="19" r="2.6" fill="#fff" />
      <circle cx="36" cy="19" r="2.6" fill="#fff" />
      <circle cx="28.4" cy="19.4" r="1.3" fill="#16161E" />
      <circle cx="36.4" cy="19.4" r="1.3" fill="#16161E" />
      {/* Smile */}
      <path d="M28.5 23.5 Q32 26.5 35.5 23.5" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {/* Antennae */}
      <line x1="28" y1="12" x2="24" y2="5" stroke="#16161E" strokeWidth="1.5" strokeLinecap="round" />
      <line x1="36" y1="12" x2="40" y2="5" stroke="#16161E" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="24" cy="4" r="2" fill="#2424FF" />
      <circle cx="40" cy="4" r="2" fill="#2424FF" />
      {/* Stinger */}
      <path d="M32 54 L30 58 L34 58 Z" fill="#16161E" />
    </svg>
  );
}
