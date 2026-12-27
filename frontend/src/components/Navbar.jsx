import React, { useState } from 'react';
import { CogniviewLogo } from './CogniviewLogo';

const NAV_LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About', href: '#capabilities' },
  { label: 'Login', href: '#get-started' },
];

export function Navbar({ onNavigate }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleAuthNav = (e, path) => {
    if (onNavigate) {
      e.preventDefault();
      setMobileOpen(false);
      onNavigate(path);
    }
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#05060c]/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
        <a href="#top" className="focus:outline-none">
          <CogniviewLogo size={30} />
        </a>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
          {NAV_LINKS.map((item) => (
            <a
              key={item.label}
              href={item.label === 'Login' ? '/login' : item.href}
              onClick={item.label === 'Login' ? (e) => handleAuthNav(e, '/login') : undefined}
              className="text-sm font-medium text-slate-300 transition-colors duration-200 hover:text-white"
            >
              {item.label}
            </a>
          ))}
          <a
            href="/register"
            onClick={(e) => handleAuthNav(e, '/register')}
            className="btn-neon-gradient rounded-full px-5 py-2 text-sm font-semibold text-white"
          >
            Get Started Free
          </a>
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5 hover:text-white md:hidden"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {mobileOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-white/[0.06] bg-[#070914]/95 px-5 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {NAV_LINKS.map((item) => (
              <a
                key={item.label}
                href={item.label === 'Login' ? '/login' : item.href}
                onClick={(e) => {
                  if (item.label === 'Login') {
                    handleAuthNav(e, '/login');
                  } else {
                    setMobileOpen(false);
                  }
                }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/register"
              onClick={(e) => handleAuthNav(e, '/register')}
              className="btn-neon-gradient mt-1 rounded-full px-5 py-2.5 text-center text-sm font-semibold text-white"
            >
              Get Started Free
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
