export const SIDEBAR_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'mock-interviews', label: 'Mock Interviews' },
  { id: 'resume-analyzer', label: 'Resume Analyzer' },
  { id: 'jd-analyzer', label: 'Job Description Analyzer' },
  { id: 'performance-analytics', label: 'Performance Analytics' },
  { id: 'learning-roadmap', label: 'Learning Roadmap' },
  { id: 'interview-history', label: 'Interview History' },
  { id: 'profile-settings', label: 'Profile & Settings' },
];

export const SAMPLE_STATS = [
  {
    id: 'readiness',
    label: 'Interview Readiness',
    value: '84%',
    change: '+6% sample trend',
    note: 'Sample placeholder',
  },
  {
    id: 'completed',
    label: 'Interviews Completed',
    value: '12',
    change: '3 this week (sample)',
    note: 'Sample placeholder',
  },
  {
    id: 'avg-score',
    label: 'Average Interview Score',
    value: '87 / 100',
    change: '+5 pts vs prior (sample)',
    note: 'Sample placeholder',
  },
  {
    id: 'practice-hours',
    label: 'Practice Hours',
    value: '18.5 hrs',
    change: '4.2 hrs this week (sample)',
    note: 'Sample placeholder',
  },
];

export const SAMPLE_PERFORMANCE_TREND = [
  { session: 'S1', label: 'Session 1', score: 68 },
  { session: 'S2', label: 'Session 2', score: 74 },
  { session: 'S3', label: 'Session 3', score: 79 },
  { session: 'S4', label: 'Session 4', score: 83 },
  { session: 'S5', label: 'Session 5', score: 86 },
  { session: 'S6', label: 'Session 6', score: 91 },
];

export const SAMPLE_RECENT_SESSIONS = [
  {
    id: 'sess-1',
    title: 'Frontend React & State Architecture',
    type: 'Technical Mock',
    date: 'Sample • 2 days ago',
    score: '91%',
  },
  {
    id: 'sess-2',
    title: 'Leadership & Conflict Resolution',
    type: 'Behavioral (STAR)',
    date: 'Sample • 4 days ago',
    score: '88%',
  },
  {
    id: 'sess-3',
    title: 'REST API & Database Scaling',
    type: 'System Design',
    date: 'Sample • 1 week ago',
    score: '84%',
  },
  {
    id: 'sess-4',
    title: 'Resume Deep-Dive: Internship Projects',
    type: 'Resume Screening',
    date: 'Sample • 2 weeks ago',
    score: '86%',
  },
];

export const RECOMMENDED_ACTIONS = [
  {
    id: 'analyze-resume',
    title: 'Analyze My Resume',
    description: 'Scan your CV for skill alignment and tailored talking points.',
    cta: 'Open Resume Analyzer',
    targetNav: 'resume-analyzer',
  },
  {
    id: 'explore-jd',
    title: 'Explore Job Description',
    description: 'Compare role requirements against your current readiness.',
    cta: 'Open JD Analyzer',
    targetNav: 'jd-analyzer',
  },
  {
    id: 'practice-tech',
    title: 'Practice Technical Interview',
    description: 'Run a focused coding, architecture, or role-specific round.',
    cta: 'Open Mock Interviews',
    targetNav: 'mock-interviews',
  },
  {
    id: 'view-roadmap',
    title: 'View Learning Roadmap',
    description: 'Follow a structured plan to close your highest-impact gaps.',
    cta: 'Open Roadmap',
    targetNav: 'learning-roadmap',
  },
];
