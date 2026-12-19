import React, { useState } from 'react';
import { CogniviewLogo } from '../CogniviewLogo';
import { ResumeUpload } from './ResumeUpload';
import { CandidateProfileReview } from './CandidateProfileReview';
import { parseResumeFile } from '../../services/resumeApi';
import { extractCandidateProfile, updateCandidateProfile } from '../../services/profileApi';

const INTERVIEW_STEP_LABELS = [
  { number: 1, label: 'Resume Upload' },
  { number: 2, label: 'Profile Review' },
  { number: 3, label: 'AI Interview' },
  { number: 4, label: 'Evaluation' },
];

export function InterviewPage({ onBackToDashboard }) {
  const [selectedResume, setSelectedResume] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isProfiling, setIsProfiling] = useState(false);
  const [apiError, setApiError] = useState('');
  const [parsedResume, setParsedResume] = useState(null);

  const [profileResponse, setProfileResponse] = useState(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState('');
  const [readyForSetup, setReadyForSetup] = useState(false);

  const currentStep = profileResponse ? 2 : 1;

  const handleFileSelect = (file) => {
    setSelectedResume(file);
    setApiError('');
    setParsedResume(null);
    setProfileResponse(null);
    setProfileSaveError('');
    setProfileSaveSuccess('');
    setReadyForSetup(false);
  };

  const runProfileExtraction = async (parsedData) => {
    setIsProfiling(true);
    setApiError('');
    try {
      const profileRes = await extractCandidateProfile({
        resumeText: parsedData.extracted_text,
        filename: parsedData.filename,
        fileType: parsedData.file_type,
      });
      setProfileResponse(profileRes);
    } catch (error) {
      setApiError(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to generate AI candidate profile.'
      );
    } finally {
      setIsProfiling(false);
    }
  };

  const handleAnalyzeResume = async () => {
    if (!selectedResume || isUploading || isProfiling) {
      return;
    }

    setIsUploading(true);
    setApiError('');

    let parseResult = parsedResume;
    try {
      if (!parseResult) {
        parseResult = await parseResumeFile(selectedResume);
        setParsedResume(parseResult);
      }
    } catch (error) {
      setParsedResume(null);
      setApiError(
        error instanceof Error && error.message
          ? error.message
          : 'An unexpected error occurred while analyzing your resume.'
      );
      setIsUploading(false);
      return;
    }

    setIsUploading(false);
    await runProfileExtraction(parseResult);
  };

  const handleSaveProfile = async (updates) => {
    if (!profileResponse?.profile_id || isSavingProfile) {
      return false;
    }

    setIsSavingProfile(true);
    setProfileSaveError('');
    setProfileSaveSuccess('');

    try {
      const updated = await updateCandidateProfile(profileResponse.profile_id, updates);
      setProfileResponse(updated);
      setProfileSaveSuccess('Profile changes saved.');
      return true;
    } catch (error) {
      setProfileSaveError(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to save profile updates.'
      );
      return false;
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleResetToUpload = () => {
    setSelectedResume(null);
    setParsedResume(null);
    setProfileResponse(null);
    setApiError('');
    setProfileSaveError('');
    setProfileSaveSuccess('');
    setReadyForSetup(false);
  };

  const isBusy = isUploading || isProfiling;

  return (
    <div className="relative min-h-screen bg-[#f4f3fb] text-slate-900">
      {/* Soft purple ambient glow */}
      <div
        className="pointer-events-none absolute top-12 left-1/2 h-80 w-[85%] max-w-4xl -translate-x-1/2 rounded-full bg-violet-400/18 blur-[110px]"
        aria-hidden="true"
      />

      {/* Top header */}
      <header className="relative z-10 border-b border-violet-100/90 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <CogniviewLogo size={28} textClassName="text-slate-900" />

          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-4 py-2 text-xs font-semibold text-violet-700 shadow-xs transition hover:bg-violet-50 sm:text-sm"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Dashboard</span>
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 mx-auto max-w-4xl px-4 py-8 sm:px-8 sm:py-12">
        {/* Progress indicator */}
        <nav aria-label="Interview preparation steps" className="mb-8">
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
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

        {readyForSetup && profileResponse ? (
          /* Post-save Interview Setup readiness confirmation */
          <section
            aria-label="Interview setup ready"
            className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Candidate Profile Confirmed
            </span>
            <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Ready for Interview Setup
            </h1>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Profile{' '}
              <strong className="font-semibold text-slate-800">
                {profileResponse.profile.candidate_name || `#${profileResponse.profile_id}`}
              </strong>{' '}
              ({profileResponse.profile.experience_level}) with{' '}
              <strong className="font-semibold text-slate-800">
                {profileResponse.profile.skills.length}
              </strong>{' '}
              skills is saved in SQLite. Interview mode selection and live AI sessions will be
              connected in Phase 3.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
              <button
                type="button"
                onClick={() => setReadyForSetup(false)}
                className="rounded-full border border-violet-200 bg-violet-50 px-5 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
              >
                Back to Profile Review
              </button>
              <button
                type="button"
                onClick={onBackToDashboard}
                className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105"
              >
                Back to Dashboard
              </button>
            </div>
          </section>
        ) : profileResponse ? (
          /* Phase 2: Editable AI Candidate Profile Review */
          <CandidateProfileReview
            key={profileResponse.profile_id}
            profileResponse={profileResponse}
            isSaving={isSavingProfile}
            saveError={profileSaveError}
            saveSuccess={profileSaveSuccess}
            onSaveProfile={handleSaveProfile}
            onProceedToSetup={() => setReadyForSetup(true)}
            onChangeResume={handleResetToUpload}
            onBackToDashboard={onBackToDashboard}
          />
        ) : (
          /* Step 1: Resume Upload & Extraction */
          <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10">
            <div className="max-w-2xl">
              <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                Step 1 &bull; Mandatory Resume Upload
              </span>
              <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Let&apos;s prepare for your interview
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                Uploading your resume is required before starting an interview session so your
                AI candidate profile and questions can be tailored to your background.
              </p>
            </div>

            <div className="mt-7">
              <ResumeUpload
                selectedFile={selectedResume}
                onFileSelect={handleFileSelect}
                disabled={isBusy}
              />
            </div>

            {/* If resume text was parsed but AI profiling failed, show extracted text preview */}
            {parsedResume && (
              <div className="mt-5 rounded-2xl border border-violet-100 bg-[#faf9fe] p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-violet-700">
                    Resume Text Parsed ({parsedResume.character_count.toLocaleString()} chars)
                  </span>
                  <button
                    type="button"
                    onClick={handleResetToUpload}
                    disabled={isBusy}
                    className="text-xs font-semibold text-violet-700 hover:underline disabled:opacity-50"
                  >
                    Change Resume
                  </button>
                </div>
                <div
                  data-testid="extracted-text-preview"
                  className="max-h-40 overflow-y-auto text-xs leading-relaxed whitespace-pre-wrap text-slate-600"
                >
                  {parsedResume.extracted_text}
                </div>
              </div>
            )}

            {/* Backend API error banner */}
            {apiError && (
              <div
                role="alert"
                data-testid="api-error-banner"
                className="mt-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                <svg
                  className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span>{apiError}</span>
              </div>
            )}

            {/* Bottom status / action bar */}
            <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">
                {isUploading
                  ? 'Extracting text from your resume...'
                  : isProfiling
                    ? 'Generating your AI candidate profile with Gemini...'
                    : parsedResume
                      ? 'Resume text extracted. Retry AI profile generation or change resume.'
                      : selectedResume
                        ? 'Resume selected. Click "Analyze Resume & Continue" to build your profile.'
                        : 'Select a valid PDF or DOCX resume (up to 10 MB) to continue.'}
              </p>

              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  disabled={isBusy}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Back to Dashboard
                </button>
                <button
                  type="button"
                  onClick={handleAnalyzeResume}
                  disabled={!selectedResume || isBusy}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition ${
                    selectedResume && !isBusy
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] hover:brightness-105'
                      : isBusy
                        ? 'cursor-wait bg-violet-500 text-white opacity-90'
                        : 'cursor-not-allowed bg-slate-100 text-slate-400'
                  }`}
                >
                  {isBusy && (
                    <svg
                      className="h-4 w-4 animate-spin text-white"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                      />
                    </svg>
                  )}
                  <span>
                    {isUploading
                      ? 'Analyzing Resume...'
                      : isProfiling
                        ? 'Generating AI Profile...'
                        : parsedResume
                          ? 'Retry AI Profile Extraction'
                          : 'Analyze Resume & Continue'}
                  </span>
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
