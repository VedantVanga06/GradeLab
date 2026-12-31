import {
  AppSettings,
  DraftSgpaState,
  GradeLabState,
  GradeScaleEntry,
  GradingPolicy,
  SCHEMA_VERSION,
  SemesterRecord,
} from './types';

export const STORAGE_KEY = 'gradelab_state_v1';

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

/**
 * Explicitly labeled sample curriculum dataset — loaded ONLY when the user
 * clicks "Explore Sample Data". Never shown automatically as actual records.
 */
export function createSampleSemesters(): SemesterRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'sample-sem-1',
      semesterNumber: 1,
      label: 'Semester 1',
      academicTerm: 'Monsoon (Sample)',
      entryMode: 'detailed',
      updatedAt: now,
      subjects: [
        { id: 's1-1', name: 'Engineering Mathematics I', code: 'MA101', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 's1-2', name: 'Engineering Physics', code: 'PH101', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        { id: 's1-3', name: 'Programming in C', code: 'CS101', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        { id: 's1-4', name: 'Basic Electrical Engineering', code: 'EE101', credits: 3, gradeMode: 'letter', letterGrade: 'B+', type: 'regular' },
        { id: 's1-5', name: 'Engineering Graphics', code: 'ME102', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        { id: 's1-6', name: 'Induction Workshop', code: 'HU100', credits: 0, gradeMode: 'letter', letterGrade: 'P', type: 'non-credit' },
      ],
    },
    {
      id: 'sample-sem-2',
      semesterNumber: 2,
      label: 'Semester 2',
      academicTerm: 'Spring (Sample)',
      entryMode: 'detailed',
      updatedAt: now,
      subjects: [
        { id: 's2-1', name: 'Engineering Mathematics II', code: 'MA102', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        { id: 's2-2', name: 'Data Structures', code: 'CS102', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        { id: 's2-3', name: 'Digital Logic Design', code: 'EC104', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 's2-4', name: 'Engineering Chemistry', code: 'CH101', credits: 3, gradeMode: 'letter', letterGrade: 'B+', type: 'regular' },
        { id: 's2-5', name: 'Communication Skills', code: 'HU102', credits: 2, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 's2-6', name: 'Data Structures Lab', code: 'CS102L', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
      ],
    },
    {
      id: 'sample-sem-3',
      semesterNumber: 3,
      label: 'Semester 3',
      academicTerm: 'Monsoon (Sample)',
      entryMode: 'detailed',
      updatedAt: now,
      subjects: [
        { id: 's3-1', name: 'Discrete Mathematics', code: 'MA201', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 's3-2', name: 'Computer Organization', code: 'CS201', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        { id: 's3-3', name: 'Design & Analysis of Algorithms', code: 'CS202', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 's3-4', name: 'Database Management Systems', code: 'CS203', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        { id: 's3-5', name: 'Probability & Statistics', code: 'MA204', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        { id: 's3-6', name: 'Environmental Studies', code: 'HU201', credits: 2, gradeMode: 'letter', letterGrade: 'P', type: 'audit' },
      ],
    },
    {
      id: 'sample-sem-4',
      semesterNumber: 4,
      label: 'Semester 4',
      academicTerm: 'Spring (Sample)',
      entryMode: 'detailed',
      updatedAt: now,
      subjects: [
        { id: 's4-1', name: 'Operating Systems', code: 'CS204', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        { id: 's4-2', name: 'Computer Networks', code: 'CS205', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 's4-3', name: 'Theory of Computation', code: 'CS206', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        { id: 's4-4', name: 'Software Engineering', code: 'CS207', credits: 3, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        { id: 's4-5', name: 'Microprocessors & Interfacing', code: 'EC208', credits: 3, gradeMode: 'letter', letterGrade: 'B+', type: 'regular' },
        { id: 's4-6', name: 'Operating Systems Lab', code: 'CS204L', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        { id: 's4-7', name: 'Computer Networks Lab', code: 'CS205L', credits: 2, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
      ],
    },
  ];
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
