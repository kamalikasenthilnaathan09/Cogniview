import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardSidebar } from './DashboardSidebar';
import { DashboardTopNav } from './DashboardTopNav';
import { DashboardStats } from './DashboardStats';
import { InterviewActivityChartCard } from './InterviewActivityChartCard';
import { InterviewStatusModeCard } from './InterviewStatusModeCard';
import { PerformanceChartCard } from './PerformanceChartCard';
import { RecentActivityCard } from './RecentActivityCard';
import { SIDEBAR_NAV_ITEMS } from './dashboardData';
import { getInterviewHistory } from '../../services/interviewApi';
import { useAuth } from '../../context/AuthContext';

export function DashboardPage({
  onLogout,
  onStartInterview,
  onOpenResumeAnalyzer,
  onOpenAccount,
  onSelectNav,
  embedded = false,
}) {
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const [activeNav, setActiveNav] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [sessions, setSessions] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const loadInterviewHistory = useCallback(async () => {
    if (!isAuthenticated) {
      setSessions([]);
      setIsLoadingHistory(false);
      return;
    }

    setIsLoadingHistory(true);
    setHistoryError('');
    try {
      const res = await getInterviewHistory();
      setSessions(Array.isArray(res.sessions) ? res.sessions : []);
    } catch (error) {
      setHistoryError(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to load your interview history.'
      );
    } finally {
      setIsLoadingHistory(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthLoading) return;
    loadInterviewHistory();
  }, [isAuthLoading, loadInterviewHistory]);

  const statsSummary = useMemo(() => {
    const totalSessions = sessions.length;
    const completedCount = sessions.filter((s) => s.status === 'completed').length;
    const inProgressCount = sessions.filter((s) => s.status === 'in_progress').length;
    const configuredCount = sessions.filter((s) => s.status === 'configured').length;
    const scoredSessions = sessions.filter(
      (s) => typeof s.overall_score === 'number' && !Number.isNaN(s.overall_score)
    );
    const scoredCount = scoredSessions.length;
    const averageScore =
      scoredCount > 0
        ? Math.round(
            (scoredSessions.reduce((sum, s) => sum + s.overall_score, 0) / scoredCount) * 10
          ) / 10
        : null;

    return {
      totalSessions,
      completedCount,
      inProgressCount,
      configuredCount,
      scoredCount,
      averageScore,
    };
  }, [sessions]);

  const handleNavSelect = (itemId) => {
    if (onSelectNav) {
      onSelectNav(itemId);
      return;
    }
    if (itemId === 'mock-interviews' && onStartInterview) {
      onStartInterview();
      return;
    }
    if (itemId === 'resume-analyzer' && onOpenResumeAnalyzer) {
      onOpenResumeAnalyzer();
      return;
    }
    if (itemId === 'profile-settings' && onOpenAccount) {
      onOpenAccount();
      return;
    }
    setActiveNav(itemId);
  };

  const activeLabel =
    SIDEBAR_NAV_ITEMS.find((item) => item.id === activeNav)?.label || 'Dashboard';

  const dashboardMain = (
    <div className="space-y-6">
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
                  {user?.full_name ? `Welcome back, ${user.full_name.split(' ')[0]}!` : 'Welcome back!'}
                </h2>
                <p className="mt-1 text-sm text-slate-600 sm:text-base">
                  Your journey to interview success continues here.
                </p>
              </div>
              <button
                type="button"
                onClick={loadInterviewHistory}
                disabled={isLoadingHistory}
                className="inline-flex w-fit items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-xs transition hover:bg-violet-50 disabled:opacity-60"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {isLoadingHistory ? 'Syncing sessions...' : `${statsSummary.totalSessions} session${statsSummary.totalSessions === 1 ? '' : 's'} synced`}
              </button>
            </section>

            {historyError && (
              <div
                role="alert"
                data-testid="dashboard-history-error"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-xs text-rose-700"
              >
                <span>{historyError}</span>
                <button
                  type="button"
                  onClick={loadInterviewHistory}
                  className="rounded-full bg-white px-3 py-1 font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100/60"
                >
                  Retry
                </button>
              </div>
            )}

            {/* 4 Statistics cards */}
            <DashboardStats summary={statsSummary} isLoading={isLoadingHistory} />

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
                <PerformanceChartCard sessions={sessions} isLoading={isLoadingHistory} />
              </div>
              <div className="lg:col-span-5">
                <RecentActivityCard
                  sessions={sessions}
                  isLoading={isLoadingHistory}
                  error={historyError}
                  onStartInterview={onStartInterview}
                />
              </div>
            </div>

            {/* Real-Data Activity & Status/Mode Analytics */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <InterviewActivityChartCard sessions={sessions} isLoading={isLoadingHistory} />
              </div>
              <div className="lg:col-span-6">
                <InterviewStatusModeCard sessions={sessions} isLoading={isLoadingHistory} />
              </div>
            </div>
    </div>
  );

  if (embedded) {
    return dashboardMain;
  }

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
        <div className="relative flex min-w-0 flex-1 flex-col">
          <div
            className="pointer-events-none absolute top-16 left-1/2 h-80 w-[85%] -translate-x-1/2 rounded-full bg-violet-400/15 blur-[100px]"
            aria-hidden="true"
          />
          <DashboardTopNav
            activeItem={activeNav}
            onOpenMobile={() => setMobileMenuOpen(true)}
            onSelectItem={setActiveNav}
            onOpenAccount={onOpenAccount}
          />
          <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {dashboardMain}
          </main>
        </div>
      </div>
    </div>
  );
}
