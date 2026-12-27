import React, { useMemo, useState } from 'react';

const INTERVIEW_MODES = [
  {
    id: 'live_video',
    badge: 'Mode A',
    title: 'Live AI Video Interview',
    description: 'Voice and video conversation with an AI interviewer.',
    highlights: [
      'Webcam & microphone conversation',
      'Spoken AI interviewer & adaptive follow-ups',
      'Resume-based technical & HR questions',
    ],
  },
  {
    id: 'chatbot_technical',
    badge: 'Mode B',
    title: 'Chatbot Technical Interview',
    description: 'Text-based AI technical interview with interactive questions, MCQs, and answer evaluation.',
    highlights: [
      'Text-based AI conversation & MCQs',
      'AI-powered answer evaluation & feedback',
      'Built-in programming challenges',
    ],
  },
];

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced'];
const DURATIONS = [15, 20, 30, 45, 60];
const QUESTION_COUNTS = [5];
const LANGUAGES = ['Python', 'Java', 'C', 'C++', 'JavaScript'];
const EXPERIENCE_LEVELS = [
  'Entry-Level / Intern',
  'Junior',
  'Mid-Level',
  'Senior',
  'Lead / Principal',
  'Not Specified',
];

export function InterviewSetup({
  profileResponse,
  isCreating,
  apiError,
  onCreateSession,
  onBackToProfile,
  backButtonLabel = 'Edit Profile in Resume Analyzer',
  onBackToDashboard,
}) {
  const profile = useMemo(() => profileResponse?.profile || {}, [profileResponse]);

  const suggestedTopics = useMemo(() => {
    const merged = [
      ...(profile.suggested_focus_areas || []),
      ...(profile.skills || []),
    ];
    return Array.from(new Set(merged.map((t) => t.trim()).filter(Boolean))).slice(0, 10);
  }, [profile]);

  const [mode, setMode] = useState('chatbot_technical');
  const [targetRole, setTargetRole] = useState(profile.headline || 'Software Engineer');
  const [experienceLevel, setExperienceLevel] = useState(
    profile.experience_level || 'Not Specified'
  );
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [questionCount, setQuestionCount] = useState(5);
  const [programmingLanguage, setProgrammingLanguage] = useState('Python');
  const [selectedTopics, setSelectedTopics] = useState(() => suggestedTopics.slice(0, 3));
  const [topicDraft, setTopicDraft] = useState('');
  const [validationError, setValidationError] = useState('');

  const toggleTopic = (topic) => {
    setSelectedTopics((prev) =>
      prev.includes(topic) ? prev.filter((item) => item !== topic) : [...prev, topic]
    );
  };

  const handleAddTopic = () => {
    const trimmed = topicDraft.trim();
    if (!trimmed) return;
    if (!selectedTopics.includes(trimmed)) {
      setSelectedTopics((prev) => [...prev, trimmed]);
    }
    setTopicDraft('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedRole = targetRole.trim();
    if (trimmedRole.length < 2) {
      setValidationError('Please enter a target job role (at least 2 characters).');
      return;
    }

    setValidationError('');
    onCreateSession({
      candidate_profile_id: profileResponse.profile_id,
      target_role: trimmedRole,
      experience_level: experienceLevel,
      mode,
      difficulty,
      duration_minutes: durationMinutes,
      question_count: questionCount,
      programming_language: mode === 'chatbot_technical' ? programmingLanguage : null,
      topics: mode === 'chatbot_technical' ? selectedTopics : [],
    });
  };

  const activeError = validationError || apiError;

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-violet-100 bg-white p-6 shadow-[0_20px_55px_-18px_rgba(124,58,237,0.2)] sm:p-10"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-violet-700">
            Interview Configuration
          </span>
          <h1 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Configure your AI interview
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Choose your interview format and difficulty. Questions will be personalized using your
            confirmed profile ({profile.candidate_name || `Profile #${profileResponse.profile_id}`}).
          </p>
        </div>

        {onBackToProfile && (
          <button
            type="button"
            disabled={isCreating}
            onClick={onBackToProfile}
            className="rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50 sm:text-sm"
          >
            {backButtonLabel}
          </button>
        )}
      </div>

      {/* Mode Selection */}
      <div className="mt-7">
        <label className="mb-3 block text-xs font-semibold uppercase tracking-wider text-slate-600">
          Select Interview Mode
        </label>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {INTERVIEW_MODES.map((item) => {
            const selected = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isCreating}
                onClick={() => setMode(item.id)}
                className={`flex flex-col justify-between rounded-2xl border p-5 text-left transition-all ${
                  selected
                    ? 'border-violet-500 bg-violet-50/70 shadow-[0_10px_28px_-10px_rgba(124,58,237,0.3)] ring-1 ring-violet-400/50'
                    : 'border-violet-100 bg-[#faf9fe] hover:border-violet-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-violet-700 ring-1 ring-violet-200">
                      {item.badge}
                    </span>
                    {selected && (
                      <span className="text-xs font-semibold text-violet-700">Selected</span>
                    )}
                  </div>
                  <h2 className="font-display mt-3 text-base font-bold text-slate-900">
                    {item.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                </div>

                <ul className="mt-4 space-y-1.5 text-xs text-slate-600">
                  {item.highlights.map((h) => (
                    <li key={h} className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>
      </div>

      {/* Role, Experience, Difficulty, Duration, Question Count */}
      <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">
          <label
            htmlFor="setup-target-role"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Target Job Role
          </label>
          <input
            id="setup-target-role"
            type="text"
            value={targetRole}
            disabled={isCreating}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g. Backend Python Developer"
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="setup-experience-level"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Experience Level
          </label>
          <select
            id="setup-experience-level"
            value={experienceLevel}
            disabled={isCreating}
            onChange={(e) => setExperienceLevel(e.target.value)}
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          >
            {EXPERIENCE_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="setup-difficulty"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Difficulty
          </label>
          <select
            id="setup-difficulty"
            value={difficulty}
            disabled={isCreating}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          >
            {DIFFICULTIES.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="setup-duration"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Duration (Minutes)
          </label>
          <select
            id="setup-duration"
            value={durationMinutes}
            disabled={isCreating}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          >
            {DURATIONS.map((mins) => (
              <option key={mins} value={mins}>
                {mins} minutes
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="setup-question-count"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Number of Questions
          </label>
          <select
            id="setup-question-count"
            value={questionCount}
            disabled={isCreating}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
          >
            {QUESTION_COUNTS.map((cnt) => (
              <option key={cnt} value={cnt}>
                {cnt} questions
              </option>
            ))}
          </select>
        </div>

        {mode === 'chatbot_technical' && (
          <div>
            <label
              htmlFor="setup-language"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Programming Language
            </label>
            <select
              id="setup-language"
              value={programmingLanguage}
              disabled={isCreating}
              onChange={(e) => setProgrammingLanguage(e.target.value)}
              className="w-full rounded-xl border border-violet-200 bg-[#faf9fe] px-3.5 py-2.5 text-sm text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none disabled:opacity-60"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Technical Topics for Chatbot Mode */}
      {mode === 'chatbot_technical' && (
        <div className="mt-6 rounded-2xl border border-violet-100 bg-[#faf9fe] p-4 sm:p-5">
          <label className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Technical Topics
          </label>

          {suggestedTopics.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {suggestedTopics.map((topic) => {
                const active = selectedTopics.includes(topic);
                return (
                  <button
                    key={topic}
                    type="button"
                    disabled={isCreating}
                    onClick={() => toggleTopic(topic)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? 'bg-violet-600 text-white shadow-xs'
                        : 'bg-white text-slate-600 ring-1 ring-violet-200 hover:bg-violet-50'
                    }`}
                  >
                    {active ? `✓ ${topic}` : topic}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={topicDraft}
              disabled={isCreating}
              onChange={(e) => setTopicDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTopic();
                }
              }}
              placeholder="Add custom technical topic (e.g. Dynamic Programming)"
              aria-label="Add custom technical topic"
              className="min-w-0 flex-1 rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-violet-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={isCreating || !topicDraft.trim()}
              onClick={handleAddTopic}
              className="rounded-xl bg-violet-100 px-4 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-200 disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {/* Configuration Summary */}
      <div className="mt-6 rounded-2xl border border-violet-200/80 bg-gradient-to-br from-violet-50/70 to-fuchsia-50/40 p-5">
        <h3 className="font-display text-sm font-bold text-slate-900">
          Session Configuration Summary
        </h3>
        <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
          <div>
            <span className="text-slate-500">Mode</span>
            <p className="mt-0.5 font-semibold text-slate-900">
              {mode === 'live_video' ? 'Live AI Video Interview' : 'Chatbot Technical Interview'}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Target Role</span>
            <p className="mt-0.5 font-semibold text-slate-900">{targetRole || '—'}</p>
          </div>
          <div>
            <span className="text-slate-500">Difficulty &amp; Level</span>
            <p className="mt-0.5 font-semibold text-slate-900">
              {difficulty} &bull; {experienceLevel}
            </p>
          </div>
          <div>
            <span className="text-slate-500">Duration</span>
            <p className="mt-0.5 font-semibold text-slate-900">{durationMinutes} minutes</p>
          </div>
          <div>
            <span className="text-slate-500">Questions</span>
            <p className="mt-0.5 font-semibold text-slate-900">{questionCount} AI questions</p>
          </div>
          {mode === 'chatbot_technical' && (
            <div>
              <span className="text-slate-500">Language</span>
              <p className="mt-0.5 font-semibold text-violet-700">{programmingLanguage}</p>
            </div>
          )}
        </div>
        <p className="mt-3 border-t border-violet-200/60 pt-3 text-[11px] text-slate-600">
          Privacy &amp; Integrity Notice: Any browser focus or camera events logged during an
          interview are strictly transparent and advisory—webcam recordings are not stored by
          default, and candidates are never automatically disqualified.
        </p>
      </div>

      {activeError && (
        <div
          role="alert"
          data-testid="setup-error-banner"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          {activeError}
        </div>
      )}

      {/* Footer actions */}
      <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-6 sm:flex-row sm:items-center">
        <button
          type="button"
          disabled={isCreating}
          onClick={onBackToDashboard}
          className="rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          Back to Dashboard
        </button>

        <button
          type="submit"
          disabled={isCreating}
          className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,58,237,0.45)] transition hover:brightness-105 disabled:cursor-wait disabled:opacity-75"
        >
          {isCreating && (
            <svg className="h-4 w-4 animate-spin text-white" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
            </svg>
          )}
          <span>{isCreating ? 'Generating AI Questions...' : 'Create Session & Generate Questions'}</span>
        </button>
      </div>
    </form>
  );
}
