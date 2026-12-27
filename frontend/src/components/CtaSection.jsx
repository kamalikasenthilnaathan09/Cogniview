import React from 'react';

export function CtaSection() {
  return (
    <section id="get-started" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-white/[0.1] bg-[#090d1f] px-6 py-16 text-center sm:px-12 sm:py-20">
        {/* Atmospheric neon glow behind CTA */}
        <div
          className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-cyan-500/20 blur-[110px]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-fuchsia-500/20 blur-[110px]"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto max-w-2xl">
          <span className="neon-outline-pill inline-block rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-widest text-cyan-300">
            Start Practicing Today
          </span>
          <h2 className="font-display mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            Prepare Smarter.{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-pink-500 bg-clip-text text-transparent">
              Perform Better.
            </span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
            Turn your resume into personalized mock interviews and actionable readiness insights.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <a
              href="/register"
              className="btn-neon-gradient rounded-full px-8 py-3.5 text-sm font-semibold text-white"
            >
              Get Started Free
            </a>
            <a
              href="#preview"
              className="neon-outline-pill rounded-full px-8 py-3.5 text-sm font-semibold text-slate-200 transition hover:text-white"
            >
              Explore Platform
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
