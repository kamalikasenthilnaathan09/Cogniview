import React, { useState } from 'react';
import { CogniviewLogo } from '../CogniviewLogo';
import { ResumeUpload } from './ResumeUpload';
import { parseResumeFile } from '../../services/resumeApi';

const INTERVIEW_STEPS = [
  { number: 1, label: 'Resume Upload', status: 'current' },
  { number: 2, label: 'Interview Setup', status: 'upcoming' },
  { number: 3, label: 'AI Interview', status: 'upcoming' },
  { number: 4, label: 'Evaluation', status: 'upcoming' },
];

export function InterviewPage({ onBackToDashboard }) {
  const [selectedResume, setSelectedResume] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [parsedResume, setParsedResume] = useState(null);

  const handleFileSelect = (file) => {
    setSelectedResume(file);
    setApiError('');
    setParsedResume(null);
  };

  const handleAnalyzeResume = async () => {
    if (!selectedResume || isUploading) {
      return;
    }

    setIsUploading(true);
    setApiError('');

    try {
      const result = await parseResumeFile(selectedResume);
      setParsedResume(result);
    } catch (error) {
      setParsedResume(null);
      setApiError(
        error instanceof Error && error.message
          ? error.message
          : 'An unexpected error occurred while analyzing your resume.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleResetToUpload = () => {
    setSelectedResume(null);
    setParsedResume(null);
    setApiError('');
  };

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
            {INTERVIEW_STEPS.map((step) => {
              const isCurrent = step.status === 'current';
              return (
                <li
                  key={step.number}
                  className={`flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                    isCurrent
                      ? 'border-violet-300 bg-white text-violet-700 shadow-[0_8px_24px_-10px_rgba(124,58,237,0.28)]'
                      : 'border-violet-100/80 bg-white/60 text-slate-400'
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isCurrent
                        ? 'bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white'
                        : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    {step.number}
                  </span>
                  <span className="truncate">{step.label}</span>
                </li>
              );
            })}
          </ol>
        </nav>

        {parsedResume ? (
          /* Successful extraction result panel */
          <section
            aria-label="Resume extraction result"
            className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Resume Text Extracted Successfully
                </span>
                <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Your resume is ready for review
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Extracted <strong className="font-semibold text-slate-800">{parsedResume.character_count.toLocaleString()}</strong> characters from{' '}
                  <strong className="font-semibold text-slate-800">{parsedResume.filename}</strong>.
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetToUpload}
                className="rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 sm:text-sm"
              >
                Upload Another Resume
              </button>
            </div>

            {/* Metadata cards */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Filename
                </p>
                <p className="mt-1 truncate text-sm font-semibold text-slate-800" title={parsedResume.filename}>
                  {parsedResume.filename}
                </p>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  File Type
                </p>
                <p className="mt-1 text-sm font-semibold uppercase text-violet-700">
                  {parsedResume.file_type}
                </p>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Character Count
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {parsedResume.character_count.toLocaleString()}
                </p>
              </div>
              <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Page Count
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {parsedResume.page_count != null ? parsedResume.page_count : 'N/A (DOCX)'}
                </p>
              </div>
            </div>

            {/* Scrollable extracted text preview */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Extracted Text Preview
                </h2>
                <span className="text-[11px] text-slate-400">Scroll to inspect</span>
              </div>
              <div
                data-testid="extracted-text-preview"
                className="max-h-72 overflow-y-auto rounded-2xl border border-violet-100 bg-[#faf9fe] p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-700"
              >
                {parsedResume.extracted_text}
              </div>
            </div>

            <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">
                AI candidate profiling and personalized interview setup will be connected in the next step.
              </p>
              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <button
                  type="button"
                  onClick={handleResetToUpload}
                  className="rounded-full border border-violet-200 bg-white px-5 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
                >
                  Change Resume
                </button>
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Back to Dashboard
                </button>
              </div>
            </div>
          </section>
        ) : (
          /* Resume upload card */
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
                questions can be tailored to your background and skills.
              </p>
            </div>

            <div className="mt-7">
              <ResumeUpload
                selectedFile={selectedResume}
                onFileSelect={handleFileSelect}
                disabled={isUploading}
              />
            </div>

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
                  ? 'Sending your resume to the Cogniview parser...'
                  : selectedResume
                    ? 'Resume selected. Click "Analyze Resume & Continue" to extract text.'
                    : 'Select a valid PDF or DOCX resume (up to 10 MB) to continue.'}
              </p>

              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  disabled={isUploading}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Back to Dashboard
                </button>
                <button
                  type="button"
                  onClick={handleAnalyzeResume}
                  disabled={!selectedResume || isUploading}
                  className={`inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition ${
                    selectedResume && !isUploading
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] hover:brightness-105'
                      : isUploading
                        ? 'cursor-wait bg-violet-500 text-white opacity-90'
                        : 'cursor-not-allowed bg-slate-100 text-slate-400'
                  }`}
                >
                  {isUploading && (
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
                  <span>{isUploading ? 'Analyzing Resume...' : 'Analyze Resume & Continue'}</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
