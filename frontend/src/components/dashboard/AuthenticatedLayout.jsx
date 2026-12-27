import React, { useState } from 'react';
import { DashboardSidebar } from './DashboardSidebar';
import { DashboardTopNav } from './DashboardTopNav';

export function AuthenticatedLayout({
  activeNav,
  onSelectNav,
  onLogout,
  onOpenAccount,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f4f3fb] text-slate-900">
      <div className="flex min-h-screen">
        <DashboardSidebar
          activeItem={activeNav}
          onSelectItem={onSelectNav}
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
            onSelectItem={onSelectNav}
            onOpenAccount={onOpenAccount}
          />

          <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
