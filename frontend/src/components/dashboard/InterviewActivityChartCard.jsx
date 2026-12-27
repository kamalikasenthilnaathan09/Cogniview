import React, { useMemo, useState } from 'react';

function toLocalDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toMonthKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function InterviewActivityChartCard({ sessions = [], isLoading = false }) {
  const [rangeMode, setRangeMode] = useState('7d');
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [anchorNow] = useState(() => new Date());

  const chartData = useMemo(() => {
    const validSessions = sessions.filter((s) => {
      if (!s?.created_at) return false;
      const d = new Date(s.created_at);
      return !Number.isNaN(d.getTime());
    });

    if (validSessions.length === 0) {
      return { buckets: [], maxCount: 0, totalInWindow: 0 };
    }

    if (rangeMode === 'monthly') {
      const monthCounts = new Map();
      for (const s of validSessions) {
        const d = new Date(s.created_at);
        const key = toMonthKey(d);
        monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
      }

      const buckets = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(anchorNow.getFullYear(), anchorNow.getMonth() - i, 1);
        const key = toMonthKey(d);
        const label = d.toLocaleDateString('en-US', { month: 'short' });
        const fullLabel = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        buckets.push({
          key,
          label,
          fullLabel,
          count: monthCounts.get(key) || 0,
        });
      }
      const maxCount = Math.max(1, ...buckets.map((b) => b.count));
      const totalInWindow = buckets.reduce((sum, b) => sum + b.count, 0);
      return { buckets, maxCount, totalInWindow };
    }

    // Last 7 days
    const dayCounts = new Map();
    for (const s of validSessions) {
      const d = new Date(s.created_at);
      const key = toLocalDateKey(d);
      dayCounts.set(key, (dayCounts.get(key) || 0) + 1);
    }

    const buckets = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(anchorNow.getFullYear(), anchorNow.getMonth(), anchorNow.getDate() - i);
      const key = toLocalDateKey(d);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const fullLabel = d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      buckets.push({
        key,
        label,
        fullLabel,
        count: dayCounts.get(key) || 0,
      });
    }

    const maxCount = Math.max(1, ...buckets.map((b) => b.count));
    const totalInWindow = buckets.reduce((sum, b) => sum + b.count, 0);
    return { buckets, maxCount, totalInWindow };
  }, [sessions, rangeMode, anchorNow]);

  const hasSessions = sessions.length > 0;
  const activeBucket =
    hoveredIdx !== null && chartData.buckets[hoveredIdx]
      ? chartData.buckets[hoveredIdx]
      : null;

  return (
    <section
      aria-label="Interview activity over time"
      className="rounded-2xl border border-violet-100 bg-white p-6 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.14)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Interview Activity Over Time
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {hasSessions
              ? `${chartData.totalInWindow} session${chartData.totalInWindow === 1 ? '' : 's'} created in ${
                  rangeMode === '7d' ? 'the last 7 days' : 'the last 6 months'
                }`
              : 'Number of mock interviews created over time'}
          </p>
        </div>

        <div className="inline-flex rounded-full border border-violet-100 bg-[#faf9fe] p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setRangeMode('7d')}
            className={`rounded-full px-3 py-1 transition cursor-pointer ${
              rangeMode === '7d'
                ? 'bg-violet-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-violet-700'
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => setRangeMode('monthly')}
            className={`rounded-full px-3 py-1 transition cursor-pointer ${
              rangeMode === 'monthly'
                ? 'bg-violet-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-violet-700'
            }`}
          >
            Monthly
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-5 h-48 animate-pulse rounded-xl bg-violet-50/70" />
      ) : !hasSessions ? (
        <div className="mt-5 flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-violet-200 bg-[#faf9fe] px-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No interview activity yet
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Create your first mock interview session to track your activity over time.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {/* Tooltip bar */}
          <div className="flex min-h-[24px] items-center justify-between text-xs">
            {activeBucket ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-0.5 font-semibold text-violet-700 ring-1 ring-violet-200/70">
                <span>{activeBucket.fullLabel}:</span>
                <span>
                  {activeBucket.count} interview{activeBucket.count === 1 ? '' : 's'}
                </span>
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">
                Hover or tap a bar to inspect session count
              </span>
            )}
            <span className="text-[11px] font-medium text-slate-400">
              Peak: {chartData.maxCount}
            </span>
          </div>

          <div className="grid h-40 grid-cols-7 items-end gap-2 sm:gap-3 pt-2" style={{ gridTemplateColumns: `repeat(${chartData.buckets.length}, minmax(0, 1fr))` }}>
            {chartData.buckets.map((bucket, idx) => {
              const heightPct =
                bucket.count > 0
                  ? Math.max(14, Math.round((bucket.count / chartData.maxCount) * 100))
                  : 4;
              const isHovered = hoveredIdx === idx;
              return (
                <button
                  key={bucket.key}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  title={`${bucket.fullLabel}: ${bucket.count} interview${bucket.count === 1 ? '' : 's'}`}
                  aria-label={`${bucket.fullLabel}: ${bucket.count} interviews`}
                  className="group flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none cursor-pointer"
                >
                  <span className="text-[11px] font-bold text-slate-600">
                    {bucket.count > 0 ? bucket.count : ''}
                  </span>
                  <div className="flex w-full max-w-[38px] flex-1 items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        bucket.count > 0
                          ? isHovered
                            ? 'bg-gradient-to-t from-violet-700 to-fuchsia-500 shadow-sm'
                            : 'bg-gradient-to-t from-violet-600 to-fuchsia-400'
                          : 'bg-violet-100/70'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-slate-500 truncate max-w-full">
                    {bucket.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
