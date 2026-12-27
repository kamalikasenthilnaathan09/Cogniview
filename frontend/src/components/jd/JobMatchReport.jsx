import React from 'react';

function getScoreTheme(score) {
  if (score >= 75) {
    return {
      badge: 'bg-emerald-50 border-emerald-200 text-emerald-700',
      bar: 'from-emerald-500 to-teal-500',
      label: 'Strong Alignment',
    };
  }
  if (score >= 50) {
    return {
      badge: 'bg-violet-50 border-violet-200 text-violet-700',
      bar: 'from-violet-600 to-fuchsia-600',
      label: 'Moderate Alignment',
    };
  }
  return {
    badge: 'bg-amber-50 border-amber-200 text-amber-800',
    bar: 'from-amber-500 to-orange-500',
    label: 'Needs Tailoring',
  };
}

function SkillPillList({ items, emptyText, pillClass }) {
  if (!items || items.length === 0) {
    return <p className="text-sm text-slate-500">{emptyText}</p>;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item, idx) => (
        <span
          key={`${item}-${idx}`}
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${pillClass}`}
        >
          {item}
        </span>
      ))}
    </div>
  );
}

export function JobMatchReport({
  matchResult,
  jobTitle,
  companyName,
  candidateName,
  onAnalyzeAnother,
}) {
  if (!matchResult) {
    return null;
  }

  const {
    match_score: matchScore,
    match_score_explanation: matchScoreExplanation,
    matching_skills: matchingSkills = [],
    missing_required_skills: missingRequiredSkills = [],
    partially_matching_skills: partiallyMatchingSkills = [],
    experience_compatibility: experienceCompatibility,
    education_compatibility: educationCompatibility,
    candidate_strengths: candidateStrengths = [],
    identified_gaps: identifiedGaps = [],
    resume_improvement_suggestions: resumeImprovementSuggestions = [],
    interview_preparation_topics: interviewPreparationTopics = [],
    disclaimer,
  } = matchResult;

  const theme = getScoreTheme(matchScore);
  const roleHeader =
    [jobTitle, companyName].filter(Boolean).join(' • ') || 'Target Job Description';

  return (
    <div className="space-y-6">
      {/* Match Score Header */}
      <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-sm sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex flex-1 items-start gap-4 sm:items-center">
            <div
              className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 ${theme.badge}`}
            >
              <span className="text-2xl font-extrabold leading-none">
                {matchScore}%
              </span>
              <span className="mt-1 text-[10px] font-semibold uppercase tracking-wide">
                Match
              </span>
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
                  {theme.label}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {roleHeader}
                  {candidateName ? ` • Profile: ${candidateName}` : ''}
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${theme.bar}`}
                  style={{ width: `${Math.min(100, Math.max(0, matchScore))}%` }}
                />
              </div>

              <p className="text-sm leading-relaxed text-slate-600">
                {matchScoreExplanation}
              </p>
            </div>
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onAnalyzeAnother}
              className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100 cursor-pointer"
            >
              Analyze Another Job Description
            </button>
          </div>
        </div>
      </section>

      {/* Skills Breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-3xl border border-emerald-100 bg-white p-5 shadow-sm space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Matching Skills ({matchingSkills.length})
          </h3>
          <SkillPillList
            items={matchingSkills}
            emptyText="No direct skill matches identified."
            pillClass="border-emerald-200 bg-emerald-50 text-emerald-700"
          />
        </section>

        <section className="rounded-3xl border border-amber-100 bg-white p-5 shadow-sm space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Partially Matching Skills ({partiallyMatchingSkills.length})
          </h3>
          <SkillPillList
            items={partiallyMatchingSkills}
            emptyText="No partial skill overlaps listed."
            pillClass="border-amber-200 bg-amber-50 text-amber-800"
          />
        </section>

        <section className="rounded-3xl border border-rose-100 bg-white p-5 shadow-sm space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            Missing Required Skills ({missingRequiredSkills.length})
          </h3>
          <SkillPillList
            items={missingRequiredSkills}
            emptyText="No missing required skills identified."
            pillClass="border-rose-200 bg-rose-50 text-rose-700"
          />
        </section>
      </div>

      {/* Experience & Education Compatibility */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-sm space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-violet-700">
            Experience Compatibility
          </h3>
          <p className="text-sm leading-relaxed text-slate-700">
            {experienceCompatibility}
          </p>
        </section>

        <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-sm space-y-2">
          <h3 className="text-sm font-bold uppercase tracking-wide text-violet-700">
            Education &amp; Qualification Compatibility
          </h3>
          <p className="text-sm leading-relaxed text-slate-700">
            {educationCompatibility}
          </p>
        </section>
      </div>

      {/* Strengths & Gaps */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-emerald-100 bg-white p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            Candidate Strengths for This Position
          </h3>
          {candidateStrengths.length > 0 ? (
            <ul className="space-y-2">
              {candidateStrengths.map((item, idx) => (
                <li
                  key={idx}
                  className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-3.5 py-2.5 text-sm leading-relaxed text-slate-700"
                >
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No specific strengths highlighted.</p>
          )}
        </section>

        <section className="rounded-3xl border border-amber-100 bg-white p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            Identified Gaps
          </h3>
          {identifiedGaps.length > 0 ? (
            <ul className="space-y-2">
              {identifiedGaps.map((item, idx) => (
                <li
                  key={idx}
                  className="rounded-xl border border-amber-100 bg-amber-50/60 px-3.5 py-2.5 text-sm leading-relaxed text-slate-700"
                >
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No major gaps identified.</p>
          )}
        </section>
      </div>

      {/* Resume Improvements & Interview Prep Topics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            Actionable Resume Improvement Suggestions
          </h3>
          {resumeImprovementSuggestions.length > 0 ? (
            <ol className="list-decimal list-inside space-y-2">
              {resumeImprovementSuggestions.map((item, idx) => (
                <li key={idx} className="text-sm leading-relaxed text-slate-700">
                  {item}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-slate-500">No resume suggestions listed.</p>
          )}
        </section>

        <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-slate-900">
            Suggested Interview Preparation Topics
          </h3>
          {interviewPreparationTopics.length > 0 ? (
            <ul className="space-y-2">
              {interviewPreparationTopics.map((topic, idx) => (
                <li
                  key={idx}
                  className="rounded-xl border border-violet-100 bg-violet-50/60 px-3.5 py-2.5 text-sm font-medium text-slate-800"
                >
                  {topic}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No preparation topics listed.</p>
          )}
        </section>
      </div>

      {/* AI Estimate Disclaimer */}
      <div className="rounded-2xl border border-violet-200 bg-violet-50 p-4 text-xs leading-relaxed text-violet-900">
        <span className="font-bold">AI Estimate Notice: </span>
        {disclaimer ||
          'This score is an AI-generated estimate based on your saved profile and the provided job description, not an official employer ATS score or hiring guarantee.'}
      </div>
    </div>
  );
}
