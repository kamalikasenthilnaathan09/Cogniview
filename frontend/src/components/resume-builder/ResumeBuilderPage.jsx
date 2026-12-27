import React, { useEffect, useState } from 'react';
import { getLatestCandidateProfile } from '../../services/profileApi';
import { exportResumeFile, generateAtsResume } from '../../services/resumeBuilderApi';
import { ResumeEditor } from './ResumeEditor';
import { ResumePreview } from './ResumePreview';
import { ResumeTemplateSelector } from './ResumeTemplateSelector';
import { getTemplateMeta } from './resumeTemplates';

export function ResumeBuilderPage({
  onOpenResumeAnalyzer,
  onBackToDashboard,
}) {
  const [savedProfile, setSavedProfile] = useState(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [targetRole, setTargetRole] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState('');

  const [resumeDraft, setResumeDraft] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState('classic');

  const [exportingFormat, setExportingFormat] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const [exportError, setExportError] = useState('');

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

  const handleGenerate = async () => {
    if (isGenerating || !savedProfile) return;
    setIsGenerating(true);
    setGenerateError('');
    setExportMessage('');
    setExportError('');

    try {
      const res = await generateAtsResume({
        profileId: savedProfile.profile_id,
        targetRole,
      });
      setResumeDraft(res.resume);
    } catch (err) {
      setGenerateError(
        err instanceof Error && err.message
          ? err.message
          : 'Unable to generate ATS resume.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExport = async (format) => {
    if (!resumeDraft || exportingFormat) return;
    setExportingFormat(format);
    setExportError('');
    setExportMessage('');

    try {
      const filename = await exportResumeFile({
        format,
        template: selectedTemplate,
        resume: resumeDraft,
      });
      setExportMessage(`Downloaded ${filename}`);
    } catch (err) {
      setExportError(
        err instanceof Error && err.message
          ? err.message
          : `Failed to export ${format.toUpperCase()}.`
      );
    } finally {
      setExportingFormat('');
    }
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
          The ATS Resume Builder uses your saved candidate profile to draft a structured,
          ATS-friendly resume without re-uploading your file. Upload and analyze your resume in
          Resume Analyzer first.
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
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Generation & Profile Header */}
      <section className="no-print rounded-3xl border border-violet-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="space-y-1.5">
            <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
              ATS Resume Builder
            </span>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              Build an ATS-friendly resume from your profile
            </h1>
            <p className="text-xs text-slate-500">
              Saved Profile: <span className="font-semibold text-slate-700">{profile?.candidate_name || 'Candidate'}</span>
              {profile?.headline ? ` • ${profile.headline}` : ''} &bull;{' '}
              {Array.isArray(profile?.skills) ? profile.skills.length : 0} skills
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div>
              <label
                htmlFor="rb-target-role"
                className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600"
              >
                Target Role Focus (Optional)
              </label>
              <input
                id="rb-target-role"
                type="text"
                maxLength={200}
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                disabled={isGenerating}
                placeholder="e.g., Backend Software Engineer"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100 sm:w-64"
              />
            </div>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 disabled:cursor-wait disabled:opacity-80 cursor-pointer"
            >
              {isGenerating && (
                <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
              )}
              <span>
                {isGenerating
                  ? 'Generating Resume...'
                  : resumeDraft
                    ? 'Regenerate Resume'
                    : 'Generate Resume'}
              </span>
            </button>
          </div>
        </div>

        {generateError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {generateError}
          </div>
        )}
      </section>

      {resumeDraft && (
        <>
          {/* Template Selector & Export Bar */}
          <section className="no-print space-y-4 rounded-3xl border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  1. Choose an ATS-Friendly Template
                </h2>
                <p className="text-xs text-slate-500">
                  All templates use single-column layouts with standard typography for reliable ATS parsing.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleExport('pdf')}
                  disabled={Boolean(exportingFormat)}
                  className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:brightness-105 disabled:opacity-60 cursor-pointer"
                >
                  {exportingFormat === 'pdf' ? 'Exporting PDF...' : 'Download PDF'}
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('docx')}
                  disabled={Boolean(exportingFormat)}
                  className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-60 cursor-pointer"
                >
                  {exportingFormat === 'docx' ? 'Exporting DOCX...' : 'Download DOCX'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                >
                  Print Resume
                </button>
              </div>
            </div>

            <ResumeTemplateSelector
              resume={resumeDraft}
              selectedTemplate={selectedTemplate}
              onSelectTemplate={setSelectedTemplate}
            />

            {exportMessage && (
              <p className="text-xs font-semibold text-emerald-700">{exportMessage}</p>
            )}
            {exportError && (
              <p role="alert" className="text-xs font-semibold text-rose-700">
                {exportError}
              </p>
            )}
          </section>

          {/* Split Editor + Live Preview */}
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
            <div className="no-print xl:col-span-6">
              <ResumeEditor resume={resumeDraft} onChange={setResumeDraft} />
            </div>

            <div className="xl:col-span-6 xl:sticky xl:top-6">
              <div className="no-print mb-2 flex items-center justify-between px-1">
                <h2 className="text-sm font-bold text-slate-900">
                  Live Preview ({getTemplateMeta(selectedTemplate).name})
                </h2>
                <span className="text-xs text-slate-500">
                  {getTemplateMeta(selectedTemplate).category}
                </span>
              </div>
              <ResumePreview resume={resumeDraft} template={selectedTemplate} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
