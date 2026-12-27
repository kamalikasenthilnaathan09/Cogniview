import React from 'react';

function ScoreBar({ label, score }) {
  const safeScore = Math.max(0, Math.min(100, Number(score) || 0));
  const barColor =
    safeScore >= 80
      ? 'from-emerald-500 to-teal-500'
      : safeScore >= 60
        ? 'from-violet-600 to-fuchsia-500'
        : 'from-amber-500 to-orange-500';

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">{label}</span>
        <span className="font-bold text-slate-900">{safeScore} / 100</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-violet-100">
        <div
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${barColor}`}
          style={{ width: `${safeScore}%` }}
        />
      </div>
    </div>
  );
}

function getPerformanceLevel(evaluation) {
  if (evaluation?.performance_level) return evaluation.performance_level;
  const s = Number(evaluation?.overall_score) || 0;
  if (s >= 85) return 'Excellent';
  if (s >= 70) return 'Strong';
  if (s >= 50) return 'Developing';
  return 'Needs Improvement';
}

function getScoreBadgeClass(score) {
  const safe = Math.max(0, Math.min(100, Number(score) || 0));
  if (safe >= 80) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  if (safe >= 60) return 'bg-violet-50 text-violet-700 border-violet-200';
  return 'bg-amber-50 text-amber-700 border-amber-200';
}

export function InterviewEvaluationPanel({
  evaluation,
  isEvaluating,
  evaluationError,
  hasCandidateAnswers,
  onRetryEvaluation,
  onBackToDashboard,
  onBackToSummary,
}) {
  if (isEvaluating) {
    return (
      <div className="rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-sm space-y-3">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-3 border-violet-200 border-t-violet-600" />
        <h2 className="font-display text-lg font-bold text-slate-900">
          Evaluating your interview answers with Gemini AI...
        </h2>
        <p className="mx-auto max-w-md text-xs text-slate-500">
          Reviewing your submitted responses for technical knowledge, communication clarity, and relevance.
        </p>
      </div>
    );
  }

  if (!hasCandidateAnswers && !evaluation) {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-amber-900">
          No answers recorded for evaluation
        </h2>
        <p className="text-sm text-amber-800">
          This session ended before any candidate answers were submitted, so no score or evaluation was generated.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Back to Dashboard
          </button>
          <button
            type="button"
            onClick={onBackToSummary}
            className="rounded-full border border-amber-300 bg-white px-4 py-2 text-xs font-semibold text-amber-900 cursor-pointer"
          >
            Session Summary
          </button>
        </div>
      </div>
    );
  }

  if (evaluationError && !evaluation) {
    return (
      <div
        role="alert"
        className="rounded-3xl border border-rose-200 bg-rose-50 p-6 space-y-3"
      >
        <h2 className="font-display text-base font-bold text-rose-900">
          Interview Evaluation Failed
        </h2>
        <p className="text-sm text-rose-700">{evaluationError}</p>
        <p className="text-xs text-rose-600">
          Your saved interview transcript is safe. No score was recorded.
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={onRetryEvaluation}
            className="rounded-full bg-rose-600 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
          >
            Retry Evaluation
          </button>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="rounded-full border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-800 cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!evaluation) {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Header & Overall Score */}
      <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4 sm:items-center">
            <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-violet-200 bg-violet-50 text-violet-700">
              <span className="text-2xl font-extrabold leading-none">
                {evaluation.overall_score}
              </span>
              <span className="mt-1 text-[10px] font-bold uppercase tracking-wide">
                / 100
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                  Evaluation Saved
                </span>
                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${getScoreBadgeClass(evaluation.overall_score)}`}>
                  {getPerformanceLevel(evaluation)}
                </span>
                {typeof evaluation.questions_answered === 'number' && (
                  <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200">
                    {evaluation.questions_answered}
                    {typeof evaluation.total_questions === 'number' && evaluation.total_questions > 0
                      ? ` / ${evaluation.total_questions}`
                      : ''}{' '}
                    Answered
                  </span>
                )}
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Interview Performance Report
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                {evaluation.summary}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToSummary}
              className="rounded-full border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-50 cursor-pointer"
            >
              Session Summary
            </button>
            <button
              type="button"
              onClick={onBackToDashboard}
              className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-2 text-xs font-semibold text-white hover:brightness-105 cursor-pointer"
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        <div
          className={`mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 ${
            typeof evaluation.problem_solving_score === 'number'
              ? 'sm:grid-cols-2 lg:grid-cols-4'
              : 'sm:grid-cols-3'
          }`}
        >
          <ScoreBar label="Technical Knowledge" score={evaluation.technical_knowledge_score} />
          {typeof evaluation.problem_solving_score === 'number' && (
            <ScoreBar label="Problem Solving" score={evaluation.problem_solving_score} />
          )}
          <ScoreBar label="Communication Quality" score={evaluation.communication_score} />
          <ScoreBar label="Answer Relevance" score={evaluation.relevance_score} />
        </div>
      </section>

      {/* Question-Wise Evaluation (rendered for each answered question) */}
      {Array.isArray(evaluation.question_evaluations) &&
        evaluation.question_evaluations.length > 0 && (
          <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900">
                Question-by-Question Breakdown
              </h3>
              <span className="text-xs font-medium text-slate-500">
                {evaluation.question_evaluations.length} evaluated response
                {evaluation.question_evaluations.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="space-y-4">
              {evaluation.question_evaluations.map((item) => (
                <article
                  key={`q-eval-${item.question_order}`}
                  className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                        Question {item.question_order}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {item.question_text}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold ${getScoreBadgeClass(
                        item.score
                      )}`}
                    >
                      {item.score} / 100
                    </span>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Your Submitted Answer
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 sm:text-sm">
                      {item.candidate_answer}
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700 sm:text-sm">
                    <strong className="font-semibold text-slate-900">Feedback:</strong>{' '}
                    {item.feedback}
                  </p>

                  {(item.answered_well || item.missing_or_incorrect || item.improvement_tip) && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {item.answered_well && (
                        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                          <p className="font-semibold">Answered Well</p>
                          <p className="mt-0.5 leading-relaxed">{item.answered_well}</p>
                        </div>
                      )}
                      {item.missing_or_incorrect && (
                        <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
                          <p className="font-semibold">Missing / To Improve</p>
                          <p className="mt-0.5 leading-relaxed">{item.missing_or_incorrect}</p>
                        </div>
                      )}
                      {item.improvement_tip && (
                        <div className="rounded-xl border border-violet-100 bg-violet-50/70 px-3 py-2 text-xs text-violet-900">
                          <p className="font-semibold">Suggestion</p>
                          <p className="mt-0.5 leading-relaxed">{item.improvement_tip}</p>
                        </div>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

      {/* Strengths / Areas for Improvement / Suggestions */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-xs space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">Strengths</h3>
          {evaluation.strengths?.length > 0 ? (
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
              {evaluation.strengths.map((s, idx) => (
                <li key={idx} className="rounded-xl bg-emerald-50/70 px-3 py-2 border border-emerald-100">
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">None listed.</p>
          )}
        </section>

        <section className="rounded-2xl border border-amber-100 bg-white p-5 shadow-xs space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">Areas for Improvement</h3>
          {evaluation.areas_for_improvement?.length > 0 ? (
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
              {evaluation.areas_for_improvement.map((s, idx) => (
                <li key={idx} className="rounded-xl bg-amber-50/70 px-3 py-2 border border-amber-100">
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">None listed.</p>
          )}
        </section>

        <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-xs space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">Preparation Suggestions</h3>
          {evaluation.preparation_suggestions?.length > 0 ? (
            <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700">
              {evaluation.preparation_suggestions.map((s, idx) => (
                <li key={idx} className="rounded-xl bg-violet-50/70 px-3 py-2 border border-violet-100">
                  {s}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">None listed.</p>
          )}
        </section>
      </div>
    </div>
  );
}
