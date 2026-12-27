import React from 'react';

const RATING_STYLES = {
  Strong: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Good: 'bg-purple-50 text-purple-700 border-purple-200',
  'Needs Improvement': 'bg-amber-50 text-amber-800 border-amber-200',
  Missing: 'bg-rose-50 text-rose-700 border-rose-200',
};

function getScoreBadgeClasses(score) {
  if (score >= 80) {
    return 'bg-emerald-50 border-emerald-200 text-emerald-700';
  }
  if (score >= 60) {
    return 'bg-purple-50 border-purple-200 text-purple-700';
  }
  return 'bg-amber-50 border-amber-200 text-amber-800';
}

export default function ResumeAnalysisReport({
  analysisResult,
  filename,
  fileType,
  isAnalyzing,
  analysisError,
  onRetryAnalysis,
  onAnalyzeAnother,
}) {
  if (isAnalyzing) {
    return (
      <div className="bg-white rounded-3xl border border-purple-100 shadow-sm p-8 text-center space-y-3">
        <div className="w-10 h-10 mx-auto rounded-full border-3 border-purple-200 border-t-purple-600 animate-spin" />
        <h3 className="text-base font-bold text-slate-900">
          Evaluating resume quality with AI...
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Reviewing summary clarity, skills presentation, project descriptions, grammar, and ATS readability.
        </p>
      </div>
    );
  }

  if (analysisError && !analysisResult) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-3xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-rose-900">
            AI Resume Analysis Unavailable
          </h3>
          <p className="text-sm text-rose-700 mt-1">{analysisError}</p>
        </div>
        <div className="flex flex-wrap gap-3 no-print">
          {onRetryAnalysis && (
            <button
              type="button"
              onClick={onRetryAnalysis}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Retry AI Analysis
            </button>
          )}
          {onAnalyzeAnother && (
            <button
              type="button"
              onClick={onAnalyzeAnother}
              className="px-4 py-2 rounded-xl border border-rose-200 bg-white hover:bg-rose-100/50 text-rose-800 text-sm font-semibold transition-colors cursor-pointer"
            >
              Analyze Another Resume
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!analysisResult) {
    return null;
  }

  const {
    overall_score: overallScore,
    scoring_explanation: scoringExplanation,
    strengths = [],
    weaknesses_and_missing: weaknessesAndMissing = [],
    section_evaluations: sectionEvaluations = [],
    improvement_recommendations: improvementRecommendations = [],
    fact_confirmation_note: factConfirmationNote,
  } = analysisResult;

  return (
    <div className="space-y-6">
      {/* Score & Export Header */}
      <div className="bg-white rounded-3xl border border-purple-100 shadow-sm p-6 sm:p-7 print:shadow-none print:border-slate-300">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <div
              className={`shrink-0 w-20 h-20 rounded-2xl border-2 flex flex-col items-center justify-center ${getScoreBadgeClasses(
                overallScore
              )}`}
            >
              <span className="text-2xl font-extrabold leading-none">
                {overallScore}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wide mt-1">
                / 100
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-700">
                  AI Resume Evaluation
                </span>
                {filename && (
                  <span className="text-xs font-medium text-slate-500">
                    {filename}
                    {fileType ? ` (${fileType.toUpperCase()})` : ''}
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                Overall Resume Quality Score
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {scoringExplanation}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-sm font-semibold shadow-sm transition-all cursor-pointer"
            >
              Print / Save as PDF
            </button>
            {onAnalyzeAnother && (
              <button
                type="button"
                onClick={onAnalyzeAnother}
                className="px-4 py-2.5 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-sm font-semibold transition-colors cursor-pointer"
              >
                Analyze Another Resume
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Strengths & Weaknesses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-3xl border border-emerald-100 shadow-sm p-6 space-y-3 print:shadow-none print:border-slate-300 print:break-inside-avoid">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Resume Strengths
          </h3>
          {strengths.length > 0 ? (
            <ul className="space-y-2.5">
              {strengths.map((item, idx) => (
                <li
                  key={idx}
                  className="text-sm text-slate-700 bg-emerald-50/60 border border-emerald-100 rounded-xl px-3.5 py-2.5 leading-relaxed"
                >
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No strengths listed.</p>
          )}
        </section>

        <section className="bg-white rounded-3xl border border-amber-100 shadow-sm p-6 space-y-3 print:shadow-none print:border-slate-300 print:break-inside-avoid">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            Weaknesses &amp; Missing Information
          </h3>
          {weaknessesAndMissing.length > 0 ? (
            <ul className="space-y-2.5">
              {weaknessesAndMissing.map((item, idx) => (
                <li
                  key={idx}
                  className="text-sm text-slate-700 bg-amber-50/60 border border-amber-100 rounded-xl px-3.5 py-2.5 leading-relaxed"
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

      {/* Section-by-Section Evaluations */}
      <section className="space-y-4">
        <div>
          <h3 className="text-lg font-bold text-slate-900">
            Section-by-Section Evaluation
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Based strictly on the extracted text of your uploaded resume.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sectionEvaluations.map((sec, idx) => {
            const badgeStyle =
              RATING_STYLES[sec.rating] ||
              'bg-slate-50 text-slate-700 border-slate-200';
            return (
              <div
                key={sec.section_name || idx}
                className="bg-white rounded-2xl border border-purple-100 shadow-sm p-5 space-y-3 print:shadow-none print:border-slate-300 print:break-inside-avoid"
              >
                <div className="flex items-start justify-between gap-3">
                  <h4 className="text-sm font-bold text-slate-900">
                    {sec.section_name}
                  </h4>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle}`}
                  >
                    {sec.rating}
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed">
                  {sec.observations}
                </p>

                <div className="pt-2 border-t border-slate-100">
                  <p className="text-xs font-semibold uppercase tracking-wide text-purple-700">
                    Recommendation
                  </p>
                  <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                    {sec.recommendation}
                  </p>
                </div>

                {sec.example_wording && (
                  <div className="bg-purple-50/70 border border-purple-100 rounded-xl p-3 space-y-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-purple-700">
                      Example Wording (Confirm Facts Before Using)
                    </p>
                    <p className="text-xs text-slate-700 italic leading-relaxed">
                      {sec.example_wording}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Actionable Recommendations */}
      <section className="bg-white rounded-3xl border border-purple-100 shadow-sm p-6 space-y-3 print:shadow-none print:border-slate-300 print:break-inside-avoid">
        <h3 className="text-base font-bold text-slate-900">
          Prioritized Improvement Recommendations
        </h3>
        {improvementRecommendations.length > 0 ? (
          <ol className="space-y-2.5 list-decimal list-inside">
            {improvementRecommendations.map((rec, idx) => (
              <li
                key={idx}
                className="text-sm text-slate-700 leading-relaxed pl-1"
              >
                {rec}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-slate-500">No additional recommendations.</p>
        )}
      </section>

      {/* Fact Confirmation Notice */}
      {factConfirmationNote && (
        <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 text-xs text-purple-900 leading-relaxed print:border-slate-300 print:bg-slate-50 print:text-slate-800 print:break-inside-avoid">
          <span className="font-bold">Fact Confirmation Reminder: </span>
          {factConfirmationNote}
        </div>
      )}
    </div>
  );
}
