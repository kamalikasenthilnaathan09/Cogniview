import React, { useEffect, useState } from 'react';
import { getLatestCandidateProfile } from '../../services/profileApi';
import { analyzeJobMatch } from '../../services/jdApi';
import { JobMatchReport } from './JobMatchReport';

export function JobDescriptionAnalyzerPage({
  onOpenResumeAnalyzer,
  onBackToDashboard,
}) {
  const [savedProfile, setSavedProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [jobTitle, setJobTitle] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  const [validationError, setValidationError] = useState('');
  const [apiError, setApiError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [matchResponse, setMatchResponse] = useState(null);

  useEffect(() => {
    let cancelled = false;

    getLatestCandidateProfile()
      .then((res) => {
        if (!cancelled) {
          setSavedProfile(res);
          setProfileMissing(false);
          setProfileError('');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err && err.status === 404) {
          setProfileMissing(true);
          setProfileError('');
        } else {
          setProfileError(
            err instanceof Error && err.message
              ? err.message
              : 'Unable to load your saved candidate profile.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingProfile(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAnalyzeSubmit = async (e) => {
    e.preventDefault();
    if (isAnalyzing || !savedProfile) {
      return;
    }

    const trimmedJd = jobDescription.trim();
    if (!trimmedJd) {
      setValidationError('Please paste a job description before analyzing.');
      return;
    }
    if (trimmedJd.length < 30) {
      setValidationError('Job description must be at least 30 characters long.');
      return;
    }
    if (trimmedJd.length > 25000) {
      setValidationError('Job description must be 25,000 characters or fewer.');
      return;
    }

    setValidationError('');
    setApiError('');
    setIsAnalyzing(true);

    try {
      const result = await analyzeJobMatch({
        jobTitle,
        companyName,
        jobDescription: trimmedJd,
        profileId: savedProfile.profile_id,
      });
      setMatchResponse(result);
    } catch (err) {
      setApiError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to complete job description matching.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeAnother = () => {
    setMatchResponse(null);
    setApiError('');
    setValidationError('');
  };

  if (isLoadingProfile) {
    return (
      <div className="mx-auto max-w-4xl rounded-3xl border border-violet-100 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto h-9 w-9 animate-spin rounded-full border-3 border-violet-200 border-t-violet-600" />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Loading your saved candidate profile...
        </p>
      </div>
    );
  }

  if (profileMissing) {
    return (
      <section className="mx-auto max-w-3xl rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.18)] sm:p-10">
        <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
          Candidate Profile Required
        </span>
        <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
          Create a candidate profile first
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
          Job Description Matching compares job requirements against your saved candidate profile.
          Upload and analyze your resume in Resume Analyzer first, then return here to match against any job description.
        </p>
        <div className="mt-7 flex flex-wrap gap-3 border-t border-slate-100 pt-6">
          <button
            type="button"
            onClick={onOpenResumeAnalyzer}
            className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:brightness-105 cursor-pointer"
          >
            Go to Resume Analyzer
          </button>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </section>
    );
  }

  if (profileError) {
    return (
      <section className="mx-auto max-w-3xl rounded-3xl border border-rose-200 bg-rose-50 p-6 space-y-4">
        <h2 className="text-base font-bold text-rose-900">
          Unable to load candidate profile
        </h2>
        <p className="text-sm text-rose-700">{profileError}</p>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="rounded-xl border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100/50 cursor-pointer"
        >
          Back to Dashboard
        </button>
      </section>
    );
  }

  const profile = savedProfile?.profile;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Saved Profile Summary Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-violet-100 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">
            Matching Against Saved Profile
          </p>
          <p className="mt-0.5 text-sm font-bold text-slate-900">
            {profile?.candidate_name || 'Candidate Profile'}
            {profile?.headline ? ` — ${profile.headline}` : ''}
          </p>
          <p className="text-xs text-slate-500">
            {profile?.experience_level || 'Not Specified'} &bull;{' '}
            {Array.isArray(profile?.skills) ? profile.skills.length : 0} skills listed
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenResumeAnalyzer}
          className="self-start rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 sm:self-auto cursor-pointer"
        >
          Edit Profile in Resume Analyzer
        </button>
      </div>

      {matchResponse ? (
        <JobMatchReport
          matchResult={matchResponse.match}
          jobTitle={matchResponse.job_title}
          companyName={matchResponse.company_name}
          candidateName={matchResponse.candidate_name}
          onAnalyzeAnother={handleAnalyzeAnother}
        />
      ) : (
        <section className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.18)] sm:p-9">
          <div className="max-w-2xl">
            <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
              Job Description Analyzer
            </span>
            <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Compare your profile to a target job
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Paste a job description below to see skill alignment, missing requirements,
              experience compatibility, tailored resume improvements, and interview prep topics.
            </p>
          </div>

          <form onSubmit={handleAnalyzeSubmit} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="jd-job-title"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Job Title (Optional)
                </label>
                <input
                  id="jd-job-title"
                  type="text"
                  maxLength={200}
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  disabled={isAnalyzing}
                  placeholder="e.g., Backend Engineering Intern"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div>
                <label
                  htmlFor="jd-company-name"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Company Name (Optional)
                </label>
                <input
                  id="jd-company-name"
                  type="text"
                  maxLength={200}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  disabled={isAnalyzing}
                  placeholder="e.g., Cogniview Labs"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="jd-description"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Job Description <span className="text-rose-500">*</span>
                </label>
                <span className="text-xs text-slate-400">
                  {jobDescription.trim().length.toLocaleString()} / 25,000 chars
                </span>
              </div>
              <textarea
                id="jd-description"
                rows={9}
                value={jobDescription}
                onChange={(e) => {
                  setJobDescription(e.target.value);
                  if (validationError) setValidationError('');
                }}
                disabled={isAnalyzing}
                placeholder="Paste the full job responsibilities, required skills, and qualifications here..."
                className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
              />
            </div>

            {(validationError || apiError) && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
              >
                {validationError || apiError}
              </div>
            )}

            <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">
                Uses your saved candidate profile without re-uploading your resume.
              </p>

              <div className="flex w-full items-center justify-end gap-3 sm:w-auto">
                <button
                  type="button"
                  onClick={onBackToDashboard}
                  disabled={isAnalyzing}
                  className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                >
                  Back to Dashboard
                </button>
                <button
                  type="submit"
                  disabled={isAnalyzing}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 disabled:cursor-wait disabled:opacity-80 cursor-pointer"
                >
                  {isAnalyzing && (
                    <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                  )}
                  <span>{isAnalyzing ? 'Analyzing Match...' : 'Analyze Job Match'}</span>
                </button>
              </div>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
