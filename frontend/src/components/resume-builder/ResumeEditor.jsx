import React, { useState } from 'react';

function StringListEditor({ label, items, placeholder, onChange }) {
  const [draft, setDraft] = useState('');

  const handleAdd = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    onChange([...items, trimmed]);
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100 cursor-pointer"
        >
          Add
        </button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {items.map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50/70 px-3 py-1 text-xs font-medium text-slate-800"
            >
              <span>{item}</span>
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                &times;
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResumeEditor({ resume, onChange }) {
  const updateField = (field, value) => {
    onChange({ ...resume, [field]: value });
  };

  const updateExperience = (idx, patch) => {
    const next = resume.experience.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    updateField('experience', next);
  };

  const updateProject = (idx, patch) => {
    const next = resume.projects.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    updateField('projects', next);
  };

  const updateEducation = (idx, patch) => {
    const next = resume.education.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    updateField('education', next);
  };

  return (
    <div className="space-y-6 rounded-3xl border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <h2 className="text-base font-bold text-slate-900">Resume Content Editor</h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Edits update your live preview and exports without overwriting your saved Candidate Profile.
        </p>
      </div>

      {/* Optional Profile Photo (Creative Templates Only) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-violet-50/50 px-4 py-3">
        <div>
          <p className="text-xs font-semibold text-slate-800">
            Profile Photo (Optional — Creative Templates Only)
          </p>
          <p className="text-[11px] text-slate-500">
            Shown on Modern Creative and Elegant templates; omitted on ATS-Friendly templates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="rounded-xl border border-violet-200 bg-white px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 cursor-pointer">
            {resume.photo_data_url ? 'Change Photo' : 'Upload Photo'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file || file.size > 1500000) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string') {
                    updateField('photo_data_url', reader.result);
                  }
                };
                reader.readAsDataURL(file);
              }}
            />
          </label>
          {resume.photo_data_url && (
            <button
              type="button"
              onClick={() => updateField('photo_data_url', '')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Personal & Contact Details */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label htmlFor="rb-full-name" className="block text-xs font-semibold text-slate-700">
            Full Name
          </label>
          <input
            id="rb-full-name"
            type="text"
            value={resume.full_name}
            onChange={(e) => updateField('full_name', e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </div>

        <div>
          <label htmlFor="rb-headline" className="block text-xs font-semibold text-slate-700">
            Professional Headline
          </label>
          <input
            id="rb-headline"
            type="text"
            value={resume.headline}
            onChange={(e) => updateField('headline', e.target.value)}
            placeholder="e.g., Full-Stack Software Engineer"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </div>

        <div>
          <label htmlFor="rb-email" className="block text-xs font-semibold text-slate-700">
            Email
          </label>
          <input
            id="rb-email"
            type="email"
            value={resume.email}
            onChange={(e) => updateField('email', e.target.value)}
            placeholder="you@example.com"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </div>

        <div>
          <label htmlFor="rb-phone" className="block text-xs font-semibold text-slate-700">
            Phone (Optional)
          </label>
          <input
            id="rb-phone"
            type="text"
            value={resume.phone}
            onChange={(e) => updateField('phone', e.target.value)}
            placeholder="+91 98765 43210"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </div>

        <div>
          <label htmlFor="rb-location" className="block text-xs font-semibold text-slate-700">
            Location (Optional)
          </label>
          <input
            id="rb-location"
            type="text"
            value={resume.location}
            onChange={(e) => updateField('location', e.target.value)}
            placeholder="City, Country"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </div>

        <div>
          <label htmlFor="rb-link" className="block text-xs font-semibold text-slate-700">
            LinkedIn / Portfolio (Optional)
          </label>
          <input
            id="rb-link"
            type="text"
            value={resume.linkedin_or_portfolio}
            onChange={(e) => updateField('linkedin_or_portfolio', e.target.value)}
            placeholder="linkedin.com/in/username"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
          />
        </div>
      </div>

      {/* Summary */}
      <div>
        <label htmlFor="rb-summary" className="block text-xs font-semibold uppercase tracking-wide text-slate-700">
          Professional Summary
        </label>
        <textarea
          id="rb-summary"
          rows={3}
          value={resume.summary}
          onChange={(e) => updateField('summary', e.target.value)}
          className="mt-1.5 w-full rounded-2xl border border-slate-200 px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-violet-400 focus:outline-none focus:ring-2 focus:ring-violet-100"
        />
      </div>

      {/* Skills */}
      <StringListEditor
        label="Skills"
        items={resume.skills}
        placeholder="Add a verified skill (e.g., Docker) and press Enter"
        onChange={(next) => updateField('skills', next)}
      />

      {/* Work Experience */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Work Experience
          </span>
          <button
            type="button"
            onClick={() =>
              updateField('experience', [
                ...resume.experience,
                { role: '', company: '', duration: '', bullets: [''] },
              ])
            }
            className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 cursor-pointer"
          >
            + Add Experience
          </button>
        </div>

        {resume.experience.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-500">
            No work experience entries yet. Click &ldquo;+ Add Experience&rdquo; if you have internships or roles to include.
          </p>
        ) : (
          <div className="space-y-3">
            {resume.experience.map((exp, idx) => (
              <div key={idx} className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">Experience #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'experience',
                        resume.experience.filter((_, i) => i !== idx)
                      )
                    }
                    className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Role / Title"
                    value={exp.role}
                    onChange={(e) => updateExperience(idx, { role: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="Company"
                    value={exp.company}
                    onChange={(e) => updateExperience(idx, { company: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    placeholder="Duration (e.g., May–Aug 2025)"
                    value={exp.duration}
                    onChange={(e) => updateExperience(idx, { duration: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Bullet points (one per line)"
                  value={(exp.bullets || []).join('\n')}
                  onChange={(e) =>
                    updateExperience(idx, {
                      bullets: e.target.value.split('\n'),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Projects */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Projects
          </span>
          <button
            type="button"
            onClick={() =>
              updateField('projects', [
                ...resume.projects,
                { name: '', technologies: '', bullets: [''] },
              ])
            }
            className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 cursor-pointer"
          >
            + Add Project
          </button>
        </div>

        <div className="space-y-3">
          {resume.projects.map((proj, idx) => (
            <div key={idx} className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">Project #{idx + 1}</span>
                <button
                  type="button"
                  onClick={() =>
                    updateField(
                      'projects',
                      resume.projects.filter((_, i) => i !== idx)
                    )
                  }
                  className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Project Name"
                  value={proj.name}
                  onChange={(e) => updateProject(idx, { name: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Technologies Used"
                  value={proj.technologies}
                  onChange={(e) => updateProject(idx, { technologies: e.target.value })}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Bullet points (one per line)"
                value={(proj.bullets || []).join('\n')}
                onChange={(e) =>
                  updateProject(idx, {
                    bullets: e.target.value.split('\n'),
                  })
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Education */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Education
          </span>
          <button
            type="button"
            onClick={() =>
              updateField('education', [
                ...resume.education,
                { degree: '', institution: '', year: '' },
              ])
            }
            className="rounded-xl border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 cursor-pointer"
          >
            + Add Education
          </button>
        </div>
        <div className="space-y-2.5">
          {resume.education.map((edu, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-12">
              <input
                type="text"
                placeholder="Degree / Program"
                value={edu.degree}
                onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-5"
              />
              <input
                type="text"
                placeholder="Institution"
                value={edu.institution}
                onChange={(e) => updateEducation(idx, { institution: e.target.value })}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-4"
              />
              <input
                type="text"
                placeholder="Year"
                value={edu.year}
                onChange={(e) => updateEducation(idx, { year: e.target.value })}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-2"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    'education',
                    resume.education.filter((_, i) => i !== idx)
                  )
                }
                className="text-xs font-semibold text-rose-600 hover:underline sm:col-span-1 cursor-pointer"
              >
                &times;
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Certifications */}
      <StringListEditor
        label="Certifications (Optional)"
        items={resume.certifications}
        placeholder="Add a verified certification"
        onChange={(next) => updateField('certifications', next)}
      />
    </div>
  );
}
