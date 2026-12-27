import React, { useCallback, useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { NeonSwirlBackground } from './components/NeonSwirlBackground';
import { DashboardPreview } from './components/DashboardPreview';
import { FeaturesSection } from './components/FeaturesSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { CapabilitiesSection } from './components/CapabilitiesSection';
import { AnalyticsSection } from './components/AnalyticsSection';
import { CtaSection } from './components/CtaSection';
import { Footer } from './components/Footer';
import { AuthenticatedLayout } from './components/dashboard/AuthenticatedLayout';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { WorkspaceModulePage } from './components/dashboard/WorkspaceModulePage';
import { InterviewPage } from './components/interview/InterviewPage';
import { JobDescriptionAnalyzerPage } from './components/jd/JobDescriptionAnalyzerPage';
import { ResumeAnalyzerPage } from './components/resume/ResumeAnalyzerPage';
import { ResumeBuilderPage } from './components/resume-builder/ResumeBuilderPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { RegisterPage } from './components/auth/RegisterPage';
import { LoginPage } from './components/auth/LoginPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './components/auth/ResetPasswordPage';
import { AccountPage } from './components/auth/AccountPage';

const ROUTE_TO_SIDEBAR_ID = {
  dashboard: 'dashboard',
  interview: 'mock-interviews',
  'resume-analyzer': 'resume-analyzer',
  'resume-builder': 'resume-builder',
  'jd-analyzer': 'jd-analyzer',
  'performance-analytics': 'performance-analytics',
  'interview-history': 'interview-history',
  account: 'profile-settings',
};

const SIDEBAR_ID_TO_PATH = {
  dashboard: '/dashboard',
  'mock-interviews': '/interview',
  'resume-analyzer': '/resume-analyzer',
  'resume-builder': '/resume-builder',
  'jd-analyzer': '/jd-analyzer',
  'performance-analytics': '/performance-analytics',
  'interview-history': '/interview-history',
  'profile-settings': '/account',
};

const PROTECTED_ROUTES = new Set(Object.keys(ROUTE_TO_SIDEBAR_ID));
const GUEST_ONLY_ROUTES = new Set(['login', 'register']);

function getCurrentRoute() {
  const rawPath = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const rawHash = window.location.hash.toLowerCase().replace(/^#/, '').replace(/\/+$/, '');
  const routeTarget = rawHash.startsWith('/') ? rawHash : rawPath;

  if (routeTarget === '/register' || rawHash === 'register') return 'register';
  if (routeTarget === '/login' || rawHash === 'login') return 'login';
  if (routeTarget === '/forgot-password' || rawHash === 'forgot-password') return 'forgot-password';
  if (routeTarget === '/reset-password' || rawHash === 'reset-password') return 'reset-password';
  if (routeTarget === '/account' || rawHash === 'account') return 'account';
  if (routeTarget === '/resume-analyzer' || rawHash === 'resume-analyzer') return 'resume-analyzer';
  if (routeTarget === '/resume-builder' || rawHash === 'resume-builder') return 'resume-builder';
  if (routeTarget === '/jd-analyzer' || rawHash === 'jd-analyzer') return 'jd-analyzer';
  if (routeTarget === '/performance-analytics' || rawHash === 'performance-analytics') {
    return 'performance-analytics';
  }
  if (routeTarget === '/interview-history' || rawHash === 'interview-history') {
    return 'interview-history';
  }
  if (routeTarget === '/interview' || rawHash === 'interview') return 'interview';
  if (routeTarget === '/dashboard' || rawHash === 'dashboard') return 'dashboard';
  return 'landing';
}

function AppRouter() {
  const { isAuthenticated, isAuthLoading, logout } = useAuth();
  const [currentRoute, setCurrentRoute] = useState(getCurrentRoute);
  const [inLiveRoom, setInLiveRoom] = useState(false);
  const [activeInterviewSession, setActiveInterviewSession] = useState(null);

  const navigate = useCallback((path) => {
    window.history.pushState({}, '', path);
    const nextRoute = getCurrentRoute();
    setCurrentRoute(nextRoute);
    if (nextRoute !== 'interview') {
      setInLiveRoom(false);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handleRouteChange = () => {
      const nextRoute = getCurrentRoute();
      setCurrentRoute(nextRoute);
      if (nextRoute !== 'interview') {
        setInLiveRoom(false);
      }
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  useEffect(() => {
    if (isAuthLoading) return;
    if (PROTECTED_ROUTES.has(currentRoute) && !isAuthenticated) {
      navigate('/login');
    } else if (GUEST_ONLY_ROUTES.has(currentRoute) && isAuthenticated) {
      navigate('/dashboard');
    }
  }, [currentRoute, isAuthLoading, isAuthenticated, navigate]);

  const handleLogout = async () => {
    setInLiveRoom(false);
    setActiveInterviewSession(null);
    await logout();
    navigate('/');
  };

  const handleSelectSidebarNav = (itemId) => {
    const targetPath = SIDEBAR_ID_TO_PATH[itemId];
    if (targetPath) {
      navigate(targetPath);
    }
  };

  if (isAuthLoading && (PROTECTED_ROUTES.has(currentRoute) || GUEST_ONLY_ROUTES.has(currentRoute))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f3fb] text-slate-700">
        <div className="flex items-center gap-3 rounded-2xl border border-violet-100 bg-white px-6 py-4 shadow-xs">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" />
          <span className="text-sm font-semibold">Restoring your session...</span>
        </div>
      </div>
    );
  }

  if (currentRoute === 'register') {
    return <RegisterPage onNavigate={navigate} />;
  }

  if (currentRoute === 'login') {
    return <LoginPage onNavigate={navigate} />;
  }

  if (currentRoute === 'forgot-password') {
    return <ForgotPasswordPage onNavigate={navigate} />;
  }

  if (currentRoute === 'reset-password') {
    return <ResetPasswordPage onNavigate={navigate} />;
  }

  // Dedicated full-screen interview room when candidate enters the live session
  if (currentRoute === 'interview' && inLiveRoom) {
    return (
      <InterviewPage
        onBackToDashboard={() => navigate('/dashboard')}
        onOpenResumeAnalyzer={() => navigate('/resume-analyzer')}
        inLiveRoom={inLiveRoom}
        onEnterLiveRoom={() => setInLiveRoom(true)}
        onExitLiveRoom={() => setInLiveRoom(false)}
        interviewSession={activeInterviewSession}
        onSessionChange={setActiveInterviewSession}
      />
    );
  }

  // Standardized authenticated application shell for all logged-in feature pages
  if (PROTECTED_ROUTES.has(currentRoute)) {
    const activeSidebarId = ROUTE_TO_SIDEBAR_ID[currentRoute] || 'dashboard';

    let pageContent = null;
    if (currentRoute === 'dashboard') {
      pageContent = (
        <DashboardPage
          embedded
          onLogout={handleLogout}
          onStartInterview={() => navigate('/interview')}
          onOpenResumeAnalyzer={() => navigate('/resume-analyzer')}
          onOpenAccount={() => navigate('/account')}
          onSelectNav={handleSelectSidebarNav}
        />
      );
    } else if (currentRoute === 'resume-analyzer') {
      pageContent = (
        <ResumeAnalyzerPage
          embedded
          onBackToDashboard={() => navigate('/dashboard')}
        />
      );
    } else if (currentRoute === 'interview') {
      pageContent = (
        <InterviewPage
          embedded
          onBackToDashboard={() => navigate('/dashboard')}
          onOpenResumeAnalyzer={() => navigate('/resume-analyzer')}
          inLiveRoom={inLiveRoom}
          onEnterLiveRoom={() => setInLiveRoom(true)}
          onExitLiveRoom={() => setInLiveRoom(false)}
          interviewSession={activeInterviewSession}
          onSessionChange={setActiveInterviewSession}
        />
      );
    } else if (currentRoute === 'account') {
      pageContent = (
        <AccountPage
          embedded
          onBackToDashboard={() => navigate('/dashboard')}
          onOpenResumeAnalyzer={() => navigate('/resume-analyzer')}
          onLogout={handleLogout}
        />
      );
    } else if (currentRoute === 'resume-builder') {
      pageContent = (
        <ResumeBuilderPage
          onOpenResumeAnalyzer={() => navigate('/resume-analyzer')}
          onBackToDashboard={() => navigate('/dashboard')}
        />
      );
    } else if (currentRoute === 'jd-analyzer') {
      pageContent = (
        <JobDescriptionAnalyzerPage
          onOpenResumeAnalyzer={() => navigate('/resume-analyzer')}
          onBackToDashboard={() => navigate('/dashboard')}
        />
      );
    } else {
      pageContent = (
        <WorkspaceModulePage
          moduleId={currentRoute}
          onStartInterview={() => navigate('/interview')}
          onOpenResumeAnalyzer={() => navigate('/resume-analyzer')}
          onBackToDashboard={() => navigate('/dashboard')}
        />
      );
    }

    return (
      <AuthenticatedLayout
        activeNav={activeSidebarId}
        onSelectNav={handleSelectSidebarNav}
        onLogout={handleLogout}
        onOpenAccount={() => navigate('/account')}
      >
        {pageContent}
      </AuthenticatedLayout>
    );
  }

  return (
    <div id="top" className="min-h-screen bg-[#05060c] text-white">
      <Navbar onNavigate={navigate} />

      <main>
        {/* Hero section with signature left-side neon fiber-optic swirl */}
        <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
          <NeonSwirlBackground />

          <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 flex justify-center">
                <span className="neon-outline-pill inline-flex items-center rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                  NEXT-GEN AI INTERVIEW PLATFORM
                </span>
              </div>

              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-[4rem] lg:leading-[1.08]">
                Prepare Smarter. Perform Better.
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300/90 sm:text-lg">
                Your personal AI interview coach. Analyze your resume, practice personalized
                interviews, and turn your potential into confidence.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                <a
                  href="/register"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/register');
                  }}
                  className="btn-neon-gradient rounded-full px-7 py-3 text-sm font-semibold text-white"
                >
                  Get Started Free
                </a>
                <a
                  href="#preview"
                  className="neon-outline-pill inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-slate-100 transition hover:text-white"
                >
                  <span>Explore Platform</span>
                  <svg
                    className="h-4 w-4 text-fuchsia-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </a>
              </div>
            </div>

            <DashboardPreview />
          </div>
        </section>

        <FeaturesSection />
        <HowItWorksSection />
        <CapabilitiesSection />
        <AnalyticsSection />
        <CtaSection />
      </main>

      <Footer />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default App;
