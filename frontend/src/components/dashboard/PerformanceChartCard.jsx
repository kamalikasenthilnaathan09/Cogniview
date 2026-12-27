import React from 'react';

export function PerformanceChartCard({ sessions = [], isLoading }) {
  const scoredSessions = sessions
    .filter((s) => typeof s.overall_score === 'number' && !Number.isNaN(s.overall_score))
    .slice(0, 8)
    .reverse();

  const width = 560;
  const height = 180;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const minScore = 0;
  const maxScore = 100;

  const hasEnoughPoints = scoredSessions.length >= 2;
  const points = hasEnoughPoints
    ? scoredSessions.map((item, idx) => {
        const x = padX + (idx / (scoredSessions.length - 1)) * innerW;
        const clampedScore = Math.max(0, Math.min(100, item.overall_score));
        const y = padY + ((maxScore - clampedScore) / (maxScore - minScore)) * innerH;
        return {
          id: item.id,
          label: `#${item.id}`,
          score: clampedScore,
          x,
          y,
        };
      })
    : [];

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length >= 2
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`
      : '';

  const delta =
    points.length >= 2
      ? Math.round((points[points.length - 1].score - points[0].score) * 10) / 10
      : null;

  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-6 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.14)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Performance Overview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {hasEnoughPoints
              ? `Score progression across ${points.length} scored interviews`
              : 'Real interview score progression appears after evaluated sessions'}
          </p>
        </div>
        {delta !== null && (
          <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200/70">
            {delta >= 0 ? `+${delta}` : delta} pts trend
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="mt-5 h-44 animate-pulse rounded-xl bg-violet-50/70" />
      ) : !hasEnoughPoints ? (
        <div className="mt-5 flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-violet-200 bg-[#faf9fe] px-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {scoredSessions.length === 0
              ? 'No scored interviews yet'
              : '1 scored interview recorded'}
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Performance tracking will become available after interview evaluation is implemented and at least two scored interviews are recorded.
          </p>
        </div>
      ) : (
        <div className="mt-5">
          <svg
            viewBox={`0 0 ${width} ${height + 24}`}
            className="w-full overflow-visible"
            aria-label="Interview performance trend chart"
          >
            <defs>
              <linearGradient id="dash-area-purple" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="dash-line-purple" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#C026D3" />
              </linearGradient>
            </defs>

            {[25, 50, 75, 100].map((val) => {
              const y = padY + ((maxScore - val) / (maxScore - minScore)) * innerH;
              return (
                <g key={val}>
                  <line
                    x1={padX}
                    y1={y}
                    x2={width - padX}
                    y2={y}
                    stroke="#E9E5F8"
                    strokeDasharray="4 4"
                  />
                  <text x={0} y={y + 4} fill="#94A3B8" fontSize="10" fontWeight="500">
                    {val}
                  </text>
                </g>
              );
            })}

            <path d={areaPath} fill="url(#dash-area-purple)" />

            <path
              d={linePath}
              fill="none"
              stroke="url(#dash-line-purple)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.map((pt) => (
              <g key={pt.id}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="5"
                  fill="#FFFFFF"
                  stroke="#7C3AED"
                  strokeWidth="2.5"
                />
                <text
                  x={pt.x}
                  y={height + 10}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="11"
                  fontWeight="500"
                >
                  {pt.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
