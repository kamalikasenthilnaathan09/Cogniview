import React from 'react';

const STEPS = [
  {
    step: '01',
    title: 'Upload Resume & Target Role',
    description:
      'Share your resume and select the role or tech stack you are targeting. Cogniview maps your experience to real interview expectations.',
    glow: 'from-cyan-400 to-blue-500',
  },
  {
    step: '02',
    title: 'Practice Personalized Interviews',
    description:
      'Engage in AI-guided mock sessions with tailored technical, behavioral, and follow-up questions generated around your profile.',
    glow: 'from-blue-500 to-indigo-500',
  },
  {
    step: '03',
    title: 'Review Analytics & Improve',
    description:
      'Inspect your performance score, skills breakdown, and progress chart after every round to sharpen weak spots before the real day.',
    glow: 'from-fuchsia-500 to-pink-500',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <span className="neon-outline-pill inline-block rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-widest text-fuchsia-300">
          How Cogniview Works
        </span>
        <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Three focused steps from{' '}
          <span className="bg-gradient-to-r from-cyan-400 to-fuchsia-400 bg-clip-text text-transparent">
            resume to offer
          </span>
        </h2>
        <p className="mt-4 text-base text-slate-400">
          A guided preparation workflow designed to build clarity, speed, and confidence.
        </p>
      </div>

      <div className="relative mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* Subtle horizontal connector on desktop */}
        <div
          className="pointer-events-none absolute top-14 right-16 left-16 hidden h-px bg-gradient-to-r from-cyan-500/40 via-indigo-500/40 to-pink-500/40 md:block"
          aria-hidden="true"
        />

        {STEPS.map((item) => (
          <div key={item.step} className="glass-card relative rounded-2xl p-7">
            <div
              className={`inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${item.glow} text-sm font-bold text-white shadow-[0_0_20px_rgba(56,189,248,0.28)]`}
            >
              {item.step}
            </div>
            <h3 className="font-display mt-5 text-xl font-semibold text-white">{item.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">{item.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
