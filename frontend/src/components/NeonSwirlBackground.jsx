import React from 'react';

// Generate layered fiber-optic strand paths for rich, organic neon ribbons
const CYAN_BUNDLE = Array.from({ length: 14 }, (_, i) => {
  const spread = (i - 6.5) * 9;
  const wave = (i % 3) * 14;
  return {
    id: `cyan-${i}`,
    d: `M ${-120 + spread * 0.4} ${30 + spread * 0.8}
        C ${140 + spread} ${130 - wave}, ${390 - spread * 0.7} ${210 + spread * 0.9}, ${270 + spread * 0.6} ${430 + wave * 0.6}
        C ${170 - spread * 0.9} ${610 + spread * 0.5}, ${-10 + spread * 0.7} ${710 - wave}, ${180 + spread * 1.1} ${960 + spread * 0.4}`,
    width: i % 4 === 0 ? 2.1 : 1.05,
    opacity: i % 3 === 0 ? 0.75 : 0.42,
    shimmer: i % 5 === 0,
  };
});

const MAGENTA_BUNDLE = Array.from({ length: 14 }, (_, i) => {
  const spread = (i - 6.5) * 10;
  const wave = (i % 4) * 11;
  return {
    id: `magenta-${i}`,
    d: `M ${-80 + spread * 0.5} ${180 - spread * 0.7}
        C ${220 - spread * 0.8} ${110 + wave}, ${440 + spread * 0.6} ${360 - spread * 0.7}, ${230 - spread * 0.5} ${560 + wave}
        C ${70 + spread * 0.8} ${720 - spread * 0.6}, ${260 - spread * 0.4} ${860 + wave}, ${430 + spread * 0.9} ${1040}`,
    width: i % 4 === 1 ? 2.0 : 1.0,
    opacity: i % 3 === 1 ? 0.72 : 0.38,
    shimmer: i % 6 === 0,
  };
});

const INNER_LOOP_BUNDLE = Array.from({ length: 10 }, (_, i) => {
  const spread = (i - 4.5) * 8;
  return {
    id: `loop-${i}`,
    d: `M ${-140} ${540 + spread * 1.1}
        C ${40 + spread} ${390 - spread * 0.8}, ${340 - spread * 0.6} ${320 + spread * 0.9}, ${310 + spread * 0.5} ${530 - spread * 0.4}
        C ${285 - spread * 0.7} ${720 + spread * 0.8}, ${40 + spread * 0.9} ${790 - spread * 0.5}, ${-90} ${940 + spread}`,
    width: i % 3 === 0 ? 1.8 : 0.95,
    opacity: 0.48,
  };
});

export function NeonSwirlBackground() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Atmospheric radial glows */}
      <div className="absolute -top-32 -left-24 h-[540px] w-[540px] rounded-full bg-cyan-500/18 blur-[130px] animate-soft-pulse" />
      <div className="absolute top-64 -left-16 h-[500px] w-[500px] rounded-full bg-fuchsia-600/18 blur-[140px]" />
      <div className="absolute top-28 right-[8%] h-[360px] w-[360px] rounded-full bg-indigo-600/12 blur-[130px]" />
      <div className="absolute top-[520px] left-1/2 h-[340px] w-[760px] -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-500/14 via-violet-500/12 to-pink-500/16 blur-[110px]" />

      {/* Faint ambient starfield */}
      <div className="starfield-bg absolute inset-0 opacity-65" />

      {/* Signature left-side fiber-optic neon swirl */}
      <svg
        viewBox="0 0 1100 1050"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMinYMin slice"
        className="absolute top-0 left-0 h-full w-full max-w-[1250px] mix-blend-screen opacity-95"
      >
        <defs>
          <linearGradient id="strand-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00F5FF" />
            <stop offset="45%" stopColor="#0EA5E9" />
            <stop offset="80%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>

          <linearGradient id="strand-magenta" x1="0%" y1="15%" x2="100%" y2="95%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="38%" stopColor="#A855F7" />
            <stop offset="72%" stopColor="#EC4899" />
            <stop offset="100%" stopColor="#FF2E93" />
          </linearGradient>

          <linearGradient id="strand-loop" x1="0%" y1="30%" x2="100%" y2="80%">
            <stop offset="0%" stopColor="#00F5FF" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#F43F98" />
          </linearGradient>

          <filter id="neon-soft-glow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="10" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="neon-wide-aura" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="24" />
          </filter>
        </defs>

        {/* Deep background luminous ribbons for depth */}
        <g filter="url(#neon-wide-aura)" opacity="0.55">
          <path
            d="M -100 40 C 160 130, 380 220, 260 440 C 150 630, 0 720, 190 960"
            stroke="#00E5FF"
            strokeWidth="26"
            strokeLinecap="round"
          />
          <path
            d="M -60 200 C 210 120, 430 350, 220 560 C 80 710, 240 850, 420 1030"
            stroke="#EC4899"
            strokeWidth="26"
            strokeLinecap="round"
          />
        </g>

        {/* Primary cyan & electric-blue fiber-optic bundle */}
        <g className="animate-swirl-drift" filter="url(#neon-soft-glow)">
          {CYAN_BUNDLE.map((strand) => (
            <path
              key={strand.id}
              d={strand.d}
              stroke="url(#strand-cyan)"
              strokeWidth={strand.width}
              strokeOpacity={strand.opacity}
              strokeLinecap="round"
              className={strand.shimmer ? 'animate-shimmer-flow' : undefined}
            />
          ))}
        </g>

        {/* Secondary pink & magenta intertwined fiber-optic bundle */}
        <g className="animate-swirl-drift-reverse" filter="url(#neon-soft-glow)">
          {MAGENTA_BUNDLE.map((strand) => (
            <path
              key={strand.id}
              d={strand.d}
              stroke="url(#strand-magenta)"
              strokeWidth={strand.width}
              strokeOpacity={strand.opacity}
              strokeLinecap="round"
              className={strand.shimmer ? 'animate-shimmer-flow' : undefined}
            />
          ))}
        </g>

        {/* Inner looping highlights */}
        <g className="animate-swirl-drift" opacity="0.9">
          {INNER_LOOP_BUNDLE.map((strand) => (
            <path
              key={strand.id}
              d={strand.d}
              stroke="url(#strand-loop)"
              strokeWidth={strand.width}
              strokeOpacity={strand.opacity}
              strokeLinecap="round"
            />
          ))}
        </g>
      </svg>

      {/* Bottom fade into deep dark canvas */}
      <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#05060c] to-transparent" />
    </div>
  );
}
