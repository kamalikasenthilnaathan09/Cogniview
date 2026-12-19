import React from 'react';

export function CogniviewLogo({ size = 32, showText = true, textClassName = 'text-white' }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_0_10px_rgba(0,229,255,0.45)]"
      >
        <defs>
          <linearGradient id="cogniview-cyan" x1="4" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00F5FF" />
            <stop offset="55%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
          <linearGradient id="cogniview-magenta" x1="36" y1="8" x2="8" y2="34" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF2E93" />
            <stop offset="55%" stopColor="#D946EF" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <path
          d="M27.5 10.5C22.5 5.5 13.5 6.8 9.8 12.8C6.5 18.2 8.2 26.2 14.2 29.8"
          stroke="url(#cogniview-cyan)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M12.5 29.5C17.5 34.5 26.5 33.2 30.2 27.2C33.5 21.8 31.8 13.8 25.8 10.2"
          stroke="url(#cogniview-magenta)"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M15.5 16.5C18.5 13.2 24.2 14.2 25.6 18.4C26.9 22.3 23.8 26.5 19.6 25.8"
          stroke="url(#cogniview-cyan)"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.9"
        />
        <circle cx="20" cy="20" r="2.4" fill="#FFFFFF" />
      </svg>
      {showText && (
        <span className={`font-display text-xl font-bold tracking-tight ${textClassName}`}>
          Cogniview
        </span>
      )}
    </div>
  );
}
