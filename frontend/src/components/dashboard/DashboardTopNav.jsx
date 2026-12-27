import React from 'react';
import { SIDEBAR_NAV_ITEMS } from './dashboardData';
import { NotificationsDropdown } from './NotificationsDropdown';
import { useAuth } from '../../context/AuthContext';

export function DashboardTopNav({ activeItem, onOpenMobile, onSelectItem, onOpenAccount }) {
  const { user } = useAuth();
  const displayName = user?.full_name || 'Alex Candidate';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'AC';
  const EXTRA_LABELS = { 'profile-settings': 'Profile & Settings' };
  const activeLabel =
    SIDEBAR_NAV_ITEMS.find((item) => item.id === activeItem)?.label ||
    EXTRA_LABELS[activeItem] ||
    'Dashboard';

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

        {/* Right: notification, settings, user avatar */}
        <div className="flex items-center gap-2 sm:gap-3">
          <NotificationsDropdown onSelectNav={onSelectItem} />

          <button
            type="button"
            onClick={() => (onOpenAccount ? onOpenAccount() : onSelectItem('profile-settings'))}
            title="Profile & Settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 bg-white text-violet-600 transition hover:border-violet-200 hover:bg-violet-50"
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
            onClick={() => (onOpenAccount ? onOpenAccount() : onSelectItem('profile-settings'))}
            className="flex items-center gap-2.5 rounded-full border border-violet-200/80 bg-violet-50/70 py-1 pr-3 pl-1 transition hover:bg-violet-100/70"
            aria-label="User profile menu"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-500 text-xs font-bold text-white shadow-xs">
              {initials}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-xs font-semibold text-slate-800">{displayName}</span>
              <span className="block text-[10px] text-slate-500">
                {user?.email || 'Candidate Account'}
              </span>
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
