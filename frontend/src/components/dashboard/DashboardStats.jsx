import React from 'react';

function StatIcon({ id }) {
  const icons = {
    total: (
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
    ),
    completed: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    ),
    active: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    ),
    'avg-score': (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
      />
    ),
  };

  return (
    <svg
      className="h-5 w-5 text-violet-600"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.9}
      aria-hidden="true"
    >
      {icons[id]}
    </svg>
  );
}

export function DashboardStats({ summary, isLoading }) {
  const cards = [
    {
      id: 'total',
      label: 'Total Sessions',
      value: isLoading ? '—' : String(summary.totalSessions),
      subtext: `${summary.scoredCount} scored session${summary.scoredCount === 1 ? '' : 's'}`,
      badge: 'Account History',
    },
    {
      id: 'completed',
      label: 'Completed Interviews',
      value: isLoading ? '—' : String(summary.completedCount),
      subtext:
        summary.totalSessions > 0
          ? `${summary.completedCount} of ${summary.totalSessions} finished`
          : 'No sessions completed yet',
      badge: 'Completed',
    },
    {
      id: 'active',
      label: 'In-Progress & Configured',
      value: isLoading ? '—' : String(summary.inProgressCount + summary.configuredCount),
      subtext: `${summary.inProgressCount} in progress • ${summary.configuredCount} configured`,
      badge: 'Active Queue',
    },
    {
      id: 'avg-score',
      label: 'Average Interview Score',
      value: isLoading
        ? '—'
        : summary.averageScore !== null
          ? `${summary.averageScore} / 100`
          : 'Pending evaluation',
      subtext:
        summary.scoredCount > 0
          ? `Based on ${summary.scoredCount} scored interview${summary.scoredCount === 1 ? '' : 's'}`
          : 'Scores appear once evaluated',
      badge: summary.scoredCount > 0 ? 'Scored' : 'Unscored',
    },
  ];

  return (
    <section
      aria-label="Interview statistics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cards.map((stat) => (
        <div
          key={stat.id}
          className="rounded-2xl border border-violet-100 bg-white p-5 shadow-[0_8px_28px_-10px_rgba(124,58,237,0.14)] transition hover:-translate-y-0.5 hover:border-violet-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-purple-50 ring-1 ring-violet-200/70">
              <StatIcon id={stat.id} />
            </div>
            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-semibold text-violet-700">
              {stat.badge}
            </span>
          </div>

          <p className="mt-4 text-xs font-medium text-slate-500">{stat.label}</p>
          <p className="font-display mt-1 text-2xl font-bold tracking-tight text-slate-900">
            {stat.value}
          </p>
          <p className="mt-1.5 text-xs font-medium text-violet-600">{stat.subtext}</p>
        </div>
      ))}
    </section>
  );
}
