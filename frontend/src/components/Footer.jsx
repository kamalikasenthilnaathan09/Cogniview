import React from 'react';
import { CogniviewLogo } from './CogniviewLogo';

export function Footer() {
  return (
    <footer className="border-t border-white/[0.07] bg-[#04050a]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-center">
        <div>
          <CogniviewLogo size={28} />
          <p className="mt-2.5 text-sm text-slate-400">
            Prepare Smarter. Perform Better. — AI-Powered Interview Preparation.
          </p>
        </div>

        <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-400" aria-label="Footer navigation">
          <a href="#features" className="transition-colors hover:text-white">
            Features
          </a>
          <a href="#how-it-works" className="transition-colors hover:text-white">
            How It Works
          </a>
          <a href="#capabilities" className="transition-colors hover:text-white">
            Capabilities
          </a>
          <a href="#analytics" className="transition-colors hover:text-white">
            Analytics
          </a>
          <a href="#preview" className="transition-colors hover:text-white">
            Platform Preview
          </a>
        </nav>
      </div>

      <div className="border-t border-white/[0.05] py-5 text-center text-xs text-slate-500">
        &copy; {new Date().getFullYear()} Cogniview. All rights reserved.
      </div>
    </footer>
  );
}
