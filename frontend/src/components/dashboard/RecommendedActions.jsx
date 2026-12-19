import React from 'react';
import { RECOMMENDED_ACTIONS } from './dashboardData';

function ActionIcon({ id }) {
  const icons = {
    'analyze-resume': (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    ),
    'explore-jd': (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
      />
    ),
    'practice-tech': (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
      />
    ),
    'view-roadmap': (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"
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

export function RecommendedActions({ onSelectNav }) {
  return (
    <section aria-label="Recommended actions">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Recommended Actions</h2>
          <p className="text-xs text-slate-500">
            Jump into your next preparation module
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {RECOMMENDED_ACTIONS.map((action) => (
          <button
            key={action.id}
            type="button"
            onClick={() => onSelectNav(action.targetNav)}
            className="group flex flex-col justify-between rounded-2xl border border-violet-100 bg-white p-5 text-left shadow-[0_8px_28px_-10px_rgba(124,58,237,0.12)] transition-all hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-[0_14px_34px_-12px_rgba(124,58,237,0.22)]"
          >
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-fuchsia-50 ring-1 ring-violet-200/70">
                <ActionIcon id={action.id} />
              </div>
              <h3 className="font-display mt-4 text-sm font-bold text-slate-900">
                {action.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                {action.description}
              </p>
            </div>

            <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-600 group-hover:text-violet-700">
              <span>{action.cta}</span>
              <svg
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.2}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
