import React from 'react';
import { CogniviewLogo } from './CogniviewLogo';

const SIDEBAR_ITEMS = [
  { label: 'Dashboard', active: false },
  { label: 'Mock Interviews', active: true },
  { label: 'Resume AI', active: false },
  { label: 'Analytics', active: false },
  { label: 'Settings', active: false },
];

const SKILLS = [
  { name: 'Technical Depth', score: 94, gradient: 'from-cyan-400 to-blue-500' },
  { name: 'Communication Clarity', score: 89, gradient: 'from-blue-400 to-indigo-500' },
  { name: 'Problem Solving', score: 92, gradient: 'from-indigo-400 to-purple-500' },
  { name: 'STAR Structure', score: 86, gradient: 'from-fuchsia-500 to-pink-500' },
];

const AI_QUESTIONS = [
  {
    tag: 'Resume-Matched • System Design',
    question: 'How would you design a distributed rate limiter for high-throughput API gateways?',
    status: 'Answered • 94% match',
  },
  {
    tag: 'Follow-Up Probe • Behavioral',
    question: 'Tell me about a time you resolved a production bottleneck under tight deadlines.',
    status: 'Up Next',
  },
];

export function DashboardPreview() {
  return (
    <div id="preview" className="relative mx-auto mt-12 w-full max-w-5xl scroll-mt-24">
      <div className="dashboard-glow-frame">
        <div className="overflow-hidden rounded-[1.15rem] bg-[#090d1e]/95">
          {/* App window top bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#070a17]/90 px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <span className="hidden h-4 w-px bg-white/10 sm:inline-block" />
              <span className="text-xs font-semibold tracking-wide text-slate-200 sm:text-sm">
                Cogniview Core: Interview Intelligence
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-[11px] font-medium text-cyan-300">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
              AI Coach Preview
            </div>
          </div>

          {/* Main dashboard body */}
          <div className="grid grid-cols-1 lg:grid-cols-[185px_1fr]">
            {/* Slim left sidebar */}
            <aside className="hidden border-r border-white/[0.07] bg-[#060916]/80 p-4 lg:flex lg:flex-col lg:justify-between">
              <div>
                <div className="mb-6 px-2">
                  <CogniviewLogo size={22} showText={false} />
                </div>
                <ul className="space-y-1.5">
                  {SIDEBAR_ITEMS.map((item) => (
                    <li
                      key={item.label}
                      className={`rounded-lg px-3 py-2 text-xs font-medium ${
                        item.active
                          ? 'border border-cyan-400/30 bg-gradient-to-r from-cyan-500/15 to-fuchsia-500/15 text-white shadow-[0_0_15px_rgba(0,229,255,0.12)]'
                          : 'text-slate-400'
                      }`}
                    >
                      {item.label}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                <p className="text-[11px] font-medium text-slate-400">Target Role</p>
                <p className="mt-0.5 text-xs font-semibold text-white">Senior Full-Stack AI</p>
              </div>
            </aside>

            {/* Analytics & interview workspace */}
            <div className="p-4 sm:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                {/* 1. Interview Progress */}
                <div className="rounded-xl border border-white/[0.08] bg-[#0d1328]/85 p-4 md:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                        Interview Progress
                      </p>
                      <h3 className="mt-0.5 text-sm font-semibold text-white">
                        Round 3 of 4 • System Design &amp; Behavioral
                      </h3>
                    </div>
                    <span className="rounded-full bg-cyan-500/15 px-2.5 py-1 text-xs font-bold text-cyan-300">
                      78%
                    </span>
                  </div>

                  <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-fuchsia-500 shadow-[0_0_12px_rgba(34,211,238,0.6)]"
                      style={{ width: '78%' }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>4 / 5 competencies evaluated</span>
                    <span className="text-slate-300">Avg. response pace: 138 wpm</span>
                  </div>
                </div>

                {/* 2. Performance Score */}
                <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0d1328]/85 p-4 md:col-span-5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-fuchsia-400">
                      Performance Score
                    </p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-display text-3xl font-extrabold text-white">92</span>
                      <span className="text-xs text-slate-400">/ 100</span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-emerald-400">
                      +14% vs. last session
                    </p>
                  </div>

                  {/* Radial SVG gauge */}
                  <div className="relative flex h-20 w-20 items-center justify-center">
                    <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                      <defs>
                        <linearGradient id="score-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#00F5FF" />
                          <stop offset="100%" stopColor="#EC4899" />
                        </linearGradient>
                      </defs>
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke="rgba(148,163,184,0.16)"
                        strokeWidth="7"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r="32"
                        fill="none"
                        stroke="url(#score-ring)"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray="201"
                        strokeDashoffset="16"
                      />
                    </svg>
                    <span className="absolute text-xs font-bold text-cyan-200">Top 8%</span>
                  </div>
                </div>

                {/* 3. AI-Generated Questions */}
                <div className="rounded-xl border border-white/[0.08] bg-[#0d1328]/85 p-4 md:col-span-6">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                      AI-Generated Questions
                    </p>
                    <span className="text-[11px] text-slate-400">Tailored to Resume</span>
                  </div>
                  <div className="space-y-2.5">
                    {AI_QUESTIONS.map((q) => (
                      <div
                        key={q.question}
                        className="rounded-lg border border-white/[0.06] bg-[#080c1c]/90 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-semibold text-fuchsia-300">{q.tag}</span>
                          <span className="text-cyan-300">{q.status}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                          &ldquo;{q.question}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Skills Analysis */}
                <div className="rounded-xl border border-white/[0.08] bg-[#0d1328]/85 p-4 md:col-span-6">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-fuchsia-400">
                      Skills Analysis
                    </p>
                    <span className="text-[11px] text-slate-400">Live Rubric</span>
                  </div>
                  <div className="space-y-3">
                    {SKILLS.map((skill) => (
                      <div key={skill.name}>
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="text-slate-300">{skill.name}</span>
                          <span className="font-semibold text-white">{skill.score}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${skill.gradient}`}
                            style={{ width: `${skill.score}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5. Progress Chart */}
                <div className="rounded-xl border border-white/[0.08] bg-[#0d1328]/85 p-4 md:col-span-12">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                        Progress Chart
                      </p>
                      <p className="text-xs text-slate-400">
                        Interview readiness trajectory across recent mock sessions
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-[11px] text-slate-300">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-cyan-400" />
                        Overall Score
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-pink-500" />
                        Clarity Index
                      </span>
                    </div>
                  </div>

                  <svg
                    viewBox="0 0 640 120"
                    className="mt-2 h-28 w-full overflow-visible"
                    aria-label="Mock interview progress chart"
                  >
                    <defs>
                      <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00F5FF" stopOpacity="0.28" />
                        <stop offset="100%" stopColor="#00F5FF" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="chart-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#00F5FF" />
                        <stop offset="50%" stopColor="#6366F1" />
                        <stop offset="100%" stopColor="#EC4899" />
                      </linearGradient>
                    </defs>

                    {/* Subtle horizontal grid lines */}
                    {[24, 56, 88].map((y) => (
                      <line
                        key={y}
                        x1="0"
                        y1={y}
                        x2="640"
                        y2={y}
                        stroke="rgba(148,163,184,0.12)"
                        strokeDasharray="4 4"
                      />
                    ))}

                    {/* Area fill */}
                    <path
                      d="M 10 92 C 90 88, 130 70, 210 66 C 290 62, 340 44, 420 42 C 500 40, 560 22, 630 16 L 630 112 L 10 112 Z"
                      fill="url(#chart-fill)"
                    />

                    {/* Main neon curve */}
                    <path
                      d="M 10 92 C 90 88, 130 70, 210 66 C 290 62, 340 44, 420 42 C 500 40, 560 22, 630 16"
                      fill="none"
                      stroke="url(#chart-stroke)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />

                    {/* Secondary clarity curve */}
                    <path
                      d="M 10 98 C 100 94, 150 82, 220 78 C 300 74, 360 58, 430 55 C 510 52, 570 34, 630 28"
                      fill="none"
                      stroke="#EC4899"
                      strokeOpacity="0.6"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                    />

                    {/* Data points */}
                    {[
                      [10, 92],
                      [210, 66],
                      [420, 42],
                      [630, 16],
                    ].map(([cx, cy]) => (
                      <circle
                        key={`${cx}-${cy}`}
                        cx={cx}
                        cy={cy}
                        r="4.5"
                        fill="#090d1e"
                        stroke="#00F5FF"
                        strokeWidth="2.5"
                      />
                    ))}
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
