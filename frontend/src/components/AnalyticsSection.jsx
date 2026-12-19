import React from 'react';

const METRICS = [
  { label: 'Readiness Score', value: '92%', note: 'Consistent upward trend' },
  { label: 'Response Clarity', value: '89%', note: 'Structured STAR framing' },
  { label: 'Skill Coverage', value: '14/16', note: 'Core competencies verified' },
  { label: 'Confidence Gain', value: '+38%', note: 'Across 6 practice rounds' },
];

export function AnalyticsSection() {
  return (
    <section id="analytics" className="relative mx-auto max-w-7xl px-5 py-24 sm:px-8">
      <div className="dashboard-glow-frame">
        <div className="rounded-[1.15rem] bg-[#080c1c]/95 p-7 sm:p-10 lg:p-12">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="neon-outline-pill inline-block rounded-full px-4 py-1 text-xs font-semibold uppercase tracking-widest text-fuchsia-300">
                Performance Analytics
              </span>
              <h2 className="font-display mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Measure your growth after{' '}
                <span className="bg-gradient-to-r from-cyan-400 to-pink-500 bg-clip-text text-transparent">
                  every single session
                </span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-400">
                Cogniview transforms qualitative interview practice into clear visual telemetry—so
                you know exactly which competencies are strong and where to focus your next
                practice round.
              </p>

              <div className="mt-7 grid grid-cols-2 gap-4">
                {METRICS.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-white/[0.08] bg-[#0d1328]/80 p-4"
                  >
                    <p className="text-xs font-medium text-slate-400">{item.label}</p>
                    <p className="font-display mt-1 text-2xl font-bold text-white">{item.value}</p>
                    <p className="mt-1 text-[11px] text-cyan-300">{item.note}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0b1024]/90 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                      Competency Radar Snapshot
                    </p>
                    <p className="mt-0.5 text-sm text-slate-300">
                      Session 1 vs. Session 6 Comparison
                    </p>
                  </div>
                  <span className="rounded-full bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold text-fuchsia-300">
                    +24 pts avg
                  </span>
                </div>

                {/* Clean bar comparison chart */}
                <div className="mt-6 space-y-4">
                  {[
                    { name: 'System Architecture', before: 58, after: 91 },
                    { name: 'Algorithmic Reasoning', before: 64, after: 88 },
                    { name: 'Behavioral Storytelling', before: 52, after: 94 },
                    { name: 'Conciseness & Pacing', before: 61, after: 89 },
                  ].map((row) => (
                    <div key={row.name}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-200">{row.name}</span>
                        <span className="text-slate-400">
                          {row.before}% →{' '}
                          <span className="font-semibold text-cyan-300">{row.after}%</span>
                        </span>
                      </div>
                      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full bg-slate-600/60"
                          style={{ width: `${row.before}%` }}
                        />
                        <div
                          className="relative h-full rounded-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-pink-500"
                          style={{ width: `${row.after}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
