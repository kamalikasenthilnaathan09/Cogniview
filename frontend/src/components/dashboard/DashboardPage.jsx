import React, { useState } from 'react';
import { DashboardSidebar } from './DashboardSidebar';
import { DashboardTopNav } from './DashboardTopNav';
import { DashboardStats } from './DashboardStats';
import { PerformanceChartCard } from './PerformanceChartCard';
import { RecentActivityCard } from './RecentActivityCard';
import { RecommendedActions } from './RecommendedActions';
import { SIDEBAR_NAV_ITEMS } from './dashboardData';

export function DashboardPage({ onLogout, onStartInterview }) {
  const [activeNav, setActiveNav] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavSelect = (itemId) => {
    if (itemId === 'mock-interviews' && onStartInterview) {
      onStartInterview();
      return;
    }
    setActiveNav(itemId);
  };

  const activeLabel =
    SIDEBAR_NAV_ITEMS.find((item) => item.id === activeNav)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#f4f3fb] text-slate-900">
      <div className="flex min-h-screen">
        <DashboardSidebar
          activeItem={activeNav}
          onSelectItem={handleNavSelect}
          onLogout={onLogout}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        {/* Main workspace with soft purple ambient glow */}
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div
            className="pointer-events-none absolute top-16 left-1/2 h-80 w-[85%] -translate-x-1/2 rounded-full bg-violet-400/15 blur-[100px]"
            aria-hidden="true"
          />

          <DashboardTopNav
            activeItem={activeNav}
            onOpenMobile={() => setMobileMenuOpen(true)}
            onSelectItem={setActiveNav}
          />

          <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-8">
            {/* Subtle indicator when user clicks a sidebar module other than Dashboard */}
            {activeNav !== 'dashboard' && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50/90 px-5 py-3 text-xs text-violet-800">
                <span>
                  Viewing <strong className="font-semibold">{activeLabel}</strong> preview mode.
                  Dashboard overview remains visible below with sample placeholder data.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveNav('dashboard')}
                  className="rounded-full bg-white px-3 py-1 font-semibold text-violet-700 shadow-xs ring-1 ring-violet-200 hover:bg-violet-100/60"
                >
                  Back to Dashboard
                </button>
              </div>
            )}

            {/* Welcome section */}
            <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Welcome back!
                </h2>
                <p className="mt-1 text-sm text-slate-600 sm:text-base">
                  Your journey to interview success continues here.
                </p>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-xs">
                <span className="h-2 w-2 rounded-full bg-violet-500" />
                Sample placeholder metrics shown
              </span>
            </section>

            {/* 4 Statistics cards */}
            <DashboardStats />

            {/* Prominent Start Interview section */}
            <section
              aria-label="Start mock interview"
              className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 p-6 text-white shadow-[0_20px_50px_-15px_rgba(124,58,237,0.45)] sm:p-8"
            >
              <div
                className="pointer-events-none absolute -top-16 -right-12 h-56 w-56 rounded-full bg-white/15 blur-2xl"
                aria-hidden="true"
              />
              <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-xl">
                  <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-100 backdrop-blur-xs">
                    AI Mock Studio
                  </span>
                  <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                    Ready for your next interview?
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-violet-100/95 sm:text-base">
                    Practice smarter with personalized AI-powered mock interviews.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => (onStartInterview ? onStartInterview() : setActiveNav('mock-interviews'))}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-bold text-violet-700 shadow-lg transition hover:-translate-y-0.5 hover:bg-violet-50"
                >
                  <span>Start New Interview</span>
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.3}
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </button>
              </div>
            </section>

            {/* Performance Overview + Recent Activity */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <PerformanceChartCard />
              </div>
              <div className="lg:col-span-5">
                <RecentActivityCard />
              </div>
            </div>

            {/* Recommended Actions */}
            <RecommendedActions onSelectNav={handleNavSelect} />
          </main>
        </div>
      </div>
    </div>
  );
}
