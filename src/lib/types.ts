export const SCHEMA_VERSION = 1;

export type SubjectType = 'regular' | 'audit' | 'non-credit' | 'excluded';

export type GradeInputMode = 'letter' | 'numeric';

export type ThemeMode = 'light' | 'dark' | 'system';

export type FailedSubjectPolicy = 'include_zero' | 'exclude_from_gpa';

export type NonStandardCreditPolicy = 'exclude_from_gpa' | 'include_in_gpa';

export type RouteId =
  | 'overview'
  | 'results'
  | 'calculate'
  | 'plan'
  | 'settings'
  | 'report'
  // Legacy V1.0–V1.2 route aliases kept for backward compatibility
  | 'dashboard'
  | 'sgpa'
  | 'cgpa'
  | 'target'
  | 'what-if'
  | 'records';

export type ResultsTab = 'import' | 'semesters' | 'analysis' | 'what-if';
export type CalculateTab = 'sgpa' | 'cgpa';
export type PlanTab = 'next' | 'roadmap' | 'grades';

export interface GradeScaleEntry {
  id: string;
  letter: string;
  points: number;
  label: string;
  isPassing: boolean;
}

export interface GradingPolicy {
  presetId: string;
  name: string;
  description: string;
  maxGradePoint: number;
  failedPolicy: FailedSubjectPolicy;
  auditPolicy: NonStandardCreditPolicy;
  nonCreditPolicy: NonStandardCreditPolicy;
  excludedPolicy: NonStandardCreditPolicy;
  countFailedAsEarnedCredits: boolean;
  scale: GradeScaleEntry[];
}

export interface Subject {
  id: string;
  name: string;
  code?: string;
  credits: number;
  gradeMode: GradeInputMode;
  letterGrade?: string;
  numericGrade?: number;
  type: SubjectType;
  internalMarks?: number;
  externalMarks?: number;
  totalMarks?: number;
  isRepeated?: boolean;
}

export interface SemesterRecord {
  id: string;
  semesterNumber: number;
  label: string;
  academicTerm?: string;
  /**
   * 'detailed' means subjects are recorded and exact weighted grade points
   * are computed from them. 'summary' means only SGPA and total credits
   * were entered manually (approximate when SGPA is rounded).
   */
  entryMode: 'detailed' | 'summary';
  subjects: Subject[];
  manualSgpa?: number;
  manualCredits?: number;
  university?: string;
  program?: string;
  reportedSgpa?: number;
  reportedCgpa?: number;
  sourceFileName?: string;
  importedAt?: string;
  /**
   * True when this summary record represents a student's combined prior
   * cumulative CGPA and completed credits entered during quick onboarding
   * or reconstructed from a result summary.
   */
  isCumulativeBaseline?: boolean;
  updatedAt: string;
}

export interface AppSettings {
  theme: ThemeMode;
  decimalPrecision: 2 | 3 | 4;
  defaultSemesterCount: number;
  targetCgpa: number;
  totalProgramCredits: number;
  placementThreshold?: number;
  upcomingSemesterCredits?: number;
  studentName?: string;
  universityName?: string;
  programName?: string;
  policy: GradingPolicy;
}

export interface DraftSgpaState {
  semesterNumber: number;
  label: string;
  academicTerm: string;
  subjects: Subject[];
}

export interface GradeLabState {
  schemaVersion: number;
  semesters: SemesterRecord[];
  draftSgpa: DraftSgpaState;
  settings: AppSettings;
  isSampleData: boolean;
  lastUpdated: string;
}

export interface SubjectCalculationResult {
  subject: Subject;
  resolvedGradePoint: number | null;
  resolvedLetter: string;
  isPassing: boolean;
  includedInGpa: boolean;
  includedInEarnedCredits: boolean;
  weightedPoints: number;
  applicableCredits: number;
  reason: string;
  error?: string;
}

export interface SgpaCalculationResult {
  sgpa: number | null;
  totalWeightedPoints: number;
  applicableCredits: number;
  earnedCredits: number;
  registeredCredits: number;
  excludedCredits: number;
  subjectResults: SubjectCalculationResult[];
  warnings: string[];
  hasErrors: boolean;
  errorMessages: string[];
}

export interface SemesterSummaryCalculation {
  semesterId: string;
  semesterNumber: number;
  label: string;
  entryMode: 'detailed' | 'summary';
  isCumulativeBaseline?: boolean;
  skippedDuplicate?: boolean;
  sgpa: number | null;
  applicableCredits: number;
  earnedCredits: number;
  weightedPoints: number;
  isApproximate: boolean;
  cumulativeCgpa: number | null;
  cumulativeCredits: number;
  hasErrors: boolean;
  warnings: string[];
}

export interface CgpaCalculationResult {
  cgpa: number | null;
  naiveAverageSgpa: number | null;
  totalWeightedPoints: number;
  totalApplicableCredits: number;
  totalEarnedCredits: number;
  includedSemesterCount: number;
  hasApproximateSemesters: boolean;
  approximateSemesterNumbers: number[];
  duplicateSemesterNumbers: number[];
  hasUnequalCredits: boolean;
  semesterSummaries: SemesterSummaryCalculation[];
  warnings: string[];
}

export interface FutureSemesterPlan {
  semesterNumber: number;
  credits: number;
  plannedSgpa: number;
}

export interface TargetSimulationInput {
  currentCgpa: number;
  completedCredits: number;
  /** Optional exact weighted grade points when sourced from detailed records. */
  exactExistingWeightedPoints?: number;
  remainingSemesters: FutureSemesterPlan[];
  targetCgpa: number;
  maxGradePoint: number;
}

export interface ProjectedSemesterPoint {
  semesterNumber: number;
  credits: number;
  plannedSgpa: number;
  cumulativeCredits: number;
  cumulativeWeightedPoints: number;
  projectedCgpa: number;
}

export type TargetFeasibility =
  | 'achievable'
  | 'already_achieved'
  | 'exact_maximum'
  | 'impossible'
  | 'completed'
  | 'invalid';

export interface TargetScenarioSummary {
  label: string;
  description: string;
  averageSgpa: number;
  finalCgpa: number | null;
}

export interface TargetSimulationResult {
  isValid: boolean;
  errorMessage?: string;
  feasibility: TargetFeasibility;
  existingWeightedPoints: number;
  remainingCredits: number;
  totalProjectedCredits: number;
  requiredAverageSgpa: number | null;
  maxAchievableCgpa: number | null;
  minAchievableCgpa: number | null;
  shortfallFromTarget: number | null;
  differenceFromTarget: number | null;
  plannedFinalCgpa: number | null;
  projectedSeries: ProjectedSemesterPoint[];
  scenarios: {
    conservative: TargetScenarioSummary;
    balanced: TargetScenarioSummary;
    ambitious: TargetScenarioSummary;
  };
}

export interface SubjectImpactRow {
  subjectId: string;
  name: string;
  code?: string;
  credits: number;
  creditSharePct: number;
  isHighCredit: boolean;
  currentPoint: number | null;
  simulatedPoint: number | null;
  currentLetter: string;
  simulatedLetter: string;
  sgpaDelta: number;
  cgpaDelta: number;
  /** Gain in SGPA if this subject were raised to max grade point from current. */
  maxPotentialSgpaGain: number;
  /** Gain in CGPA if this subject were raised to max grade point from current. */
  maxPotentialCgpaGain: number;
  isModified: boolean;
}

export interface WhatIfResult {
  currentSgpa: SgpaCalculationResult;
  simulatedSgpa: SgpaCalculationResult;
  sgpaDelta: number | null;
  currentCgpa: number | null;
  simulatedCgpa: number | null;
  cgpaDelta: number | null;
  hasApproximateHistory: boolean;
  impacts: SubjectImpactRow[];
  highestLeverageSubjectId: string | null;
}

export interface ImportValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  data?: GradeLabState;
}
