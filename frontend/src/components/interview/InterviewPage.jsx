import React, { useCallback, useEffect, useState } from 'react';
import { CogniviewLogo } from '../CogniviewLogo';
import { InterviewSetup } from './InterviewSetup';
import { ChatbotInterviewRoom } from './ChatbotInterviewRoom';
import { LiveInterviewRoom } from './LiveInterviewRoom';
import { getLatestCandidateProfile } from '../../services/profileApi';
import { createInterviewSession } from '../../services/interviewApi';

const INTERVIEW_STEP_LABELS = [
  { number: 1, label: 'Interview Setup' },
  { number: 2, label: 'Interview Session' },
];

export function InterviewPage({
  onBackToDashboard,
  onOpenResumeAnalyzer,
  embedded = false,
  inLiveRoom: controlledInLiveRoom,
  onEnterLiveRoom,
  onExitLiveRoom,
  interviewSession: controlledSession,
  onSessionChange,
}) {
  const [profileResponse, setProfileResponse] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [missingProfile, setMissingProfile] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState('');

  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [internalSession, setInternalSession] = useState(null);
  const [internalInLiveRoom, setInternalInLiveRoom] = useState(false);

  const interviewSession =
    controlledSession !== undefined ? controlledSession : internalSession;

  const setInterviewSession = (value) => {
    if (onSessionChange) {
      onSessionChange(value);
    }
    if (controlledSession === undefined) {
      setInternalSession(value);
    }
  };

  const inLiveRoom =
    controlledInLiveRoom !== undefined ? controlledInLiveRoom : internalInLiveRoom;

  const setInLiveRoom = (value) => {
    if (value) {
      onEnterLiveRoom?.();
    } else {
      onExitLiveRoom?.();
    }
    if (controlledInLiveRoom === undefined) {
      setInternalInLiveRoom(value);
    }
  };

  const loadSavedProfile = useCallback(async () => {
    setIsLoadingProfile(true);
    setMissingProfile(false);
    setProfileLoadError('');

    try {
      const saved = await getLatestCandidateProfile();
      setProfileResponse(saved);
    } catch (error) {
      if (error?.status === 404) {
        setMissingProfile(true);
        setProfileResponse(null);
      } else {
        setProfileLoadError(
          error instanceof Error && error.message
            ? error.message
            : 'Unable to load your saved candidate profile.'
        );
      }
    } finally {
      setIsLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    loadSavedProfile();
  }, [loadSavedProfile]);

  const handleCreateSession = async (config) => {
    if (isCreatingSession) return;
    setIsCreatingSession(true);
    setSessionError('');

    try {
      const created = await createInterviewSession(config);
      setInterviewSession(created);
    } catch (error) {
      setSessionError(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to create interview session.'
      );
    } finally {
      setIsCreatingSession(false);
    }
  };

  if (interviewSession && inLiveRoom && interviewSession.mode === 'live_video') {
    return (
      <LiveInterviewRoom
        session={interviewSession}
        onBackToSummary={() => setInLiveRoom(false)}
        onBackToDashboard={onBackToDashboard}
      />
    );
  }

  if (interviewSession && inLiveRoom && interviewSession.mode === 'chatbot_technical') {
    return (
      <ChatbotInterviewRoom
        session={interviewSession}
        onBackToSummary={() => setInLiveRoom(false)}
        onBackToDashboard={onBackToDashboard}
      />
    );
  }

  const currentStep = interviewSession ? 2 : 1;

  const content = (
    <div className="mx-auto max-w-4xl">
        <nav aria-label="Interview steps" className="mb-8">
          <ol className="grid grid-cols-2 gap-3">
            {INTERVIEW_STEP_LABELS.map((step) => {
              const isCurrent = step.number === currentStep;
              const isCompleted = step.number < currentStep;
              return (
                <li
                  key={step.number}
                  className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                    isCurrent
                      ? 'border-violet-300 bg-white text-violet-700 shadow-[0_8px_24px_-10px_rgba(124,58,237,0.28)]'
                      : isCompleted
                        ? 'border-emerald-200 bg-white text-emerald-700'
                        : 'border-violet-100/80 bg-white/60 text-slate-400'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCurrent
                        ? 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white'
                        : isCompleted
                          ? 'bg-emerald-500 text-white'
                          : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {isCompleted ? '✓' : step.number}
                  </span>
                  <span className="truncate">{step.label}</span>
                </li>
              );
            })}
          </ol>
        </nav>

        {isLoadingProfile ? (
          <section className="flex items-center justify-center rounded-3xl border border-violet-100 bg-white p-12 shadow-xs">
            <div className="flex items-center gap-3 text-slate-700">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" />
              <span className="text-sm font-semibold">Loading your saved candidate profile...</span>
            </div>
          </section>
        ) : missingProfile ? (
          <section
            data-testid="missing-profile-prompt"
            className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10"
          >
            <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-700">
              Candidate Profile Required
            </span>
            <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Analyze your resume before starting
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Cogniview personalizes your mock interview questions using your saved candidate
              profile. Please upload and analyze your resume in Resume Analyzer first.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-6">
              <button
                type="button"
                onClick={onOpenResumeAnalyzer}
                className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105"
              >
                Open Resume Analyzer
              </button>
              <button
                type="button"
                onClick={onBackToDashboard}
                className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Back to Dashboard
              </button>
            </div>
          </section>
        ) : profileLoadError ? (
          <section className="rounded-3xl border border-rose-200 bg-white p-6 shadow-xs sm:p-10">
            <h1 className="font-display text-xl font-bold text-slate-900">
              Unable to load candidate profile
            </h1>
            <p className="mt-2 text-sm text-rose-700">{profileLoadError}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={loadSavedProfile}
                className="rounded-full bg-violet-600 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-700"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={onBackToDashboard}
                className="rounded-full border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Back to Dashboard
              </button>
            </div>
          </section>
        ) : interviewSession ? (
          <section
            aria-label="Interview session summary"
            className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Session #{interviewSession.id} Configured &amp; Saved
                </span>
                <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Your personalized interview is ready
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  {interviewSession.question_count} question{interviewSession.question_count === 1 ? '' : 's'} prepared for{' '}
                  <strong className="font-semibold text-slate-800">
                    {interviewSession.target_role}
                  </strong>{' '}
                  ({interviewSession.difficulty}).
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setInLiveRoom(false);
                  setInterviewSession(null);
                }}
                className="rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 sm:text-sm"
              >
                Reconfigure Session
              </button>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Mode
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {interviewSession.mode === 'live_video' ? 'Live Video' : 'Chatbot Tech'}
                </p>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Duration
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {interviewSession.duration_minutes} mins
                </p>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Difficulty
                </p>
                <p className="mt-1 text-sm font-semibold text-violet-700">
                  {interviewSession.difficulty}
                </p>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Language
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {interviewSession.programming_language || 'Spoken / N/A'}
                </p>
              </div>
            </div>

            <div className="mt-7 rounded-2xl border border-violet-100 bg-[#faf9fe] px-4 py-3.5 text-xs text-slate-600 sm:text-sm">
              Questions are kept hidden until you start the interview and will be revealed one at a time during the session.
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
              <button
                type="button"
                onClick={() => {
                  setInLiveRoom(false);
                  setInterviewSession(null);
                }}
                className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
              >
                New Configuration
              </button>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Back to Dashboard
                </button>
                {interviewSession.mode === 'live_video' ? (
                  <button
                    type="button"
                    onClick={() => setInLiveRoom(true)}
                    className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 cursor-pointer"
                  >
                    Enter Live AI Interview Room
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInLiveRoom(true)}
                    className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 cursor-pointer"
                  >
                    Proceed to Chatbot Interview
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <InterviewSetup
            profileResponse={profileResponse}
            isCreating={isCreatingSession}
            apiError={sessionError}
            onCreateSession={handleCreateSession}
            onBackToProfile={onOpenResumeAnalyzer}
            backButtonLabel="Edit Profile in Resume Analyzer"
            onBackToDashboard={onBackToDashboard}
          />
        )}
      </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="relative min-h-screen bg-[#f4f3fb] text-slate-900">
      <div
        className="pointer-events-none absolute top-12 left-1/2 h-80 w-[85%] max-w-4xl -translate-x-1/2 rounded-full bg-violet-400/18 blur-[110px]"
        aria-hidden="true"
      />
      <header className="relative z-10 border-b border-violet-100/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <CogniviewLogo size={28} textClassName="text-slate-900" />
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-violet-700 shadow-xs transition hover:bg-violet-50 sm:text-sm"
          >
            Back to Dashboard
          </button>
        </div>
      </header>
      <main className="relative z-10 px-4 py-8 sm:px-8 sm:py-12">{content}</main>
    </div>
  );
}
