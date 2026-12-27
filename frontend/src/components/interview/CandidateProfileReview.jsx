import React, { useMemo, useState } from 'react';

const EXPERIENCE_LEVELS = [
  'Entry-Level / Intern',
  'Junior',
  'Mid-Level',
  'Senior',
  'Lead / Principal',
  'Not Specified',
];

function EditableListSection({ label, items, placeholder, onChange, disabled }) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft('');
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAdd();
    }
  };

  const handleItemChange = (index, value) => {
    const next = [...items];
    next[index] = value;
    onChange(next);
  };

  const handleRemove = (index) => {
    onChange(items.filter((_, i) => i !== index));
  };

  return (
    <div className="rounded-2xl border border-violet-100 bg-[#faf9fe] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          {label}
        </label>
        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-violet-700 ring-1 ring-violet-100">
          {items.length}
        </span>
      </div>

      {items.length > 0 ? (
        <ul className="mb-3 space-y-2">
          {items.map((item, idx) => (
            <li key={`${label}-${idx}`} className="flex items-center gap-2">
              <input
                type="text"
                value={item}
                disabled={disabled}
                onChange={(e) => handleItemChange(idx, e.target.value)}
                aria-label={`${label} item ${idx + 1}`}
                className="min-w-0 flex-1 rounded-xl border border-violet-200/80 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-violet-500 focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleRemove(idx)}
                aria-label={`Remove ${label} item ${idx + 1}`}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 text-xs text-slate-400">No entries listed yet.</p>
      )}

      <div className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={`Add ${label}`}
          className="min-w-0 flex-1 rounded-xl border border-violet-200/80 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none disabled:opacity-60"
        />
        <button
          type="button"
          disabled={disabled || !draft.trim()}
          onClick={handleAdd}
          className="shrink-0 rounded-xl bg-violet-100 px-3.5 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add
        </button>
      </div>
    </div>
  );
}

function normalizeFormState(profile) {
  return {
    candidate_name: profile?.candidate_name || '',
    headline: profile?.headline || '',
    experience_level: profile?.experience_level || 'Not Specified',
    years_of_experience:
      profile?.years_of_experience !== null && profile?.years_of_experience !== undefined
        ? String(profile.years_of_experience)
        : '',
    skills: Array.isArray(profile?.skills) ? [...profile.skills] : [],
    projects: Array.isArray(profile?.projects) ? [...profile.projects] : [],
    education: Array.isArray(profile?.education) ? [...profile.education] : [],
    suggested_focus_areas: Array.isArray(profile?.suggested_focus_areas)
      ? [...profile.suggested_focus_areas]
      : [],
    summary: profile?.summary || '',
  };
}

export function CandidateProfileReview({
  profileResponse,
  isSaving,
  saveError,
  saveSuccess,
  onSaveProfile,
  onProceedToSetup,
  onChangeResume,
  onBackToDashboard,
  showProceedButton = true,
}) {
  const initialForm = useMemo(
    () => normalizeFormState(profileResponse?.profile),
    [profileResponse]
  );

  const [form, setForm] = useState(initialForm);
  const [localError, setLocalError] = useState('');

  const isDirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(initialForm),
    [form, initialForm]
  );

  const buildValidatedPayload = () => {
    const trimmedSummary = form.summary.trim();
    if (!trimmedSummary) {
      setLocalError('Summary cannot be empty.');
      return null;
    }

    let parsedYears = null;
    if (form.years_of_experience !== '') {
      const num = Number(form.years_of_experience);
      if (Number.isNaN(num) || num < 0 || num > 60) {
        setLocalError('Years of experience must be between 0 and 60.');
        return null;
      }
      parsedYears = num;
    }

    setLocalError('');
    return {
      candidate_name: form.candidate_name.trim() || null,
      headline: form.headline.trim() || null,
      experience_level: form.experience_level,
      years_of_experience: parsedYears,
      skills: form.skills.map((s) => s.trim()).filter(Boolean),
      projects: form.projects.map((p) => p.trim()).filter(Boolean),
      education: form.education.map((e) => e.trim()).filter(Boolean),
      suggested_focus_areas: form.suggested_focus_areas.map((f) => f.trim()).filter(Boolean),
      summary: trimmedSummary,
    };
  };

  const handleSave = async () => {
    const payload = buildValidatedPayload();
    if (!payload) return false;
    return onSaveProfile(payload);
  };

  const handleProceed = async () => {
    if (isDirty) {
      const payload = buildValidatedPayload();
      if (!payload) return;
      const savedOk = await onSaveProfile(payload);
      if (!savedOk) return;
    }
    onProceedToSetup();
  };

  const combinedError = localError || saveError;

  return (
    <section
      aria-label="AI Candidate Profile Review"
      className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
              AI Candidate Profile Review
            </span>
            {isDirty ? (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200">
                Unsaved changes
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                Synced with SQLite (#{profileResponse.profile_id})
              </span>
            )}
          </div>
          <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Review &amp; refine your AI profile
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Verify the details extracted from{' '}
            <strong className="font-semibold text-slate-800">
              {profileResponse.source_filename || 'your resume'}
            </strong>
            . You can edit any field before proceeding to interview setup.
          </p>
        </div>

        <button
          type="button"
          disabled={isSaving}
          onClick={onChangeResume}
          className="rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50 sm:text-sm"
        >
          Change Resume
        </button>
      </div>

      {/* Core scalar fields */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="profile-candidate-name"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Candidate Name
          </label>
          <input
            id="profile-candidate-name"
            type="text"
            value={form.candidate_name}
            disabled={isSaving}
            onChange={(e) => setForm({ ...form, candidate_name: e.target.value })}
            placeholder="Not specified in resume"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="profile-headline"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Professional Headline
          </label>
          <input
            id="profile-headline"
            type="text"
            value={form.headline}
            disabled={isSaving}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            placeholder="e.g. Full-Stack Developer"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="profile-experience-level"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Experience Level
          </label>
          <select
            id="profile-experience-level"
            value={form.experience_level}
            disabled={isSaving}
            onChange={(e) => setForm({ ...form, experience_level: e.target.value })}
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          >
            {EXPERIENCE_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="profile-years"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Years of Experience
          </label>
          <input
            id="profile-years"
            type="number"
            min="0"
            max="60"
            step="0.5"
            value={form.years_of_experience}
            disabled={isSaving}
            onChange={(e) => setForm({ ...form, years_of_experience: e.target.value })}
            placeholder="e.g. 2"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      {/* AI-generated summary */}
      <div className="mt-5">
        <label
          htmlFor="profile-summary"
          className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
        >
          AI-Generated Summary
        </label>
        <textarea
          id="profile-summary"
          rows={3}
          value={form.summary}
          disabled={isSaving}
          onChange={(e) => setForm({ ...form, summary: e.target.value })}
          className="w-full rounded-2xl border border-violet-200 bg-[#faf9fe] p-3.5 text-sm leading-relaxed text-slate-800 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
        />
      </div>

      {/* Editable list sections */}
      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <EditableListSection
          label="Skills"
          items={form.skills}
          placeholder="Add a skill (e.g. TypeScript)"
          disabled={isSaving}
          onChange={(skills) => setForm({ ...form, skills })}
        />
        <EditableListSection
          label="Projects"
          items={form.projects}
          placeholder="Add a project"
          disabled={isSaving}
          onChange={(projects) => setForm({ ...form, projects })}
        />
        <EditableListSection
          label="Education"
          items={form.education}
          placeholder="Add degree or institution"
          disabled={isSaving}
          onChange={(education) => setForm({ ...form, education })}
        />
        <EditableListSection
          label="Suggested Focus Areas"
          items={form.suggested_focus_areas}
          placeholder="Add an interview focus area"
          disabled={isSaving}
          onChange={(suggested_focus_areas) => setForm({ ...form, suggested_focus_areas })}
        />
      </div>

      {/* Feedback banners */}
      {combinedError && (
        <div
          role="alert"
          data-testid="profile-error-banner"
          className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {combinedError}
        </div>
      )}

      {saveSuccess && !combinedError && (
        <div
          role="status"
          data-testid="profile-save-success"
          className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
        >
          {saveSuccess}
        </div>
      )}

      {/* Footer action bar */}
      <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
        <button
          type="button"
          disabled={isSaving}
          onClick={onBackToDashboard}
          className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Back to Dashboard
        </button>

        <div className="flex w-full flex-wrap items-center justify-end gap-3 sm:w-auto">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className={
              showProceedButton
                ? 'rounded-full border border-violet-300 bg-violet-50 px-5 py-2.5 text-sm font-semibold text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-60'
                : 'rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60'
            }
          >
            {isSaving ? 'Saving Profile...' : 'Save Profile'}
          </button>

          {showProceedButton && (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleProceed}
              className="rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Proceed to Interview Setup'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
