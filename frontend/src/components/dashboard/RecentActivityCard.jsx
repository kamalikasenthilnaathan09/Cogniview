import React from 'react';
import { SAMPLE_RECENT_SESSIONS } from './dashboardData';

export function RecentActivityCard() {
  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-6 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.14)]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">Recent Activity</h2>
          <p className="mt-0.5 text-xs text-slate-500">Sample placeholder interview sessions</p>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
          Mock History
        </span>
      </div>

      <ul className="mt-4 divide-y divide-slate-100">
        {SAMPLE_RECENT_SESSIONS.map((session) => (
          <li
            key={session.id}
            className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-800">{session.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {session.type} &bull; {session.date}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700 ring-1 ring-violet-200/70">
              {session.score}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
