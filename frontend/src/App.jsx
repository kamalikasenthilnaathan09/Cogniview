import React, { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { NeonSwirlBackground } from './components/NeonSwirlBackground';
import { DashboardPreview } from './components/DashboardPreview';
import { FeaturesSection } from './components/FeaturesSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { CapabilitiesSection } from './components/CapabilitiesSection';
import { AnalyticsSection } from './components/AnalyticsSection';
import { CtaSection } from './components/CtaSection';
import { Footer } from './components/Footer';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { InterviewPage } from './components/interview/InterviewPage';

function getCurrentRoute() {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path === '/interview' || path === '/interview/' || hash === '#/interview' || hash === '#interview') {
    return 'interview';
  }
  if (path === '/dashboard' || path === '/dashboard/' || hash === '#/dashboard' || hash === '#dashboard') {
    return 'dashboard';
  }
  return 'landing';
}

export function App() {
  const [currentRoute, setCurrentRoute] = useState(getCurrentRoute);

  useEffect(() => {
    const handleRouteChange = () => {
      setCurrentRoute(getCurrentRoute());
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  const handleOpenInterview = () => {
    window.history.pushState({}, '', '/interview');
    setCurrentRoute('interview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToDashboard = () => {
    window.history.pushState({}, '', '/dashboard');
    setCurrentRoute('dashboard');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = () => {
    window.history.pushState({}, '', '/');
    setCurrentRoute('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (currentRoute === 'interview') {
    return <InterviewPage onBackToDashboard={handleBackToDashboard} />;
  }

  if (currentRoute === 'dashboard') {
    return <DashboardPage onLogout={handleLogout} onStartInterview={handleOpenInterview} />;
  }

  return (
    <div id="top" className="min-h-screen bg-[#05060c] text-white">
      <Navbar />

      <main>
        {/* Hero section with signature left-side neon fiber-optic swirl */}
        <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
          <NeonSwirlBackground />

          <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mx-auto max-w-3xl text-center">
              {/* Small outlined badge above heading */}
              <div className="mb-6 flex justify-center">
                <span className="neon-outline-pill inline-flex items-center rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200">
                  NEXT-GEN AI INTERVIEW PLATFORM
                </span>
              </div>

              {/* Large, bold, centered heading */}
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-[4rem] lg:leading-[1.08]">
                Prepare Smarter. Perform Better.
              </h1>

              {/* Supporting text */}
              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300/90 sm:text-lg">
                Your personal AI interview coach. Analyze your resume, practice personalized
                interviews, and turn your potential into confidence.
              </p>

              {/* Two CTA buttons */}
              <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
                <a
                  href="#get-started"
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

            {/* Floating Cogniview dashboard preview */}
            <DashboardPreview />
          </div>
        </section>

        {/* Below-the-hero sections */}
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

export default App;
