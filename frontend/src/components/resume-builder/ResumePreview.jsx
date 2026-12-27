import React from 'react';

function getInitials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const TEMPLATE_STYLES = {
  minimalist: {
    font: 'font-sans',
    container: 'p-8 text-[13px] leading-relaxed space-y-5',
    headerWrap: 'text-left pb-3.5 border-b border-slate-200',
    name: 'text-2xl font-bold tracking-tight text-slate-900',
    heading: 'text-[11px] font-bold uppercase tracking-[0.14em] text-slate-600 border-b border-slate-200 pb-1',
  },
  'modern-creative': {
    font: 'font-sans',
    container: 'p-6 text-[12.5px] leading-relaxed space-y-5',
    headerWrap: 'rounded-2xl bg-gradient-to-r from-violet-700 via-purple-700 to-fuchsia-600 p-5 text-white shadow-xs',
    name: 'text-2xl font-extrabold tracking-tight text-white',
    headline: 'text-violet-100',
    contact: 'text-violet-100/95',
    heading: 'text-[11px] font-bold uppercase tracking-wider text-violet-700 border-b-2 border-violet-200 pb-1',
  },
  professional: {
    font: 'font-sans',
    container: 'p-7 text-[13px] leading-relaxed space-y-4',
    headerWrap: 'text-left pb-3.5 border-b-2 border-blue-900',
    name: 'text-2xl font-extrabold tracking-tight text-blue-950',
    heading: 'text-xs font-bold uppercase tracking-wider text-blue-900 border-b border-blue-200 pb-1',
  },
  'student-fresher': {
    font: 'font-sans',
    container: 'p-7 text-[13px] leading-relaxed space-y-4',
    headerWrap: 'text-left rounded-r-2xl border-l-4 border-indigo-600 bg-indigo-50/75 px-4 py-3.5',
    name: 'text-2xl font-extrabold tracking-tight text-indigo-950',
    heading: 'text-xs font-bold uppercase tracking-wider text-indigo-700 border-b border-indigo-200 pb-1',
  },
  elegant: {
    font: 'font-serif',
    container: 'p-7 text-[13px] leading-relaxed space-y-4',
    headerWrap: 'text-center rounded-2xl border border-rose-200/80 bg-rose-50/75 px-5 py-4',
    name: 'text-2xl font-bold tracking-wide text-rose-950',
    heading: 'text-xs font-bold uppercase tracking-[0.12em] text-rose-900 border-b border-rose-200 pb-1',
  },
  technology: {
    font: 'font-sans',
    container: 'p-7 text-[13px] leading-relaxed space-y-4',
    headerWrap: 'text-left pb-3.5 border-b-2 border-teal-700',
    name: 'text-2xl font-extrabold tracking-tight text-slate-950',
    heading: 'text-xs font-bold uppercase tracking-wider text-teal-800 border-b border-teal-200 pb-1',
  },
  classic: {
    font: 'font-serif',
    container: 'p-7 text-[13px] leading-relaxed space-y-4',
    headerWrap: 'text-center pb-3 border-b-2 border-slate-300',
    name: 'text-2xl font-extrabold tracking-tight text-slate-950',
    heading: 'border-b border-slate-300 pb-1 text-xs font-bold uppercase tracking-wider text-slate-900',
  },
  modern: {
    font: 'font-sans',
    container: 'p-7 text-[13px] leading-relaxed space-y-4',
    headerWrap: 'text-left pb-3 border-b border-violet-200',
    name: 'text-2xl font-extrabold tracking-tight text-violet-900',
    heading: 'border-b border-violet-200 pb-1 text-xs font-bold uppercase tracking-wider text-violet-800',
  },
  compact: {
    font: 'font-sans',
    container: 'p-5 text-[12px] leading-snug space-y-2.5',
    headerWrap: 'text-left pb-2 border-b border-slate-300',
    name: 'text-xl font-extrabold tracking-tight text-slate-950',
    heading: 'border-b border-slate-300 pb-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-900',
  },
};

export function ResumePreview({ resume, template, thumbnail = false }) {
  const style = TEMPLATE_STYLES[template] || TEMPLATE_STYLES.classic;

  const contactItems = [
    resume.email,
    resume.phone,
    resume.location,
    resume.linkedin_or_portfolio,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  const summarySection = resume.summary?.trim() ? (
    <section
      key="summary"
      className={
        template === 'elegant'
          ? 'space-y-1.5 rounded-xl border border-rose-100 bg-rose-50/50 p-3.5'
          : 'space-y-1.5'
      }
    >
      <h3 className={style.heading}>Professional Summary</h3>
      <p className="text-slate-700">{resume.summary.trim()}</p>
    </section>
  ) : null;

  const skillsSection = resume.skills?.length > 0 ? (
    <section key="skills" className="space-y-1.5">
      <h3 className={style.heading}>
        {template === 'technology' ? 'Technical Skills' : 'Skills'}
      </h3>
      {template === 'technology' ? (
        <div className="flex flex-wrap gap-1.5">
          {resume.skills.map((skill, idx) => (
            <span
              key={`${skill}-${idx}`}
              className="rounded-md border border-teal-200 bg-teal-50/70 px-2 py-0.5 text-[11px] font-semibold text-teal-900"
            >
              {skill}
            </span>
          ))}
        </div>
      ) : template === 'modern-creative' ? (
        <div className="flex flex-wrap gap-1.5">
          {resume.skills.map((skill, idx) => (
            <span
              key={`${skill}-${idx}`}
              className="rounded-full border border-violet-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-violet-900 shadow-2xs"
            >
              {skill}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-slate-700">{resume.skills.join(', ')}</p>
      )}
    </section>
  ) : null;

  const experienceSection = resume.experience?.length > 0 ? (
    <section key="experience" className="space-y-2">
      <h3 className={style.heading}>Work Experience</h3>
      {resume.experience.map((exp, idx) => (
        <div key={idx} className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-bold text-slate-900">
              {[exp.role, exp.company].filter((v) => v?.trim()).join(' — ') || 'Role'}
            </span>
            {exp.duration?.trim() && (
              <span className="text-xs font-medium text-slate-500">{exp.duration.trim()}</span>
            )}
          </div>
          {exp.bullets?.some((b) => b?.trim()) && (
            <ul className="list-disc list-inside space-y-0.5 text-slate-700">
              {exp.bullets
                .filter((b) => b?.trim())
                .map((b, bIdx) => (
                  <li key={bIdx}>{b.trim()}</li>
                ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  ) : null;

  const projectsSection = resume.projects?.length > 0 ? (
    <section key="projects" className="space-y-2">
      <h3 className={style.heading}>Projects</h3>
      {resume.projects.map((proj, idx) => (
        <div key={idx} className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-bold text-slate-900">
              {proj.name?.trim() || 'Project'}
            </span>
            {proj.technologies?.trim() && (
              <span className="text-xs font-medium text-slate-500">{proj.technologies.trim()}</span>
            )}
          </div>
          {proj.bullets?.some((b) => b?.trim()) && (
            <ul className="list-disc list-inside space-y-0.5 text-slate-700">
              {proj.bullets
                .filter((b) => b?.trim())
                .map((b, bIdx) => (
                  <li key={bIdx}>{b.trim()}</li>
                ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  ) : null;

  const educationSection = resume.education?.length > 0 ? (
    <section key="education" className="space-y-1.5">
      <h3 className={style.heading}>Education</h3>
      {resume.education.map((edu, idx) => {
        const parts = [edu.degree, edu.institution, edu.year]
          .map((v) => (v || '').trim())
          .filter(Boolean);
        if (parts.length === 0) return null;
        return (
          <p key={idx} className="text-slate-700">
            {parts.join(' — ')}
          </p>
        );
      })}
    </section>
  ) : null;

  const certificationsSection = resume.certifications?.length > 0 ? (
    <section key="certifications" className="space-y-1.5">
      <h3 className={style.heading}>Certifications</h3>
      <ul className="list-disc list-inside space-y-0.5 text-slate-700">
        {resume.certifications.map((cert, idx) => (
          <li key={idx}>{cert}</li>
        ))}
      </ul>
    </section>
  ) : null;

  const sheetFrameClass = thumbnail
    ? 'min-h-[760px] w-[580px] rounded-none border-0 shadow-none'
    : 'rounded-3xl border border-slate-200 shadow-sm print:rounded-none print:border-0 print:shadow-none';

  // Creative Modern: Canva 2-Column Sidebar Layout
  if (template === 'modern-creative') {
    return (
      <div
        id={thumbnail ? undefined : 'ats-resume-preview-sheet'}
        data-template={template}
        className={`bg-white text-slate-800 ${style.font} ${style.container} ${sheetFrameClass}`}
      >
        <div className={`${style.headerWrap} flex items-center gap-4`}>
          {resume.photo_data_url ? (
            <img
              src={resume.photo_data_url}
              alt="Profile"
              className="h-16 w-16 shrink-0 rounded-full border-2 border-white/80 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-white/60 bg-white/15 text-base font-extrabold text-white">
              {getInitials(resume.full_name)}
            </div>
          )}
          <div className="min-w-0">
            <h2 className={style.name}>
              {resume.full_name?.trim() || 'Candidate Name'}
            </h2>
            {resume.headline?.trim() && (
              <p className={`mt-0.5 text-sm font-medium ${style.headline}`}>
                {resume.headline.trim()}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-12 gap-5 items-start">
          <div className="col-span-4 space-y-4 rounded-2xl bg-violet-50/90 p-4 border border-violet-100">
            {contactItems.length > 0 && (
              <section className="space-y-1.5">
                <h3 className={style.heading}>Contact</h3>
                <ul className="space-y-1 text-[11px] text-slate-700 break-words">
                  {contactItems.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
            {skillsSection}
            {educationSection}
            {certificationsSection}
          </div>

          <div className="col-span-8 space-y-4">
            {summarySection}
            {experienceSection}
            {projectsSection}
          </div>
        </div>
      </div>
    );
  }

  let orderedBody;
  if (template === 'student-fresher') {
    orderedBody = [
      summarySection,
      educationSection,
      skillsSection,
      projectsSection,
      experienceSection,
      certificationsSection,
    ];
  } else if (template === 'technology') {
    orderedBody = [
      summarySection,
      skillsSection,
      projectsSection,
      experienceSection,
      educationSection,
      certificationsSection,
    ];
  } else {
    orderedBody = [
      summarySection,
      skillsSection,
      experienceSection,
      projectsSection,
      educationSection,
      certificationsSection,
    ];
  }

  return (
    <div
      id={thumbnail ? undefined : 'ats-resume-preview-sheet'}
      data-template={template}
      className={`bg-white text-slate-800 ${style.font} ${style.container} ${sheetFrameClass}`}
    >
      <div className={style.headerWrap}>
        {template === 'elegant' && resume.photo_data_url && (
          <img
            src={resume.photo_data_url}
            alt="Profile"
            className="mx-auto mb-2.5 h-16 w-16 rounded-full border-2 border-rose-200 object-cover shadow-xs"
          />
        )}
        <h2 className={style.name}>
          {resume.full_name?.trim() || 'Candidate Name'}
        </h2>
        {resume.headline?.trim() && (
          <p className={`mt-0.5 text-sm font-medium ${style.headline || 'text-slate-600'}`}>
            {resume.headline.trim()}
          </p>
        )}
        {contactItems.length > 0 && (
          <p className={`mt-1 text-xs break-words ${style.contact || 'text-slate-500'}`}>
            {contactItems.join('  |  ')}
          </p>
        )}
      </div>

      {orderedBody}
    </div>
  );
}
