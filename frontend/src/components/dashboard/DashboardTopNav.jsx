import React from 'react';
import { SIDEBAR_NAV_ITEMS } from './dashboardData';

export function DashboardTopNav({ activeItem, onOpenMobile, onSelectItem }) {
  const activeLabel =
    SIDEBAR_NAV_ITEMS.find((item) => item.id === activeItem)?.label || 'Dashboard';

  return (
    <header className="sticky top-0 z-30 border-b border-violet-100/80 bg-white/85 px-4 py-3.5 backdrop-blur-md sm:px-8">
      <div className="flex items-center justify-between gap-4">
        {/* Left: mobile menu button + breadcrumb/title */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobile}
            className="inline-flex items-center justify-center rounded-xl border border-violet-100 bg-violet-50/70 p-2 text-violet-700 hover:bg-violet-100 lg:hidden"
            aria-label="Open navigation menu"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
              <span>Cogniview</span>
              <span>/</span>
              <span className="text-violet-600">{activeLabel}</span>
            </div>
            <h1 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
              {activeLabel}
            </h1>
          </div>
        </div>

        {/* Right: sample badge, notification, settings, user avatar */}
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="hidden rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 sm:inline-flex">
            UI Preview • Mock Data
          </span>

          <button
            type="button"
            title="Notifications (Preview)"
            className="relative rounded-xl border border-slate-200/80 bg-white p-2 text-violet-600 transition hover:border-violet-200 hover:bg-violet-50"
            aria-label="Notifications"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-fuchsia-500 ring-2 ring-white" />
          </button>

          <button
            type="button"
            onClick={() => onSelectItem('profile-settings')}
            title="Profile & Settings"
            className="rounded-xl border border-slate-200/80 bg-white p-2 text-violet-600 transition hover:border-violet-200 hover:bg-violet-50"
            aria-label="Settings"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.85}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => onSelectItem('profile-settings')}
            className="flex items-center gap-2.5 rounded-full border border-violet-200/80 bg-violet-50/70 py-1 pr-3 pl-1 transition hover:bg-violet-100/70"
            aria-label="User profile menu"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-500 text-xs font-bold text-white shadow-xs">
              AC
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-xs font-semibold text-slate-800">Alex Candidate</span>
              <span className="block text-[10px] text-slate-500">Sample Profile</span>
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
