import React from 'react';
import { SAMPLE_PERFORMANCE_TREND } from './dashboardData';

export function PerformanceChartCard() {
  const width = 560;
  const height = 180;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const minScore = 60;
  const maxScore = 100;

  const points = SAMPLE_PERFORMANCE_TREND.map((item, idx) => {
    const x = padX + (idx / (SAMPLE_PERFORMANCE_TREND.length - 1)) * innerW;
    const y = padY + ((maxScore - item.score) / (maxScore - minScore)) * innerH;
    return { ...item, x, y };
  });

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`;

  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-6 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.14)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Performance Overview
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Sample interview score progression across 6 mock sessions
          </p>
        </div>
        <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200/70">
          Sample Trend • +23 pts
        </span>
      </div>

      <div className="mt-5">
        <svg
          viewBox={`0 0 ${width} ${height + 24}`}
          className="w-full overflow-visible"
          aria-label="Sample interview performance trend chart"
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

          {/* Horizontal reference grid */}
          {[70, 80, 90, 100].map((val) => {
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

          {/* Area fill */}
          <path d={areaPath} fill="url(#dash-area-purple)" />

          {/* Line */}
          <path
            d={linePath}
            fill="none"
            stroke="url(#dash-line-purple)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Data nodes & labels */}
          {points.map((pt) => (
            <g key={pt.session}>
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
                {pt.session}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
