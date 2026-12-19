import React from 'react';

const CAPABILITIES = [
  {
    badge: 'Resume Deep-Dive',
    title: 'Project & Architecture Probing',
    description:
      'Defend your past engineering decisions with AI-generated deep-dive questions tailored to the exact bullet points on your CV.',
    metrics: ['Stack-specific follow-ups', 'Trade-off evaluation'],
  },
  {
    badge: 'Technical & Coding',
    title: 'System Design & Problem Solving',
    description:
      'Practice structuring scalable architectures, explaining time-space trade-offs, and communicating clearly under time pressure.',
    metrics: ['Scalability & API prompts', 'Clarity & edge-case checks'],
  },
  {
    badge: 'Behavioral Mastery',
    title: 'STAR Storytelling Coach',
    description:
      'Turn vague anecdotes into crisp Situation, Task, Action, and Result narratives that resonate with hiring managers.',
    metrics: ['Leadership & conflict scenarios', 'Impact quantification'],
  },
];

export function CapabilitiesSection() {
  return (
    <section id="capabilities" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8">
      <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <span className="neon-outline-pill inline-block rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-widest text-cyan-300">
            AI Interview Capabilities
          </span>
          <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Trained to challenge you like a{' '}
            <span className="bg-gradient-to-r from-cyan-400 via-indigo-400 to-pink-500 bg-clip-text text-transparent">
              real interviewer
            </span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            Generic question lists don&apos;t prepare you for live follow-ups. Cogniview adapts to
            your background and pushes your answers from surface-level to standout.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#preview"
              className="btn-neon-gradient rounded-full px-6 py-2.5 text-sm font-semibold text-white"
            >
              View Live Preview
            </a>
            <a
              href="#analytics"
              className="neon-outline-pill rounded-full px-6 py-2.5 text-sm font-semibold text-slate-200 transition hover:text-white"
            >
              See Analytics
            </a>
          </div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          {CAPABILITIES.map((cap) => (
            <div key={cap.title} className="glass-card rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
                  {cap.badge}
                </span>
                <div className="flex flex-wrap gap-2">
                  {cap.metrics.map((m) => (
                    <span
                      key={m}
                      className="rounded-md bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300"
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>
              <h3 className="font-display mt-4 text-lg font-semibold text-white">{cap.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{cap.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
