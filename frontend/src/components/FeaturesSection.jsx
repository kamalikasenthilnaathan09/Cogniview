import React from 'react';

const FEATURES = [
  {
    title: 'Resume Intelligence',
    description:
      'Parse your resume in seconds to surface skill gaps, project talking points, and role-specific interview focus areas.',
    accent: 'from-cyan-400 to-blue-500',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
      />
    ),
  },
  {
    title: 'Adaptive Mock Interviews',
    description:
      'Practice dynamic interview rounds that adjust follow-up questions based on your answers, seniority, and target company.',
    accent: 'from-blue-400 to-indigo-500',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
      />
    ),
  },
  {
    title: 'Structured Answer Feedback',
    description:
      'Receive clear rubric-based critiques on technical accuracy, STAR storytelling, conciseness, and confidence cues.',
    accent: 'from-indigo-400 to-fuchsia-500',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
      />
    ),
  },
  {
    title: 'Role-Tailored Question Banks',
    description:
      'Prepare across software engineering, data science, product, and behavioral tracks with curated high-signal prompts.',
    accent: 'from-fuchsia-500 to-pink-500',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z"
      />
    ),
  },
  {
    title: 'Readiness Scorecards',
    description:
      'Track your interview readiness index over time with visual skill breakdowns and actionable improvement targets.',
    accent: 'from-cyan-400 to-fuchsia-500',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M13 10V3L4 14h7v7l9-11h-7z"
      />
    ),
  },
  {
    title: 'Distraction-Free Studio',
    description:
      'Train in a calm, focused dark workspace engineered to simulate real interview pacing without unnecessary clutter.',
    accent: 'from-sky-400 to-pink-500',
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
      />
    ),
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <span className="neon-outline-pill inline-block rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-widest text-cyan-300">
          Platform Features
        </span>
        <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Everything you need to walk in{' '}
          <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-pink-500 bg-clip-text text-transparent">
            interview-ready
          </span>
        </h2>
        <p className="mt-4 text-base text-slate-400">
          Built to turn scattered preparation into a structured, measurable coaching loop.
        </p>
      </div>

      <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="glass-card rounded-2xl p-6">
            <div
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${feature.accent} p-[1px]`}
            >
              <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#0a0f22]">
                <svg
                  className="h-5 w-5 text-cyan-300"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={1.8}
                >
                  {feature.icon}
                </svg>
              </div>
            </div>
            <h3 className="font-display mt-5 text-lg font-semibold text-white">{feature.title}</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{feature.description}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
