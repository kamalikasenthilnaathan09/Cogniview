import React, { useMemo } from 'react';

export function InterviewStatusModeCard({ sessions = [], isLoading = false }) {
  const stats = useMemo(() => {
    const total = sessions.length;
    const configured = sessions.filter((s) => s.status === 'configured').length;
    const inProgress = sessions.filter((s) => s.status === 'in_progress').length;
    const completed = sessions.filter((s) => s.status === 'completed').length;
    const liveVideo = sessions.filter((s) => s.mode === 'live_video').length;
    const chatbotTech = sessions.filter((s) => s.mode === 'chatbot_technical').length;

    const statusSegments = [
      { id: 'configured', label: 'Configured', count: configured, color: '#8B5CF6', dotClass: 'bg-violet-500' },
      { id: 'in_progress', label: 'In Progress', count: inProgress, color: '#F59E0B', dotClass: 'bg-amber-500' },
      { id: 'completed', label: 'Completed', count: completed, color: '#10B981', dotClass: 'bg-emerald-500' },
    ];

    const modeBars = [
      {
        id: 'live_video',
        label: 'Live AI Video',
        count: liveVideo,
        pct: total > 0 ? Math.round((liveVideo / total) * 100) : 0,
        barClass: 'from-violet-600 to-indigo-500',
      },
      {
        id: 'chatbot_technical',
        label: 'Chatbot Technical',
        count: chatbotTech,
        pct: total > 0 ? Math.round((chatbotTech / total) * 100) : 0,
        barClass: 'from-fuchsia-600 to-purple-500',
      },
    ];

    return { total, statusSegments, modeBars };
  }, [sessions]);

  const radius = 42;
  const circumference = 2 * Math.PI * radius;

  const arcs = useMemo(() => {
    if (stats.total === 0) return [];
    let accumulated = 0;
    return stats.statusSegments
      .filter((seg) => seg.count > 0)
      .map((seg) => {
        const fraction = seg.count / stats.total;
        const dashLength = fraction * circumference;
        const offset = -accumulated;
        accumulated += dashLength;
        return {
          ...seg,
          dashArray: `${dashLength} ${circumference}`,
          dashOffset: offset,
        };
      });
  }, [stats, circumference]);

  return (
    <section
      aria-label="Interview status and mode breakdown"
      className="rounded-2xl border border-violet-100 bg-white p-6 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.14)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Session Status &amp; Mode Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Real distribution across your {stats.total} recorded session{stats.total === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-5 h-48 animate-pulse rounded-xl bg-violet-50/70" />
      ) : stats.total === 0 ? (
        <div className="mt-5 flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-violet-200 bg-[#faf9fe] px-6 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No interview sessions recorded
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Status and interview mode counts will appear once you configure or start a session.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
          {/* Donut Chart: Status */}
          <div className="flex items-center justify-center gap-5 sm:col-span-6">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 110 110" className="h-full w-full -rotate-90" aria-label="Interview status donut chart">
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#F3F0FF"
                  strokeWidth="14"
                />
                {arcs.map((arc) => (
                  <circle
                    key={arc.id}
                    cx="55"
                    cy="55"
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth="14"
                    strokeDasharray={arc.dashArray}
                    strokeDashoffset={arc.dashOffset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg font-extrabold text-slate-900 leading-none">
                  {stats.total}
                </span>
                <span className="mt-0.5 text-[10px] font-semibold uppercase text-slate-400">
                  Total
                </span>
              </div>
            </div>

            <ul className="space-y-2 text-xs">
              {stats.statusSegments.map((seg) => (
                <li key={seg.id} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-slate-600">
                    <span className={`h-2.5 w-2.5 rounded-full ${seg.dotClass}`} />
                    {seg.label}
                  </span>
                  <span className="font-bold text-slate-900">{seg.count}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Bar Breakdown: Interview Mode */}
          <div className="space-y-3.5 border-t border-slate-100 pt-4 sm:col-span-6 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Interview Modes
            </p>
            {stats.modeBars.map((mode) => (
              <div key={mode.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">{mode.label}</span>
                  <span className="font-bold text-slate-900">
                    {mode.count} <span className="font-normal text-slate-400">({mode.pct}%)</span>
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-violet-50">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${mode.barClass} transition-all duration-300`}
                    style={{ width: `${mode.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
