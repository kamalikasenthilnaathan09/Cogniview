import React from 'react';

const STATUS_STYLES = {
  completed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  in_progress: 'bg-amber-50 text-amber-700 ring-amber-200',
  configured: 'bg-violet-50 text-violet-700 ring-violet-200',
};

function formatStatusLabel(status) {
  if (status === 'completed') return 'Completed';
  if (status === 'in_progress') return 'In Progress';
  if (status === 'configured') return 'Configured';
  return status || 'Unknown';
}

function formatModeLabel(mode) {
  if (mode === 'live_video') return 'Live AI Video';
  if (mode === 'chatbot_technical') return 'Chatbot Technical';
  return mode || 'Interview';
}

function formatSessionDate(isoString) {
  if (!isoString) return 'Unknown date';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function RecentActivityCard({ sessions = [], isLoading, error, onStartInterview }) {
  const recentSessions = sessions.slice(0, 5);

  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-6 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.14)]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Recent Activity</h2>
          <p className="mt-0.5 text-xs text-slate-500">Your latest interview sessions</p>
        </div>
        <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
          {isLoading ? 'Loading...' : `${sessions.length} total`}
        </span>
      </div>

      {isLoading ? (
        <div className="mt-5 space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 animate-pulse rounded-xl bg-violet-50/70"
            />
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          Unable to load recent sessions.
        </div>
      ) : recentSessions.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-violet-200 bg-[#faf9fe] px-4 py-7 text-center">
          <p className="text-sm font-semibold text-slate-700">No interview sessions yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Start your first personalized AI interview to see your activity here.
          </p>
          {onStartInterview && (
            <button
              type="button"
              onClick={onStartInterview}
              className="mt-4 rounded-full bg-violet-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
            >
              Start New Interview
            </button>
          )}
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100">
          {recentSessions.map((session) => {
            const hasScore =
              typeof session.overall_score === 'number' && !Number.isNaN(session.overall_score);
            const statusClass =
              STATUS_STYLES[session.status] || 'bg-slate-100 text-slate-600 ring-slate-200';

            return (
              <li
                key={session.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {session.target_role || 'Untitled Interview'}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatModeLabel(session.mode)} &bull; {session.difficulty} &bull;{' '}
                    {formatSessionDate(session.created_at)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ${statusClass}`}
                  >
                    {formatStatusLabel(session.status)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${
                      hasScore
                        ? 'bg-violet-50 text-violet-700 ring-violet-200/70'
                        : 'bg-slate-50 text-slate-500 ring-slate-200/80'
                    }`}
                  >
                    {hasScore ? `${session.overall_score}%` : 'Unscored'}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
