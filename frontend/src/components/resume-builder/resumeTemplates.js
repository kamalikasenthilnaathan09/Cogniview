export const RESUME_TEMPLATES = [
  {
    id: 'minimalist',
    name: 'Minimalist',
    category: 'ATS-Friendly',
    atsFriendly: true,
    description: 'Elegant, clean typography with generous whitespace and crisp hierarchy.',
    accent: 'from-slate-700 to-slate-900',
  },
  {
    id: 'modern-creative',
    name: 'Modern Creative',
    category: 'Creative',
    atsFriendly: false,
    description: 'Contemporary violet-indigo header banner and expressive section styling.',
    accent: 'from-violet-600 to-fuchsia-600',
  },
  {
    id: 'professional',
    name: 'Professional',
    category: 'ATS-Friendly',
    atsFriendly: true,
    description: 'Formal corporate layout with structured navy headings and balanced spacing.',
    accent: 'from-blue-800 to-slate-900',
  },
  {
    id: 'student-fresher',
    name: 'Student / Fresher',
    category: 'ATS-Friendly',
    atsFriendly: true,
    description: 'Prioritizes Education, Skills, and Projects for graduates and interns.',
    accent: 'from-indigo-600 to-violet-700',
  },
  {
    id: 'elegant',
    name: 'Elegant',
    category: 'Creative',
    atsFriendly: false,
    description: 'Refined serif typography with centered header and subtle plum accents.',
    accent: 'from-rose-800 to-purple-900',
  },
  {
    id: 'technology',
    name: 'Technology',
    category: 'ATS-Friendly',
    atsFriendly: true,
    description: 'Highlights Technical Skills and Projects upfront for engineering roles.',
    accent: 'from-teal-700 to-emerald-800',
  },
  {
    id: 'classic',
    name: 'Classic',
    category: 'ATS-Friendly',
    atsFriendly: true,
    description: 'Traditional single-column serif resume with centered contact header.',
    accent: 'from-slate-800 to-slate-950',
  },
  {
    id: 'modern',
    name: 'Modern',
    category: 'ATS-Friendly',
    atsFriendly: true,
    description: 'Clean sans-serif typography with subtle violet section dividers.',
    accent: 'from-violet-700 to-indigo-700',
  },
  {
    id: 'compact',
    name: 'Compact',
    category: 'ATS-Friendly',
    atsFriendly: true,
    description: 'Space-efficient single-column layout designed to fit dense content cleanly.',
    accent: 'from-slate-700 to-indigo-800',
  },
];

export function getTemplateMeta(templateId) {
  return RESUME_TEMPLATES.find((t) => t.id === templateId) || RESUME_TEMPLATES[0];
}
