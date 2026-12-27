import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { ResumePreview } from './ResumePreview';
import { getTemplateMeta, RESUME_TEMPLATES } from './resumeTemplates';

export function ResumeTemplateSelector({
  resume,
  selectedTemplate,
  onSelectTemplate,
}) {
  const [filter, setFilter] = useState('all');
  const [previewModalId, setPreviewModalId] = useState(null);

  const filteredTemplates = RESUME_TEMPLATES.filter((tpl) => {
    if (filter === 'ats') return tpl.atsFriendly;
    if (filter === 'creative') return !tpl.atsFriendly;
    return true;
  });

  const activeMeta = getTemplateMeta(selectedTemplate);
  const modalMeta = previewModalId ? getTemplateMeta(previewModalId) : null;

  return (
    <div className="space-y-4">
      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All Templates (${RESUME_TEMPLATES.length})` },
            { id: 'ats', label: 'ATS-Friendly (7)' },
            { id: 'creative', label: 'Creative (2)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                filter === tab.id
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:text-violet-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-slate-500">
          Selected: <strong className="text-slate-800">{activeMeta.name}</strong>
        </span>
      </div>

      {/* Creative ATS Warning */}
      {!activeMeta.atsFriendly && (
        <div
          role="note"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900"
        >
          <span className="font-bold">ATS Compatibility Notice: </span>
          <strong>{activeMeta.name}</strong> is a Creative design. Complex visual layouts,
          accent banners, or multi-column structures can reduce automated ATS parsing reliability.
          For strict corporate portals, choose an <strong>ATS-Friendly</strong> template
          (Minimalist, Professional, Student / Fresher, Technology, Classic, Modern, or Compact).
        </div>
      )}

      {/* Canva-Style Gallery Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredTemplates.map((tpl) => {
          const isSelected = selectedTemplate === tpl.id;
          return (
            <div
              key={tpl.id}
              data-template-card={tpl.id}
              className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
                isSelected
                  ? 'border-violet-500 ring-2 ring-violet-200 shadow-[0_12px_30px_-10px_rgba(124,58,237,0.3)]'
                  : 'border-slate-200 hover:-translate-y-0.5 hover:border-violet-300 hover:shadow-md'
              }`}
            >
              {/* Card Top Badge Bar */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                    tpl.atsFriendly
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200'
                  }`}
                >
                  {tpl.category}
                </span>

                {isSelected && (
                  <span className="rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    Selected
                  </span>
                )}
              </div>

              {/* Miniature Live Resume Thumbnail */}
              <div
                onClick={() => onSelectTemplate(tpl.id)}
                className="relative h-56 overflow-hidden border-b border-slate-100 bg-[#f6f5fc] p-3 cursor-pointer"
              >
                <div className="mx-auto h-full w-full max-w-[165px] overflow-hidden rounded-lg border border-slate-200/80 bg-white shadow-xs transition-transform duration-200 group-hover:scale-[1.03]">
                  <div className="origin-top-left scale-[0.28] pointer-events-none select-none">
                    <ResumePreview resume={resume} template={tpl.id} thumbnail />
                  </div>
                </div>
              </div>

              {/* Card Metadata & Actions */}
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{tpl.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {tpl.description}
                  </p>
                </div>

                <div className="mt-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl.id)}
                    aria-pressed={isSelected}
                    className={`flex-1 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      isSelected
                        ? 'bg-violet-600 text-white'
                        : 'border border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Use Template'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewModalId(tpl.id)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
                  >
                    Preview
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Large Template Preview Modal (portaled to document.body to sit above sticky nav) */}
      {modalMeta &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${modalMeta.name} template preview`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          >
            <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-violet-200 bg-[#f7f6fc] shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 bg-white px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <h3 className="text-base font-bold text-slate-900">
                    {modalMeta.name} Preview
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      modalMeta.atsFriendly
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200'
                    }`}
                  >
                    {modalMeta.category}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTemplate(modalMeta.id);
                      setPreviewModalId(null);
                    }}
                    className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:brightness-105 cursor-pointer"
                  >
                    Apply {modalMeta.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewModalId(null)}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 sm:p-8">
                {!modalMeta.atsFriendly && (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                    Creative templates prioritize visual distinction and may reduce automated ATS parsing reliability.
                  </div>
                )}
                <ResumePreview resume={resume} template={modalMeta.id} />
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
