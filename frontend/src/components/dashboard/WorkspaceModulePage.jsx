import React, { useEffect, useState } from 'react';
import { getInterviewHistory } from '../../services/interviewApi';
import { RecentActivityCard } from './RecentActivityCard';
import { PerformanceChartCard } from './PerformanceChartCard';
import { InterviewActivityChartCard } from './InterviewActivityChartCard';
import { InterviewStatusModeCard } from './InterviewStatusModeCard';

const MODULE_INFO = {
  'jd-analyzer': {
    badge: 'Job Description Analyzer',
    title: 'Job Description Analyzer',
    description:
      'Compare target job descriptions against your saved candidate profile to spot keyword gaps and tailor interview prep. This module is scheduled for a future milestone.',
  },
};

export function WorkspaceModulePage({
  moduleId,
  onStartInterview,
  onOpenResumeAnalyzer,
  onBackToDashboard,
}) {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(
    moduleId === 'interview-history' || moduleId === 'performance-analytics'
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (moduleId !== 'interview-history' && moduleId !== 'performance-analytics') {
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError('');

    getInterviewHistory()
      .then((res) => {
        if (!cancelled) {
          setSessions(Array.isArray(res.sessions) ? res.sessions : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error && err.message ? err.message : 'Unable to load history.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [moduleId]);

  if (moduleId === 'interview-history') {
    return (
      <div className="mx-auto max-w-4xl space-y-6">
        <RecentActivityCard
          sessions={sessions}
          isLoading={isLoading}
          error={error}
          onStartInterview={onStartInterview}
        />
      </div>
    );
  }

  if (moduleId === 'performance-analytics') {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <PerformanceChartCard sessions={sessions} isLoading={isLoading} />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <InterviewActivityChartCard sessions={sessions} isLoading={isLoading} />
          <InterviewStatusModeCard sessions={sessions} isLoading={isLoading} />
        </div>
      </div>
    );
  }

  const info = MODULE_INFO[moduleId] || MODULE_INFO['jd-analyzer'];

  return (
    <section className="mx-auto max-w-3xl rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.18)] sm:p-10">
      <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
        {info.badge}
      </span>
      <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
        {info.title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
        {info.description}
      </p>

      <div className="mt-7 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
        <button
          type="button"
          onClick={onOpenResumeAnalyzer}
          className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:brightness-105"
        >
          Open Resume Analyzer
        </button>
        <button
          type="button"
          onClick={onStartInterview}
          className="rounded-full border border-violet-200 bg-violet-50 px-5 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-100"
        >
          Go to Mock Interviews
        </button>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Back to Dashboard
        </button>
      </div>
    </section>
  );
}
