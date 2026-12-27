import React, { useState } from 'react';
import { CogniviewLogo } from '../CogniviewLogo';
import { ResumeUpload } from '../interview/ResumeUpload';
import { CandidateProfileReview } from '../interview/CandidateProfileReview';
import { analyzeResumeContent, parseResumeFile } from '../../services/resumeApi';
import { extractCandidateProfile, updateCandidateProfile } from '../../services/profileApi';
import ResumeAnalysisReport from './ResumeAnalysisReport';

export function ResumeAnalyzerPage({ onBackToDashboard, embedded = false }) {
  const [selectedResume, setSelectedResume] = useState(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isProfiling, setIsProfiling] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [apiError, setApiError] = useState('');
  const [parsedResume, setParsedResume] = useState(null);
  const [isTextPreviewOpen, setIsTextPreviewOpen] = useState(false);

  const [profileResponse, setProfileResponse] = useState(null);
  const [analysisResponse, setAnalysisResponse] = useState(null);
  const [analysisError, setAnalysisError] = useState('');
  const [activeTab, setActiveTab] = useState('analysis');

  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveError, setProfileSaveError] = useState('');
  const [profileSaveSuccess, setProfileSaveSuccess] = useState('');

  const isBusy = isParsing || isProfiling || isEvaluating;
  const hasResultsView = Boolean(profileResponse || analysisResponse || analysisError);

  const handleFileSelect = (file) => {
    setSelectedResume(file);
    setApiError('');
    setParsedResume(null);
    setIsTextPreviewOpen(false);
    setProfileResponse(null);
    setAnalysisResponse(null);
    setAnalysisError('');
    setActiveTab('analysis');
    setProfileSaveError('');
    setProfileSaveSuccess('');
  };

  const runAiExtractionAndAnalysis = async (parsedData) => {
    const shouldExtractProfile = !profileResponse;
    const shouldAnalyzeQuality = !analysisResponse;

    if (shouldExtractProfile) {
      setIsProfiling(true);
      setApiError('');
    }
    if (shouldAnalyzeQuality) {
      setIsEvaluating(true);
      setAnalysisError('');
    }

    const payload = {
      resumeText: parsedData.extracted_text,
      filename: parsedData.filename,
      fileType: parsedData.file_type,
    };

    try {
      const [profileOutcome, analysisOutcome] = await Promise.allSettled([
        shouldExtractProfile
          ? extractCandidateProfile(payload)
          : Promise.resolve(profileResponse),
        shouldAnalyzeQuality
          ? analyzeResumeContent(payload)
          : Promise.resolve(analysisResponse),
      ]);

      if (shouldExtractProfile) {
        if (profileOutcome.status === 'fulfilled') {
          setProfileResponse(profileOutcome.value);
        } else {
          const err = profileOutcome.reason;
          setApiError(
            err instanceof Error && err.message
              ? err.message
              : 'Unable to extract AI candidate profile.'
          );
        }
      }

      if (shouldAnalyzeQuality) {
        if (analysisOutcome.status === 'fulfilled') {
          setAnalysisResponse(analysisOutcome.value);
        } else {
          const err = analysisOutcome.reason;
          setAnalysisError(
            err instanceof Error && err.message
              ? err.message
              : 'Unable to evaluate resume quality.'
          );
        }
      }
    } finally {
      setIsProfiling(false);
      setIsEvaluating(false);
    }
  };

  const handleRetryAnalysis = async () => {
    if (!parsedResume || isEvaluating) {
      return;
    }
    setIsEvaluating(true);
    setAnalysisError('');
    try {
      const result = await analyzeResumeContent({
        resumeText: parsedResume.extracted_text,
        filename: parsedResume.filename,
        fileType: parsedResume.file_type,
      });
      setAnalysisResponse(result);
    } catch (error) {
      setAnalysisError(
        error instanceof Error && error.message
          ? error.message
          : 'Unable to evaluate resume quality.'
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleAnalyzeResume = async () => {
    if (!selectedResume || isBusy) {
      return;
    }

    setApiError('');
    let parseResult = parsedResume;

    if (!parseResult) {
      setIsParsing(true);
      try {
        parseResult = await parseResumeFile(selectedResume);
        setParsedResume(parseResult);
      } catch (error) {
        setParsedResume(null);
        setApiError(
          error instanceof Error && error.message
            ? error.message
            : 'An unexpected error occurred while parsing your resume.'
        );
        setIsParsing(false);
        return;
      } finally {
        setIsParsing(false);
      }
    }

    await runAiExtractionAndAnalysis(parseResult);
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

  const handleReset = () => {
    setSelectedResume(null);
    setParsedResume(null);
    setIsTextPreviewOpen(false);
    setProfileResponse(null);
    setAnalysisResponse(null);
    setAnalysisError('');
    setActiveTab('analysis');
    setApiError('');
    setProfileSaveError('');
    setProfileSaveSuccess('');
  };

  const content = (
    <div className="mx-auto max-w-4xl space-y-6">
        {!hasResultsView ? (
          <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10">
            <div className="max-w-2xl">
              <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
                Resume Analyzer
              </span>
              <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Analyze your resume with Cogniview AI
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                Upload a PDF or DOCX resume (up to 10 MB) to extract structured candidate details,
                skills, projects, education, and suggested focus areas.
              </p>
            </div>

            <div className="mt-7">
              <ResumeUpload
                selectedFile={selectedResume}
                onFileSelect={handleFileSelect}
                disabled={isBusy}
              />
            </div>

            {apiError && (
              <div
                role="alert"
                data-testid="analyzer-error-banner"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {apiError}
              </div>
            )}

            <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">
                {isParsing
                  ? 'Parsing document text...'
                  : isProfiling || isEvaluating
                    ? 'Running AI resume analysis and profile extraction with Gemini...'
                    : parsedResume
                      ? 'Resume text parsed. Retry AI analysis or choose another file.'
                      : selectedResume
                        ? 'Click "Analyze Resume" to evaluate your resume and extract your profile.'
                        : 'Select a valid PDF or DOCX file to begin.'}
              </p>

              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  disabled={isBusy}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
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
                    <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                  )}
                  <span>
                    {isParsing
                      ? 'Parsing Resume...'
                      : isProfiling || isEvaluating
                        ? 'Analyzing Resume...'
                        : parsedResume
                          ? 'Retry Analysis'
                          : 'Analyze Resume'}
                  </span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-white p-2 shadow-xs">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('analysis')}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                    activeTab === 'analysis'
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-violet-50 hover:text-violet-700'
                  }`}
                >
                  AI Resume Analysis
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className={`rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
                    activeTab === 'profile'
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-violet-50 hover:text-violet-700'
                  }`}
                >
                  Candidate Profile &amp; Edit
                </button>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
              >
                Upload Another Resume
              </button>
            </div>

            {activeTab === 'analysis' ? (
              <ResumeAnalysisReport
                analysisResult={analysisResponse?.analysis || null}
                filename={parsedResume?.filename}
                fileType={parsedResume?.file_type}
                isAnalyzing={isEvaluating}
                analysisError={analysisError}
                onRetryAnalysis={handleRetryAnalysis}
                onAnalyzeAnother={handleReset}
              />
            ) : profileResponse ? (
              <CandidateProfileReview
                key={profileResponse.profile_id}
                profileResponse={profileResponse}
                isSaving={isSavingProfile}
                saveError={profileSaveError}
                saveSuccess={profileSaveSuccess}
                onSaveProfile={handleSaveProfile}
                onChangeResume={handleReset}
                onBackToDashboard={onBackToDashboard}
                showProceedButton={false}
              />
            ) : (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">
                {apiError || 'Candidate profile extraction could not be completed.'}
              </div>
            )}
          </div>
        )}

        {/* Collapsible extracted resume text preview */}
        {parsedResume && (
          <section className="no-print rounded-2xl border border-violet-100 bg-white p-5 shadow-xs">
            <button
              type="button"
              onClick={() => setIsTextPreviewOpen((prev) => !prev)}
              aria-expanded={isTextPreviewOpen}
              className="flex w-full items-center justify-between gap-3 text-left"
            >
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900">
                  Extracted Resume Text Preview
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {parsedResume.filename} &bull; {parsedResume.file_type.toUpperCase()} &bull;{' '}
                  {parsedResume.character_count.toLocaleString()} characters
                  {parsedResume.page_count != null ? ` • ${parsedResume.page_count} page(s)` : ''}
                </p>
              </div>
              <span className="rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                {isTextPreviewOpen ? 'Hide Text' : 'Show Text'}
              </span>
            </button>

            {isTextPreviewOpen && (
              <div
                data-testid="analyzer-extracted-text"
                className="mt-4 max-h-64 overflow-y-auto rounded-xl border border-violet-100 bg-[#faf9fe] p-4 text-xs leading-relaxed whitespace-pre-wrap text-slate-700"
              >
                {parsedResume.extracted_text}
              </div>
            )}
          </section>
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
