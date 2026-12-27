import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CogniviewLogo } from '../CogniviewLogo';
import { InterviewEvaluationPanel } from './InterviewEvaluationPanel';
import {
  endLiveInterview,
  evaluateInterviewSession,
  getInterviewEvaluation,
  startLiveInterview,
  submitLiveTurn,
} from '../../services/interviewApi';

function formatMessageTime(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function formatDividerDate(isoString) {
  const target = isoString ? new Date(isoString) : new Date();
  if (Number.isNaN(target.getTime())) return 'Interview Session';
  const today = new Date();
  const sameDay =
    target.getDate() === today.getDate() &&
    target.getMonth() === today.getMonth() &&
    target.getFullYear() === today.getFullYear();
  if (sameDay) return 'Today';
  return target.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ChatbotInterviewRoom({
  session,
  onBackToSummary,
  onBackToDashboard,
}) {
  const [hasStarted, setHasStarted] = useState(session.status === 'in_progress');
  const [isCompleted, setIsCompleted] = useState(session.status === 'completed');
  const [currentOrder, setCurrentOrder] = useState(session.current_question_order || 1);
  const [totalQuestions, setTotalQuestions] = useState(
    session.questions?.length || session.question_count || 1
  );
  const [turns, setTurns] = useState([]);
  const [answerText, setAnswerText] = useState('');
  const [selectedChoice, setSelectedChoice] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [evaluation, setEvaluation] = useState(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationError, setEvaluationError] = useState('');

  const isSubmittingRef = useRef(false);
  const chatEndRef = useRef(null);
  const composerRef = useRef(null);
  const didResumeRef = useRef(false);

  const currentQuestionObj = hasStarted
    ? session.questions?.find((q) => q.display_order === currentOrder) || null
    : null;
  const hasMcqChoices =
    Array.isArray(currentQuestionObj?.mcq_choices) &&
    currentQuestionObj.mcq_choices.length > 0;
  const isCodingQuestion = currentQuestionObj?.question_type === 'coding';

  const runEvaluation = useCallback(
    async (turnsList) => {
      const hasCandidateAnswer = (turnsList || []).some(
        (t) => t.speaker === 'candidate' && (t.message_text || '').trim()
      );
      if (!hasCandidateAnswer) return;

      setIsEvaluating(true);
      setEvaluationError('');
      try {
        const res = await evaluateInterviewSession(session.id);
        setEvaluation(res.evaluation);
      } catch (err) {
        setEvaluationError(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to evaluate this interview right now.'
        );
      } finally {
        setIsEvaluating(false);
      }
    },
    [session.id]
  );

  useEffect(() => {
    if (session.status !== 'completed') return;
    let cancelled = false;
    getInterviewEvaluation(session.id)
      .then((res) => {
        if (!cancelled) setEvaluation(res.evaluation);
      })
      .catch(() => {
        // No persisted evaluation yet
      });
    return () => {
      cancelled = true;
    };
  }, [session.id, session.status]);

  // Resume existing in-progress conversation after refresh without creating a duplicate session
  useEffect(() => {
    if (session.status !== 'in_progress' || didResumeRef.current) return;
    didResumeRef.current = true;
    let cancelled = false;
    setIsBusy(true);
    startLiveInterview(session.id)
      .then((res) => {
        if (cancelled) return;
        setHasStarted(true);
        setTurns(res.turns || []);
        setCurrentOrder(res.current_question_order);
        setTotalQuestions(res.total_questions);
        setIsCompleted(res.status === 'completed');
      })
      .catch((err) => {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : 'Unable to restore your interview conversation.'
        );
      })
      .finally(() => {
        if (!cancelled) setIsBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session.id, session.status]);

  // Auto-scroll smoothly to the latest message or typing indicator
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns.length, isBusy, hasStarted]);

  const handleStart = async () => {
    if (isBusy) return;
    setIsBusy(true);
    setErrorMessage('');
    try {
      const res = await startLiveInterview(session.id);
      setHasStarted(true);
      setTurns(res.turns || []);
      setCurrentOrder(res.current_question_order);
      setTotalQuestions(res.total_questions);
      setIsCompleted(res.status === 'completed');
      window.setTimeout(() => composerRef.current?.focus(), 80);
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to start chatbot interview session.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const submitMessage = async () => {
    if (isSubmittingRef.current || isBusy || isCompleted || !hasStarted) return;

    const trimmedText = answerText.trim();
    const payload = hasMcqChoices
      ? selectedChoice
        ? trimmedText
          ? `${selectedChoice} — ${trimmedText}`
          : selectedChoice
        : trimmedText
      : trimmedText;

    if (!payload) {
      setErrorMessage(
        hasMcqChoices
          ? 'Please select an answer option or type your response.'
          : 'Please enter your answer before sending.'
      );
      return;
    }

    isSubmittingRef.current = true;
    setIsBusy(true);
    setErrorMessage('');

    try {
      const res = await submitLiveTurn(session.id, payload);
      setTurns(res.turns || []);
      setCurrentOrder(res.current_question_order);
      setTotalQuestions(res.total_questions);
      // Clear input only after successful submission
      setAnswerText('');
      setSelectedChoice('');

      if (res.is_completed) {
        setIsCompleted(true);
        runEvaluation(res.turns || []);
      } else {
        window.setTimeout(() => composerRef.current?.focus(), 60);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to send your answer. Your message is preserved—please retry.'
      );
    } finally {
      setIsBusy(false);
      isSubmittingRef.current = false;
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitMessage();
  };

  const handleComposerKeyDown = (e) => {
    // Enter sends for regular/MCQ responses; Shift+Enter inserts a newline.
    // For coding challenges, allow Enter for newlines (use Ctrl/Cmd+Enter or Send button).
    if (e.key === 'Enter' && !e.shiftKey) {
      if (isCodingQuestion && !e.ctrlKey && !e.metaKey) {
        return;
      }
      e.preventDefault();
      submitMessage();
    }
  };

  const handleEnd = async () => {
    if (isBusy || isCompleted) return;
    setIsBusy(true);
    setErrorMessage('');
    try {
      const res = await endLiveInterview(session.id);
      setTurns(res.turns || []);
      setIsCompleted(true);
      runEvaluation(res.turns || []);
    } catch (err) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to end session cleanly.'
      );
    } finally {
      setIsBusy(false);
    }
  };

  const hasCandidateAnswers = turns.some(
    (t) => t.speaker === 'candidate' && (t.message_text || '').trim()
  );

  const canSend =
    hasStarted &&
    !isBusy &&
    !isCompleted &&
    (Boolean(answerText.trim()) || (hasMcqChoices && Boolean(selectedChoice)));

  if (isCompleted) {
    return (
      <div className="min-h-screen bg-[#f4f3fb] px-4 py-8 text-slate-900 sm:px-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <CogniviewLogo size={26} textClassName="text-slate-900" />
              <span className="rounded-full bg-violet-100 px-3 py-0.5 text-xs font-semibold text-violet-700">
                Chatbot Interview Complete
              </span>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {session.target_role || 'Technical Interview'} &bull; Session #{session.id}
            </span>
          </div>

          <InterviewEvaluationPanel
            evaluation={evaluation}
            isEvaluating={isEvaluating}
            evaluationError={evaluationError}
            hasCandidateAnswers={hasCandidateAnswers}
            onRetryEvaluation={() => runEvaluation(turns)}
            onBackToDashboard={onBackToDashboard}
            onBackToSummary={onBackToSummary}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#efeaf9] text-slate-900 lg:h-screen lg:overflow-hidden">
      {/* Messaging-style top header */}
      <header className="shrink-0 border-b border-violet-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-xs font-bold text-white shadow-xs">
              AI
              <span
                aria-hidden="true"
                className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500"
              />
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-slate-900 sm:text-base">
                Cogniview AI Interviewer
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500">
                {isBusy && hasStarted
                  ? 'Typing...'
                  : hasStarted
                    ? 'Online • Interview in progress'
                    : 'Online • Ready to begin'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
              Q{currentOrder} of {totalQuestions}
            </span>
            {session.programming_language && (
              <span className="hidden rounded-full border border-fuchsia-200 bg-fuchsia-50 px-2.5 py-1 text-[11px] font-semibold text-fuchsia-700 sm:inline-flex">
                {session.programming_language}
              </span>
            )}
            <button
              type="button"
              onClick={onBackToSummary}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
            >
              Summary
            </button>
            {hasStarted && (
              <button
                type="button"
                onClick={handleEnd}
                disabled={isBusy}
                className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
              >
                End Interview
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main layout: full-width chat thread */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-3 py-3 sm:px-6 lg:min-h-0 lg:overflow-hidden">
        {/* Chat window */}
        <section
          aria-label="Technical interview conversation"
          className="flex min-h-[70vh] flex-1 flex-col overflow-hidden rounded-3xl border border-violet-200/80 bg-white shadow-[0_18px_50px_-24px_rgba(91,33,182,0.28)] lg:min-h-0"
        >
          {/* Soft patterned conversation canvas */}
          <div
            className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5"
            style={{
              backgroundColor: '#f5f2fc',
              backgroundImage:
                'radial-gradient(rgba(124, 58, 237, 0.08) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          >
            {!hasStarted ? (
              <div className="mx-auto my-8 max-w-lg rounded-3xl border border-violet-200/80 bg-white p-7 text-center shadow-sm space-y-4">
                <span className="inline-flex rounded-full bg-violet-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                  Technical Chat Interview
                </span>
                <h1 className="font-display text-2xl font-extrabold text-slate-900">
                  {session.target_role || 'Chatbot Technical Interview'}
                </h1>
                <p className="text-sm leading-relaxed text-slate-600">
                  You&rsquo;ll answer <strong>{totalQuestions}</strong>{' '}
                  {session.difficulty?.toLowerCase()} question{totalQuestions === 1 ? '' : 's'}
                  {session.programming_language ? ` in ${session.programming_language}` : ''} through
                  a guided chat conversation. Questions appear one at a time after you begin.
                </p>
                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
                  >
                    {errorMessage}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleStart}
                  disabled={isBusy}
                  className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-7 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  {isBusy ? 'Starting Conversation...' : 'Start Interview'}
                </button>
              </div>
            ) : (
              <div className="mx-auto flex max-w-3xl flex-col gap-3">
                {/* Date divider */}
                <div className="flex justify-center pb-1">
                  <span className="rounded-full border border-violet-200/70 bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-500 shadow-xs">
                    {formatDividerDate(turns[0]?.created_at)} &bull; {session.target_role || 'Technical Interview'}
                  </span>
                </div>

                {/* Conversation bubbles */}
                {turns.map((turn, idx) => {
                  const isCandidate = turn.speaker === 'candidate';
                  const timeLabel = formatMessageTime(turn.created_at);
                  const isLatestAiPrompt =
                    !isCandidate &&
                    idx === turns.length - 1 &&
                    (turn.turn_type === 'question' || turn.turn_type === 'follow_up');

                  return (
                    <div
                      key={turn.id ?? `turn-${idx}`}
                      className={`flex flex-col ${isCandidate ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`flex max-w-[88%] items-end gap-2 sm:max-w-[78%] ${
                          isCandidate ? 'flex-row-reverse' : 'flex-row'
                        }`}
                      >
                        {!isCandidate && (
                          <div
                            aria-hidden="true"
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[10px] font-bold text-white"
                          >
                            AI
                          </div>
                        )}

                        <div
                          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                            isCandidate
                              ? 'rounded-br-sm bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white'
                              : 'rounded-bl-sm border border-violet-100 bg-white text-slate-800'
                          }`}
                        >
                          {!isCandidate && (
                            <div className="mb-1 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-bold text-violet-700">
                                Cogniview AI Interviewer
                              </span>
                              {isLatestAiPrompt && isCodingQuestion && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                                  Coding Challenge
                                </span>
                              )}
                              {isLatestAiPrompt && hasMcqChoices && (
                                <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200">
                                  Multiple Choice
                                </span>
                              )}
                            </div>
                          )}

                          <p className="whitespace-pre-wrap break-words">{turn.message_text}</p>

                          {timeLabel && (
                            <p
                              className={`mt-1 text-right text-[10px] ${
                                isCandidate ? 'text-violet-100/90' : 'text-slate-400'
                              }`}
                            >
                              {timeLabel}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Active coding disclosure directly below current question */}
                {isCodingQuestion && !isBusy && (
                  <div className="ml-9 max-w-[85%] rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-800 sm:max-w-[75%]">
                    Write your code or solution approach in the editor below. Automated code
                    execution is not available in this mode; your response is reviewed by AI.
                  </div>
                )}

                {/* Interactive MCQ choices directly below the current AI question */}
                {hasMcqChoices && !isBusy && (
                  <div
                    role="group"
                    aria-label="Multiple choice options"
                    className="ml-9 max-w-[90%] space-y-2 sm:max-w-[78%]"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                      Choose an option (you can add an optional note below)
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {currentQuestionObj.mcq_choices.map((choice, idx) => {
                        const active = selectedChoice === choice;
                        return (
                          <button
                            key={`${currentQuestionObj.id}-choice-${idx}`}
                            type="button"
                            onClick={() => setSelectedChoice(choice)}
                            disabled={isBusy}
                            className={`rounded-2xl border px-3.5 py-2.5 text-left text-xs font-medium shadow-xs transition cursor-pointer ${
                              active
                                ? 'border-violet-600 bg-violet-600 text-white ring-2 ring-violet-300'
                                : 'border-violet-200 bg-white text-slate-800 hover:border-violet-400 hover:bg-violet-50'
                            }`}
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Animated AI typing indicator */}
                {isBusy && (
                  <div
                    data-testid="ai-typing-indicator"
                    className="flex items-end gap-2"
                    aria-live="polite"
                  >
                    <div
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[10px] font-bold text-white"
                    >
                      AI
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-violet-100 bg-white px-4 py-3 shadow-xs">
                      <span className="flex items-center gap-1" aria-hidden="true">
                        <span className="h-2 w-2 rounded-full bg-violet-400 animate-bounce" />
                        <span className="h-2 w-2 rounded-full bg-violet-500 animate-bounce [animation-delay:0.15s]" />
                        <span className="h-2 w-2 rounded-full bg-fuchsia-500 animate-bounce [animation-delay:0.3s]" />
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        AI Interviewer is typing...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>
            )}
          </div>

          {/* Bottom message composer */}
          {hasStarted && (
            <form
              onSubmit={handleFormSubmit}
              className="shrink-0 border-t border-violet-100 bg-white px-3 py-3 sm:px-5"
            >
              {errorMessage && (
                <div
                  role="alert"
                  className="mb-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700"
                >
                  {errorMessage}
                </div>
              )}

              <div className="mx-auto flex max-w-3xl items-end gap-2.5">
                <div className="flex-1">
                  <label htmlFor="chatbot-answer-input" className="sr-only">
                    {hasMcqChoices
                      ? 'Optional explanation'
                      : isCodingQuestion
                        ? 'Code solution'
                        : 'Your message'}
                  </label>
                  <textarea
                    ref={composerRef}
                    id="chatbot-answer-input"
                    rows={isCodingQuestion ? 4 : 2}
                    value={answerText}
                    disabled={isBusy}
                    onChange={(e) => setAnswerText(e.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={
                      hasMcqChoices
                        ? selectedChoice
                          ? `Selected: "${selectedChoice}" — add an optional note or press Send`
                          : 'Select an option above or type your answer...'
                        : isCodingQuestion
                          ? 'Write your code or approach here (Ctrl+Enter or Send to submit)...'
                          : 'Type your answer... (Enter to send, Shift+Enter for new line)'
                    }
                    className={`w-full resize-none rounded-2xl border border-violet-200 bg-[#faf9fe] px-4 py-2.5 text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60 ${
                      isCodingQuestion ? 'font-mono text-xs sm:text-sm' : 'text-sm'
                    }`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send message"
                  className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(124,58,237,0.45)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  <span>{isBusy ? 'Sending...' : 'Send'}</span>
                  {!isBusy && (
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                      aria-hidden="true"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 12l14-7-4 14-3-5-7-2z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
