import {
  AppSettings,
  DraftSgpaState,
  FutureSemesterPlan,
  GradeLabState,
  GradeScaleEntry,
  GradingPolicy,
  RouteId,
  SCHEMA_VERSION,
  SemesterRecord,
} from './types';

export const APP_VERSION = '1.2.0';
export const PUBLIC_URL = 'https://grade-lab-three.vercel.app';
export const GITHUB_URL = 'https://github.com/VedantVanga06/GradeLab';

export const STORAGE_KEY = 'gradelab_state_v1';
export const DEMO_SESSION_KEY = 'gradelab_demo_session_v1';
export const WALKTHROUGH_DISMISSED_KEY = 'gradelab_walkthrough_dismissed_v1';

export const DEFAULT_GRADE_SCALE: GradeScaleEntry[] = [
  { id: 'g-o', letter: 'O', points: 10, label: 'Outstanding', isPassing: true },
  { id: 'g-aplus', letter: 'A+', points: 9, label: 'Excellent', isPassing: true },
  { id: 'g-a', letter: 'A', points: 8, label: 'Very Good', isPassing: true },
  { id: 'g-bplus', letter: 'B+', points: 7, label: 'Good', isPassing: true },
  { id: 'g-b', letter: 'B', points: 6, label: 'Above Average', isPassing: true },
  { id: 'g-c', letter: 'C', points: 5, label: 'Average', isPassing: true },
  { id: 'g-p', letter: 'P', points: 4, label: 'Pass', isPassing: true },
  { id: 'g-f', letter: 'F', points: 0, label: 'Fail', isPassing: false },
];

export const POLICY_PRESETS: GradingPolicy[] = [
  {
    presetId: 'standard-10',
    name: 'Generic 10-Point (O to F)',
    description:
      'Editable starting template commonly seen in credit-based engineering curricula. Not officially verified for any specific university.',
    maxGradePoint: 10,
    failedPolicy: 'include_zero',
    auditPolicy: 'exclude_from_gpa',
    nonCreditPolicy: 'exclude_from_gpa',
    excludedPolicy: 'exclude_from_gpa',
    countFailedAsEarnedCredits: false,
    scale: DEFAULT_GRADE_SCALE,
  },
  {
    presetId: 'ap-aa-10',
    name: 'Letter Pairs (AA to FF)',
    description:
      'Editable template using doubled letter codes (AA, AB, BB, BC, CC, CD, DD, FF). Verify against your institute rulebook.',
    maxGradePoint: 10,
    failedPolicy: 'include_zero',
    auditPolicy: 'exclude_from_gpa',
    nonCreditPolicy: 'exclude_from_gpa',
    excludedPolicy: 'exclude_from_gpa',
    countFailedAsEarnedCredits: false,
    scale: [
      { id: 'aa', letter: 'AA', points: 10, label: 'Outstanding', isPassing: true },
      { id: 'ab', letter: 'AB', points: 9, label: 'Excellent', isPassing: true },
      { id: 'bb', letter: 'BB', points: 8, label: 'Very Good', isPassing: true },
      { id: 'bc', letter: 'BC', points: 7, label: 'Good', isPassing: true },
      { id: 'cc', letter: 'CC', points: 6, label: 'Average', isPassing: true },
      { id: 'cd', letter: 'CD', points: 5, label: 'Below Average', isPassing: true },
      { id: 'dd', letter: 'DD', points: 4, label: 'Marginal Pass', isPassing: true },
      { id: 'ff', letter: 'FF', points: 0, label: 'Fail', isPassing: false },
    ],
  },
  {
    presetId: 's-to-f-10',
    name: 'S-Grade Scale (S to F)',
    description:
      'Editable 10-point template with S as top grade and E/F handling. Not officially verified for any specific institution.',
    maxGradePoint: 10,
    failedPolicy: 'include_zero',
    auditPolicy: 'exclude_from_gpa',
    nonCreditPolicy: 'exclude_from_gpa',
    excludedPolicy: 'exclude_from_gpa',
    countFailedAsEarnedCredits: false,
    scale: [
      { id: 's', letter: 'S', points: 10, label: 'Superior', isPassing: true },
      { id: 'a', letter: 'A', points: 9, label: 'Excellent', isPassing: true },
      { id: 'b', letter: 'B', points: 8, label: 'Very Good', isPassing: true },
      { id: 'c', letter: 'C', points: 7, label: 'Good', isPassing: true },
      { id: 'd', letter: 'D', points: 6, label: 'Satisfactory', isPassing: true },
      { id: 'e', letter: 'E', points: 5, label: 'Pass', isPassing: true },
      { id: 'f', letter: 'F', points: 0, label: 'Fail', isPassing: false },
    ],
  },
];

export function createDefaultSettings(): AppSettings {
  return {
    theme: 'system',
    decimalPrecision: 2,
    defaultSemesterCount: 8,
    targetCgpa: 8.5,
    totalProgramCredits: 160,
    policy: structuredClone(POLICY_PRESETS[0]),
  };
}

export function createInitialDraftSgpa(semesterNumber = 1): DraftSgpaState {
  return {
    semesterNumber,
    label: `Semester ${semesterNumber}`,
    academicTerm: '',
    subjects: [
      {
        id: 'draft-1',
        name: '',
        code: '',
        credits: 4,
        gradeMode: 'letter' as const,
        letterGrade: 'A+',
        type: 'regular' as const,
      },
      {
        id: 'draft-2',
        name: '',
        code: '',
        credits: 3,
        gradeMode: 'letter' as const,
        letterGrade: 'A',
        type: 'regular' as const,
      },
      {
        id: 'draft-3',
        name: '',
        code: '',
        credits: 3,
        gradeMode: 'letter' as const,
        letterGrade: 'A+',
        type: 'regular' as const,
      },
    ],
  };
}

export function createEmptyState(): GradeLabState {
  return {
    schemaVersion: SCHEMA_VERSION,
    semesters: [],
    draftSgpa: createInitialDraftSgpa(1),
    settings: createDefaultSettings(),
    isSampleData: false,
    lastUpdated: new Date().toISOString(),
  };
}

export const DEMO_REMAINING_SEMESTERS: FutureSemesterPlan[] = [
  { semesterNumber: 6, credits: 20, plannedSgpa: 9.4 },
  { semesterNumber: 7, credits: 20, plannedSgpa: 9.6 },
  { semesterNumber: 8, credits: 16, plannedSgpa: 9.8 },
];

export const DEMO_TARGET_CGPA = 9.3;

export const DEMO_PROFILE_SUMMARY = {
  label: 'Fictional B.Tech Student',
  completedSemesters: 5,
  upcomingSemesters: 3,
  remainingCredits: [20, 20, 16] as const,
  targetCgpa: DEMO_TARGET_CGPA,
};

/**
 * Isolated interactive demo dataset representing a fictional B.Tech student
 * with 5 completed semesters and 3 upcoming semesters (total 160 credits):
 *   Sem 1: 20 cr @ 9.20 (detailed exact: 184.0 pts + 0-credit non-credit course)
 *   Sem 2: 22 cr @ 9.40 (summary: 206.8 pts — demonstrates rounded SGPA input)
 *   Sem 3: 21 cr @ 9.10 (summary: 191.1 pts — demonstrates rounded SGPA input)
 *   Sem 4: 21 cr @ 9.30 (summary: 195.3 pts — demonstrates rounded SGPA input)
 *   Sem 5: 20 cr @ 8.60 (detailed exact: 172.0 pts + 2-credit audit course)
 * Total completed: 104 cr, 949.2 pts -> CGPA = 949.2 / 104 = 9.1269... (9.13)
 * Remaining: 20 + 20 + 16 = 56 cr -> Target 9.30 requires 9.6214... avg SGPA.
 * Every displayed figure is calculated dynamically from these records.
 */
export function createDemoSemesters(): SemesterRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'demo-sem-1',
      semesterNumber: 1,
      label: 'Semester 1',
      academicTerm: 'Monsoon 2024 (Demo)',
      entryMode: 'detailed',
      updatedAt: now,
      subjects: [
        { id: 'd1-1', name: 'Engineering Mathematics I', code: 'MA101', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },     // 40
        { id: 'd1-2', name: 'Engineering Physics', code: 'PH101', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },          // 36
        { id: 'd1-3', name: 'Programming in C', code: 'CS101', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },              // 40
        { id: 'd1-4', name: 'Basic Electrical Engineering', code: 'EE101', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },  // 24
        { id: 'd1-5', name: 'Engineering Graphics', code: 'ME102', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },          // 24
        { id: 'd1-6', name: 'Communication Skills', code: 'HU101', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },          // 20 -> 184/20 = 9.20
        { id: 'd1-7', name: 'Induction Workshop', code: 'HU100', credits: 0, gradeMode: 'letter', letterGrade: 'P', type: 'non-credit' },         // 0 cr non-credit
      ],
    },
    {
      id: 'demo-sem-2',
      semesterNumber: 2,
      label: 'Semester 2',
      academicTerm: 'Spring 2025 (Demo)',
      entryMode: 'summary',
      manualCredits: 22,
      manualSgpa: 9.4,
      subjects: [],
      updatedAt: now,
    },
    {
      id: 'demo-sem-3',
      semesterNumber: 3,
      label: 'Semester 3',
      academicTerm: 'Monsoon 2025 (Demo)',
      entryMode: 'summary',
      manualCredits: 21,
      manualSgpa: 9.1,
      subjects: [],
      updatedAt: now,
    },
    {
      id: 'demo-sem-4',
      semesterNumber: 4,
      label: 'Semester 4',
      academicTerm: 'Spring 2026 (Demo)',
      entryMode: 'summary',
      manualCredits: 21,
      manualSgpa: 9.3,
      subjects: [],
      updatedAt: now,
    },
    {
      id: 'demo-sem-5',
      semesterNumber: 5,
      label: 'Semester 5',
      academicTerm: 'Monsoon 2026 (Demo)',
      entryMode: 'detailed',
      updatedAt: now,
      subjects: [
        { id: 'd5-1', name: 'Machine Learning', code: 'CS301', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },             // 36
        { id: 'd5-2', name: 'Compiler Design', code: 'CS302', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },               // 32
        { id: 'd5-3', name: 'Computer Networks', code: 'CS303', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },            // 36
        { id: 'd5-4', name: 'Software Engineering', code: 'CS304', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },          // 24
        { id: 'd5-5', name: 'Elective I: Cloud Systems', code: 'CS321', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },     // 24
        { id: 'd5-6', name: 'ML & Systems Lab', code: 'CS301L', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },             // 20 -> 172/20 = 8.60
        { id: 'd5-7', name: 'Professional Ethics (Audit)', code: 'HU301', credits: 2, gradeMode: 'letter', letterGrade: 'P', type: 'audit' },     // excluded audit
      ],
    },
  ];
}

export function createDemoState(theme: AppSettings['theme'] = 'dark'): GradeLabState {
  const settings = createDefaultSettings();
  return {
    schemaVersion: SCHEMA_VERSION,
    semesters: createDemoSemesters(),
    draftSgpa: {
      semesterNumber: 6,
      label: 'Semester 6',
      academicTerm: 'Spring 2027 (Planned)',
      subjects: [
        { id: 'd6-1', name: 'Distributed Systems', code: 'CS305', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        { id: 'd6-2', name: 'Information Security', code: 'CS306', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 'd6-3', name: 'Database Internals', code: 'CS307', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 'd6-4', name: 'Elective II: NLP', code: 'CS322', credits: 3, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        { id: 'd6-5', name: 'Engineering Economics', code: 'HU302', credits: 3, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 'd6-6', name: 'Distributed Systems Lab', code: 'CS305L', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
      ],
    },
    settings: {
      ...settings,
      theme,
      defaultSemesterCount: 8,
      targetCgpa: DEMO_TARGET_CGPA,
      totalProgramCredits: 160,
    },
    isSampleData: true,
    lastUpdated: new Date().toISOString(),
  };
}

export interface WalkthroughStep {
  id: string;
  route: RouteId;
  title: string;
  description: string;
  tip: string;
}

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: 'overview',
    route: 'dashboard',
    title: 'Overview',
    description:
      'See your current CGPA, latest SGPA, completed vs remaining credits, and semester-by-semester trend at a glance.',
    tip: 'Notice the small note when any semester uses a rounded SGPA instead of full subject grades.',
  },
  {
    id: 'sgpa',
    route: 'sgpa',
    title: 'SGPA Calculator',
    description:
      'Enter courses with their credits and either letter grades or numeric grade points. Audit and non-credit courses follow your policy rules automatically.',
    tip: 'Try changing a grade below — weighted points and SGPA update instantly without touching your real records.',
  },
  {
    id: 'cgpa',
    route: 'cgpa',
    title: 'CGPA Calculator',
    description:
      'Combine all semesters using exact credit weighting. Mix detailed subject records with quick summary SGPAs when older mark sheets are not handy.',
    tip: 'Compare credit-weighted CGPA against the simple unweighted average to see why unequal credits matter.',
  },
  {
    id: 'target',
    route: 'target',
    title: 'Target Simulator',
    description:
      'Find out the exact average SGPA you need across remaining credits to hit your graduation goal, and test Conservative, Balanced, or Ambitious paths.',
    tip: 'Drag the upcoming semester sliders to watch your projected CGPA trajectory move in real time.',
  },
  {
    id: 'what-if',
    route: 'what-if',
    title: 'What-if Analysis',
    description:
      'Test hypothetical grade improvements on a completed or draft semester before saving anything. High-credit subjects with the largest impact are highlighted.',
    tip: 'Nothing is overwritten until you explicitly click Apply to record.',
  },
];

/**
 * Legacy helper retained for compatibility — delegates to createDemoSemesters.
 */
export function createSampleSemesters(): SemesterRecord[] {
  return createDemoSemesters();
}

export const WORKED_TARGET_EXAMPLE = {
  currentCgpa: 9.12,
  completedCredits: 100,
  remainingSemesters: [
    { semesterNumber: 6, credits: 20, plannedSgpa: 9.6 },
    { semesterNumber: 7, credits: 20, plannedSgpa: 9.6 },
    { semesterNumber: 8, credits: 20, plannedSgpa: 9.6 },
  ],
  targetCgpa: 9.3,
  maxGradePoint: 10,
};
