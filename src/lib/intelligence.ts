import { calculateCgpa, calculateSgpa, formatCredits, formatScore } from './calculations';
import {
  GradeScaleEntry,
  GradingPolicy,
  SemesterRecord,
  Subject,
} from './types';

const EPSILON = 1e-9;

export interface ReconstructionResult {
  canReconstruct: boolean;
  reason?: string;
  previousCredits: number;
  previousWeightedPoints: number;
  previousCgpa: number;
  /** True when any input came from rounded 2-decimal SGPA/CGPA rather than exact points. */
  isEstimated: boolean;
  uncertaintyRange?: { minCgpa: number; maxCgpa: number };
  currentWeightedPoints: number;
  totalWeightedPointsAfter: number;
  deltaFromPrevious: number;
}

/**
 * Reconstructs prior cumulative academic state ONLY when mathematically supported
 * by the current semester and cumulative totals. Never fabricates individual
 * previous semester SGPAs.
 */
export function reconstructPreviousAcademicState(input: {
  currentSemesterCredits: number;
  currentSemesterSgpa: number;
  exactCurrentWeightedPoints?: number;
  totalCreditsAfter: number;
  reportedCgpaAfter: number;
  maxGradePoint?: number;
}): ReconstructionResult {
  const maxGp = input.maxGradePoint ?? 10;
  const {
    currentSemesterCredits,
    currentSemesterSgpa,
    exactCurrentWeightedPoints,
    totalCreditsAfter,
    reportedCgpaAfter,
  } = input;

  const empty: ReconstructionResult = {
    canReconstruct: false,
    previousCredits: 0,
    previousWeightedPoints: 0,
    previousCgpa: 0,
    isEstimated: true,
    currentWeightedPoints: 0,
    totalWeightedPointsAfter: 0,
    deltaFromPrevious: 0,
  };

  if (
    !Number.isFinite(currentSemesterCredits) ||
    currentSemesterCredits <= 0 ||
    !Number.isFinite(totalCreditsAfter) ||
    totalCreditsAfter <= 0
  ) {
    return { ...empty, reason: 'Missing valid credit totals.' };
  }

  const previousCredits = totalCreditsAfter - currentSemesterCredits;
  if (previousCredits <= EPSILON) {
    return {
      ...empty,
      reason: 'No previous credits remain before this semester (appears to be Semester 1).',
    };
  }

  if (
    !Number.isFinite(reportedCgpaAfter) ||
    reportedCgpaAfter < 0 ||
    reportedCgpaAfter > maxGp + EPSILON
  ) {
    return { ...empty, reason: 'Reported cumulative CGPA is outside the valid grading scale.' };
  }

  const hasExactCurrent =
    exactCurrentWeightedPoints !== undefined &&
    Number.isFinite(exactCurrentWeightedPoints) &&
    exactCurrentWeightedPoints >= 0;

  const currentWeightedPoints = hasExactCurrent
    ? exactCurrentWeightedPoints
    : currentSemesterCredits * currentSemesterSgpa;

  if (!Number.isFinite(currentWeightedPoints) || currentWeightedPoints < 0) {
    return { ...empty, reason: 'Current semester weighted points could not be determined.' };
  }

  const totalWeightedPointsAfter = totalCreditsAfter * reportedCgpaAfter;
  const previousWeightedPoints = totalWeightedPointsAfter - currentWeightedPoints;
  const previousCgpa = previousWeightedPoints / previousCredits;

  if (previousCgpa < -0.05 || previousCgpa > maxGp + 0.05) {
    return {
      ...empty,
      reason: `Reconstructed prior CGPA (${formatScore(previousCgpa, 2)}) falls outside 0–${maxGp}. Check that cumulative credits and reported CGPA belong to the same term.`,
    };
  }

  const clampedPrev = Math.max(0, Math.min(maxGp, previousCgpa));

  // Estimate rounding uncertainty band when using 2-decimal rounded GPA values (±0.005)
  const cgpaRoundTol = 0.005;
  const sgpaRoundTol = hasExactCurrent ? 0 : 0.005;
  const minPrevPts =
    totalCreditsAfter * Math.max(0, reportedCgpaAfter - cgpaRoundTol) -
    (hasExactCurrent
      ? currentWeightedPoints
      : currentSemesterCredits * Math.min(maxGp, currentSemesterSgpa + sgpaRoundTol));
  const maxPrevPts =
    totalCreditsAfter * Math.min(maxGp, reportedCgpaAfter + cgpaRoundTol) -
    (hasExactCurrent
      ? currentWeightedPoints
      : currentSemesterCredits * Math.max(0, currentSemesterSgpa - sgpaRoundTol));

  return {
    canReconstruct: true,
    previousCredits,
    previousWeightedPoints: Math.max(0, previousWeightedPoints),
    previousCgpa: clampedPrev,
    isEstimated: true,
    uncertaintyRange: {
      minCgpa: Math.max(0, Math.min(maxGp, minPrevPts / previousCredits)),
      maxCgpa: Math.max(0, Math.min(maxGp, maxPrevPts / previousCredits)),
    },
    currentWeightedPoints,
    totalWeightedPointsAfter,
    deltaFromPrevious: reportedCgpaAfter - clampedPrev,
  };
}

export interface DuplicateConflict {
  existingSemester: SemesterRecord;
  incomingSemester: SemesterRecord;
  existingSgpa: number | null;
  incomingSgpa: number | null;
  existingCredits: number;
  incomingCredits: number;
  summary: string;
}

export function detectMergeConflict(
  existingSemesters: SemesterRecord[],
  incomingSemester: SemesterRecord,
  policy: GradingPolicy
): DuplicateConflict | null {
  const existing = existingSemesters.find(
    (s) =>
      !s.isCumulativeBaseline &&
      !incomingSemester.isCumulativeBaseline &&
      s.semesterNumber === incomingSemester.semesterNumber
  );
  if (!existing) return null;

  const existingCalc = calculateCgpa([existing], policy);
  const incomingCalc = calculateCgpa([incomingSemester], policy);
  return {
    existingSemester: existing,
    incomingSemester,
    existingSgpa: existingCalc.cgpa,
    incomingSgpa: incomingCalc.cgpa,
    existingCredits: existingCalc.totalApplicableCredits,
    incomingCredits: incomingCalc.totalApplicableCredits,
    summary: `Semester ${incomingSemester.semesterNumber} already exists (${formatScore(existingCalc.cgpa, 2)} SGPA, ${formatCredits(existingCalc.totalApplicableCredits)} cr). Choose whether to replace or keep the existing record.`,
  };
}

export interface RankedSubject {
  semesterLabel: string;
  semesterNumber: number;
  name: string;
  code?: string;
  credits: number;
  gradeLetter: string;
  gradePoint: number;
  weightedPoints: number;
  isPassing: boolean;
  /** Maximum SGPA gain inside its own semester if raised to maxGradePoint. */
  semesterMaxGain: number;
}

export interface GradeDistributionBucket {
  letter: string;
  points: number;
  count: number;
  credits: number;
}

export interface AcademicInsight {
  id: string;
  tone: 'positive' | 'warning' | 'danger' | 'neutral';
  title: string;
  detail: string;
}

export interface AcademicAnalysisReport {
  cgpa: number | null;
  latestSgpa: number | null;
  latestLabel: string | null;
  previousCgpa: number | null;
  sgpaTrendDelta: number | null;
  cgpaTrendDelta: number | null;
  hasApproximateSemesters: boolean;
  totalEarnedCredits: number;
  totalAttemptedCredits: number;
  strongestSubjects: RankedSubject[];
  weakestSubjects: RankedSubject[];
  highLeverageSubjects: RankedSubject[];
  failedSubjects: RankedSubject[];
  gradeDistribution: GradeDistributionBucket[];
  insights: AcademicInsight[];
}

/**
 * Generates deterministic, data-grounded academic analysis without generic filler
 * or unsupported claims about subject difficulty, effort, or intelligence.
 */
export function generateAcademicAnalysis(
  semesters: SemesterRecord[],
  policy: GradingPolicy
): AcademicAnalysisReport {
  const cgpaRes = calculateCgpa(semesters, policy);
  const validTerms = cgpaRes.semesterSummaries.filter(
    (s) => !s.skippedDuplicate && !s.hasErrors && s.sgpa !== null && s.applicableCredits > 0
  );
  const nonBaselineTerms = validTerms.filter((s) => !s.isCumulativeBaseline);
  const latest =
    nonBaselineTerms.length > 0 ? nonBaselineTerms[nonBaselineTerms.length - 1] : null;
  const prevTerm =
    nonBaselineTerms.length > 1 ? nonBaselineTerms[nonBaselineTerms.length - 2] : null;
  const prevCumulative =
    validTerms.length > 1 ? validTerms[validTerms.length - 2].cumulativeCgpa : null;

  const sgpaTrendDelta =
    latest?.sgpa != null && prevTerm?.sgpa != null ? latest.sgpa - prevTerm.sgpa : null;
  const cgpaTrendDelta =
    cgpaRes.cgpa != null && prevCumulative != null ? cgpaRes.cgpa - prevCumulative : null;

  const allSubjects: RankedSubject[] = [];
  const failedSubjects: RankedSubject[] = [];
  const gradeMap = new Map<string, GradeDistributionBucket>();
  let totalAttemptedCredits = 0;

  for (const sem of semesters) {
    if (sem.isCumulativeBaseline) continue;
    if (sem.entryMode === 'detailed' && sem.subjects.length > 0) {
      const sgpaCalc = calculateSgpa(sem.subjects, policy);
      totalAttemptedCredits += sgpaCalc.registeredCredits;

      for (const sr of sgpaCalc.subjectResults) {
        if (sr.resolvedGradePoint === null || !sr.subject.credits) continue;
        const maxGain =
          sr.includedInGpa && sgpaCalc.applicableCredits > 0
            ? Math.max(0, ((policy.maxGradePoint - sr.resolvedGradePoint) * sr.subject.credits) / sgpaCalc.applicableCredits)
            : 0;

        const ranked: RankedSubject = {
          semesterLabel: sem.label,
          semesterNumber: sem.semesterNumber,
          name: sr.subject.name.trim() || sr.subject.code?.trim() || 'Untitled course',
          code: sr.subject.code,
          credits: sr.subject.credits,
          gradeLetter: sr.resolvedLetter,
          gradePoint: sr.resolvedGradePoint,
          weightedPoints: sr.weightedPoints,
          isPassing: sr.isPassing,
          semesterMaxGain: maxGain,
        };

        if (!sr.isPassing && sr.subject.type === 'regular') {
          failedSubjects.push(ranked);
        }
        if (sr.includedInGpa) {
          allSubjects.push(ranked);
          const bucket = gradeMap.get(sr.resolvedLetter) ?? {
            letter: sr.resolvedLetter,
            points: sr.resolvedGradePoint,
            count: 0,
            credits: 0,
          };
          bucket.count += 1;
          bucket.credits += sr.subject.credits;
          gradeMap.set(sr.resolvedLetter, bucket);
        }
      }
    } else if (sem.entryMode === 'summary' && sem.manualCredits) {
      totalAttemptedCredits += sem.manualCredits;
    }
  }

  const strongestSubjects = [...allSubjects]
    .sort((a, b) => b.gradePoint - a.gradePoint || b.credits - a.credits)
    .slice(0, 5);

  const weakestSubjects = [...allSubjects]
    .sort((a, b) => a.gradePoint - b.gradePoint || b.credits - a.credits)
    .slice(0, 5);

  const highLeverageSubjects = [...allSubjects]
    .filter((s) => s.semesterMaxGain > EPSILON)
    .sort((a, b) => b.semesterMaxGain - a.semesterMaxGain || b.credits - a.credits)
    .slice(0, 5);

  const gradeDistribution = [...gradeMap.values()].sort((a, b) => b.points - a.points);

  const insights: AcademicInsight[] = [];

  if (failedSubjects.length > 0) {
    insights.push({
      id: 'failed',
      tone: 'danger',
      title: `${failedSubjects.length} failed regular course${failedSubjects.length === 1 ? '' : 's'} recorded`,
      detail: `Review your institutional repeat/backlog policy in Settings to ensure GPA weighting matches your transcript.`,
    });
  }

  if (sgpaTrendDelta !== null && latest && prevTerm) {
    if (sgpaTrendDelta > 0.05) {
      insights.push({
        id: 'trend-up',
        tone: 'positive',
        title: `SGPA rose by +${formatScore(sgpaTrendDelta, 2)} in ${latest.label}`,
        detail: `Moved from ${formatScore(prevTerm.sgpa, 2)} (${prevTerm.label}) to ${formatScore(latest.sgpa, 2)} across ${formatCredits(latest.applicableCredits)} applicable credits.`,
      });
    } else if (sgpaTrendDelta < -0.05) {
      insights.push({
        id: 'trend-down',
        tone: 'warning',
        title: `SGPA dipped by ${formatScore(sgpaTrendDelta, 2)} in ${latest.label}`,
        detail: `Moved from ${formatScore(prevTerm.sgpa, 2)} (${prevTerm.label}) to ${formatScore(latest.sgpa, 2)} across ${formatCredits(latest.applicableCredits)} applicable credits.`,
      });
    }
  }

  if (highLeverageSubjects.length > 0) {
    const top = highLeverageSubjects[0];
    insights.push({
      id: 'leverage',
      tone: 'neutral',
      title: `Highest mathematical leverage: ${top.name}`,
      detail: `In ${top.semesterLabel} (${formatCredits(top.credits)} cr, grade ${top.gradeLetter}), raising this course to ${policy.maxGradePoint}.0 would have added +${formatScore(top.semesterMaxGain, 2)} to that term's SGPA.`,
    });
  }

  if (cgpaRes.hasApproximateSemesters) {
    insights.push({
      id: 'approx',
      tone: 'warning',
      title: 'Some terms use rounded summary GPAs',
      detail:
        'Cumulative CGPA includes manually entered or reconstructed GPA summaries. Adding subject-level marksheets improves precision.',
    });
  }

  if (cgpaRes.hasUnequalCredits && cgpaRes.cgpa !== null && cgpaRes.naiveAverageSgpa !== null) {
    const diff = cgpaRes.cgpa - cgpaRes.naiveAverageSgpa;
    if (Math.abs(diff) >= 0.01) {
      insights.push({
        id: 'credit-weight',
        tone: 'neutral',
        title: `Credit weighting shifts CGPA by ${diff >= 0 ? '+' : ''}${formatScore(diff, 2)}`,
        detail: `Credit-weighted CGPA is ${formatScore(cgpaRes.cgpa, 2)} compared with an unweighted SGPA average of ${formatScore(cgpaRes.naiveAverageSgpa, 2)}.`,
      });
    }
  }

  return {
    cgpa: cgpaRes.cgpa,
    latestSgpa: latest?.sgpa ?? null,
    latestLabel: latest?.label ?? null,
    previousCgpa: prevCumulative,
    sgpaTrendDelta,
    cgpaTrendDelta,
    hasApproximateSemesters: cgpaRes.hasApproximateSemesters,
    totalEarnedCredits: cgpaRes.totalEarnedCredits,
    totalAttemptedCredits,
    strongestSubjects,
    weakestSubjects,
    highLeverageSubjects,
    failedSubjects,
    gradeDistribution,
    insights,
  };
}

export type TargetStatus = 'already_met' | 'achievable' | 'demanding' | 'impossible';

export interface NextSemesterTargetRow {
  id: string;
  label: string;
  targetCgpa: number;
  requiredSgpa: number;
  status: TargetStatus;
}

export interface NextSemesterTargetsResult {
  isValid: boolean;
  errorMessage?: string;
  currentCgpa: number;
  completedCredits: number;
  nextCredits: number;
  totalCreditsAfter: number;
  maxAchievableCgpa: number;
  minAchievableCgpa: number;
  targets: NextSemesterTargetRow[];
}

function classifyRequiredSgpa(required: number, maxGp: number): TargetStatus {
  if (required <= EPSILON) return 'already_met';
  if (required > maxGp + EPSILON) return 'impossible';
  if (required >= maxGp * 0.9 - EPSILON) return 'demanding';
  return 'achievable';
}

/**
 * Calculates required SGPA for the very next semester to maintain, improve,
 * reach milestones, satisfy placement cutoffs, or hit a custom target CGPA.
 * Formula: (Target * (Completed + Next) - CurrentWeightedPoints) / Next
 */
export function calculateNextSemesterTargets(input: {
  currentCgpa: number;
  completedCredits: number;
  exactExistingWeightedPoints?: number;
  nextSemesterCredits: number;
  maxGradePoint: number;
  placementThreshold?: number;
  customTargetCgpa?: number;
}): NextSemesterTargetsResult {
  const {
    currentCgpa,
    completedCredits,
    exactExistingWeightedPoints,
    nextSemesterCredits,
    maxGradePoint,
    placementThreshold,
    customTargetCgpa,
  } = input;

  if (!Number.isFinite(nextSemesterCredits) || nextSemesterCredits <= 0) {
    return {
      isValid: false,
      errorMessage: 'Enter upcoming semester credits greater than zero.',
      currentCgpa,
      completedCredits,
      nextCredits: 0,
      totalCreditsAfter: completedCredits,
      maxAchievableCgpa: currentCgpa,
      minAchievableCgpa: currentCgpa,
      targets: [],
    };
  }

  const currentPts =
    exactExistingWeightedPoints !== undefined && Number.isFinite(exactExistingWeightedPoints)
      ? exactExistingWeightedPoints
      : completedCredits * currentCgpa;

  const exactCurrentCgpa = completedCredits > 0 ? currentPts / completedCredits : currentCgpa;
  const totalCreditsAfter = completedCredits + nextSemesterCredits;
  const maxAchievableCgpa =
    (currentPts + nextSemesterCredits * maxGradePoint) / totalCreditsAfter;
  const minAchievableCgpa = currentPts / totalCreditsAfter;

  const reqFor = (target: number) =>
    (target * totalCreditsAfter - currentPts) / nextSemesterCredits;

  const makeRow = (id: string, label: string, rawTarget: number): NextSemesterTargetRow => {
    const targetCgpa = Math.min(maxGradePoint, Math.max(0, rawTarget));
    const requiredSgpa = reqFor(targetCgpa);
    return {
      id,
      label,
      targetCgpa,
      requiredSgpa,
      status: classifyRequiredSgpa(requiredSgpa, maxGradePoint),
    };
  };

  const targets: NextSemesterTargetRow[] = [
    makeRow('maintain', 'Maintain current CGPA', exactCurrentCgpa),
    makeRow('plus-005', 'Improve by +0.05', exactCurrentCgpa + 0.05),
    makeRow('plus-010', 'Improve by +0.10', exactCurrentCgpa + 0.1),
  ];

  // Next meaningful milestone on the active scale
  const milestones =
    maxGradePoint <= 4.5
      ? [3.0, 3.25, 3.5, 3.75, 3.9, 4.0]
      : [7.0, 7.5, 8.0, 8.5, 9.0, 9.25, 9.5, 9.75, maxGradePoint];
  const nextMilestone = milestones.find((m) => m > currentCgpa + 0.02);
  if (nextMilestone !== undefined) {
    targets.push(makeRow('milestone', `Reach ${formatScore(nextMilestone, 2)} milestone`, nextMilestone));
  }

  if (placementThreshold !== undefined && Number.isFinite(placementThreshold) && placementThreshold > 0) {
    targets.push(
      makeRow(
        'placement',
        `Hold placement threshold (${formatScore(placementThreshold, 2)})`,
        placementThreshold
      )
    );
  }

  if (customTargetCgpa !== undefined && Number.isFinite(customTargetCgpa) && customTargetCgpa >= 0) {
    targets.push(
      makeRow('custom', `Custom target (${formatScore(customTargetCgpa, 2)})`, customTargetCgpa)
    );
  }

  return {
    isValid: true,
    currentCgpa,
    completedCredits,
    nextCredits: nextSemesterCredits,
    totalCreditsAfter,
    maxAchievableCgpa,
    minAchievableCgpa,
    targets,
  };
}

export interface GradePlanOption {
  id: string;
  label: string;
  strategy: string;
  sgpa: number;
  totalWeightedPoints: number;
  assignments: { subjectId: string; name: string; code?: string; credits: number; letter: string; points: number; locked: boolean }[];
}

export interface SubjectGradePlannerResult {
  feasible: boolean;
  message: string;
  applicableCredits: number;
  maxAttainableSgpa: number;
  options: GradePlanOption[];
}

/**
 * Deterministic bounded optimizer for upcoming subject-wise grade combinations.
 * Supports locked grades, high-credit prioritization, minimum-effort passing
 * combinations, and alternative distributions without freezing the browser.
 */
export function optimizeSubjectGrades(
  subjects: Subject[],
  targetSgpa: number,
  policy: GradingPolicy,
  lockedSubjectIds: string[] = []
): SubjectGradePlannerResult {
  const lockedSet = new Set(lockedSubjectIds);
  const passingScale: GradeScaleEntry[] = [...policy.scale]
    .filter((g) => g.isPassing && g.points >= 0 && g.points <= policy.maxGradePoint)
    .sort((a, b) => a.points - b.points);

  const regularSubjects = subjects.filter((s) => s.type === 'regular' && s.credits > 0);
  const applicableCredits = regularSubjects.reduce((sum, s) => sum + s.credits, 0);

  if (regularSubjects.length === 0 || applicableCredits <= 0) {
    return {
      feasible: false,
      message: 'Add at least one regular subject with positive credits to plan grades.',
      applicableCredits: 0,
      maxAttainableSgpa: 0,
      options: [],
    };
  }

  if (passingScale.length === 0) {
    return {
      feasible: false,
      message: 'Your active grading scale has no passing grades configured.',
      applicableCredits,
      maxAttainableSgpa: 0,
      options: [],
    };
  }

  const maxEntry = passingScale[passingScale.length - 1];
  const minEntry = passingScale[0];

  const getLockedEntry = (sub: Subject): GradeScaleEntry => {
    if (sub.gradeMode === 'letter') {
      const found = policy.scale.find(
        (g) => g.letter.trim().toUpperCase() === (sub.letterGrade ?? '').trim().toUpperCase()
      );
      if (found) return found;
    } else if (sub.numericGrade !== undefined) {
      const match = policy.scale.find((g) => Math.abs(g.points - sub.numericGrade!) < 0.01);
      if (match) return match;
      return {
        id: `num-${sub.id}`,
        letter: formatScore(sub.numericGrade, 1),
        points: sub.numericGrade,
        label: 'Locked',
        isPassing: sub.numericGrade > 0,
      };
    }
    return minEntry;
  };

  const maxPoints = regularSubjects.reduce(
    (sum, s) => sum + s.credits * (lockedSet.has(s.id) ? getLockedEntry(s).points : maxEntry.points),
    0
  );
  const maxAttainableSgpa = maxPoints / applicableCredits;
  const requiredPoints = targetSgpa * applicableCredits - EPSILON;

  if (requiredPoints > maxPoints + EPSILON) {
    return {
      feasible: false,
      message: `With current locked grades, the maximum attainable SGPA is ${formatScore(maxAttainableSgpa, 2)} (below ${formatScore(targetSgpa, 2)}).`,
      applicableCredits,
      maxAttainableSgpa,
      options: [],
    };
  }

  const buildOption = (
    id: string,
    label: string,
    strategy: string,
    chosen: Map<string, GradeScaleEntry>
  ): GradePlanOption => {
    let totalWeightedPoints = 0;
    const assignments = regularSubjects.map((s) => {
      const entry = chosen.get(s.id) ?? minEntry;
      totalWeightedPoints += s.credits * entry.points;
      return {
        subjectId: s.id,
        name: s.name.trim() || s.code?.trim() || 'Course',
        code: s.code,
        credits: s.credits,
        letter: entry.letter,
        points: entry.points,
        locked: lockedSet.has(s.id),
      };
    });
    return {
      id,
      label,
      strategy,
      sgpa: totalWeightedPoints / applicableCredits,
      totalWeightedPoints,
      assignments,
    };
  };

  const signature = (opt: GradePlanOption) =>
    opt.assignments.map((a) => `${a.subjectId}:${a.letter}`).join('|');

  // Helper: greedy lift starting from minimum passing grades up to requiredPoints
  const runGreedy = (orderFn: (a: Subject, b: Subject) => number): Map<string, GradeScaleEntry> => {
    const idxMap = new Map<string, number>();
    const chosen = new Map<string, GradeScaleEntry>();
    let currentPts = 0;

    for (const s of regularSubjects) {
      if (lockedSet.has(s.id)) {
        const entry = getLockedEntry(s);
        chosen.set(s.id, entry);
        currentPts += s.credits * entry.points;
      } else {
        // Start from a sensible passing floor near target - 2 pts to avoid unrealistic P-heavy plans
        const floorTarget = Math.max(minEntry.points, Math.floor(targetSgpa) - 2);
        const startIdx = Math.max(
          0,
          passingScale.findIndex((g) => g.points >= floorTarget)
        );
        idxMap.set(s.id, startIdx);
        chosen.set(s.id, passingScale[startIdx]);
        currentPts += s.credits * passingScale[startIdx].points;
      }
    }

    // If over target already, gently step down unlocked subjects where possible
    const unlocked = regularSubjects.filter((s) => !lockedSet.has(s.id)).sort(orderFn);
    let safety = 0;
    while (currentPts < requiredPoints && safety < 200) {
      safety++;
      let progressed = false;
      for (const s of unlocked) {
        const curIdx = idxMap.get(s.id) ?? 0;
        if (curIdx < passingScale.length - 1) {
          const nextIdx = curIdx + 1;
          const delta = s.credits * (passingScale[nextIdx].points - passingScale[curIdx].points);
          idxMap.set(s.id, nextIdx);
          chosen.set(s.id, passingScale[nextIdx]);
          currentPts += delta;
          progressed = true;
          if (currentPts >= requiredPoints) break;
        }
      }
      if (!progressed) break;
    }

    // Trim excess grade steps (smallest impact first) to find the exact minimum feasible set
    const trimOrder = [...unlocked].sort((a, b) => a.credits - b.credits);
    for (const s of trimOrder) {
      let curIdx = idxMap.get(s.id) ?? 0;
      while (curIdx > 0) {
        const prevIdx = curIdx - 1;
        const drop = s.credits * (passingScale[curIdx].points - passingScale[prevIdx].points);
        if (currentPts - drop >= requiredPoints) {
          currentPts -= drop;
          curIdx = prevIdx;
          idxMap.set(s.id, curIdx);
          chosen.set(s.id, passingScale[curIdx]);
        } else {
          break;
        }
      }
    }

    return chosen;
  };

  // Strategy 1: High-credit priority (lift highest credit subjects first)
  const highCreditMap = runGreedy((a, b) => b.credits - a.credits);
  const options: GradePlanOption[] = [
    buildOption(
      'high-credit',
      'High-credit priority',
      'Concentrates top grades on your heaviest-credit subjects first.',
      highCreditMap
    ),
  ];
  const seen = new Set([signature(options[0])]);

  // Strategy 2: Balanced distribution (raise every subject evenly by round-robin)
  const balancedMap = runGreedy((a, b) => {
    const aName = a.name.localeCompare(b.name);
    return a.credits === b.credits ? aName : b.credits - a.credits;
  });
  // Alternate: spread from lowest-credit unlocked first to give compensation option
  const balancedOpt = buildOption(
    'balanced',
    'Balanced distribution',
    'Spreads grades evenly while still meeting your exact target SGPA.',
    balancedMap
  );
  if (!seen.has(signature(balancedOpt))) {
    options.push(balancedOpt);
    seen.add(signature(balancedOpt));
  }

  // Strategy 3: Compensation scenario (keep lowest-credit unlocked course lower, lift others)
  const compOrder = runGreedy((a, b) => a.credits - b.credits);
  const compOpt = buildOption(
    'compensation',
    'Lower-credit buffer',
    'Allows lighter-credit courses to sit lower if higher-credit courses offset them.',
    compOrder
  );
  if (!seen.has(signature(compOpt))) {
    options.push(compOpt);
    seen.add(signature(compOpt));
  }

  // Strategy 4: Explicit one-grade buffer on the top unlocked high-credit subject
  const unlockedHigh = regularSubjects
    .filter((s) => !lockedSet.has(s.id))
    .sort((a, b) => b.credits - a.credits);
  if (unlockedHigh.length >= 2) {
    const dipSub = unlockedHigh[0];
    const dipIdx = Math.max(
      0,
      passingScale.findIndex((g) => g.points >= Math.max(minEntry.points, Math.floor(targetSgpa) - 1))
    );
    const customChosen = new Map<string, GradeScaleEntry>();
    let pts = 0;
    const idxMap = new Map<string, number>();
    for (const s of regularSubjects) {
      if (lockedSet.has(s.id)) {
        const entry = getLockedEntry(s);
        customChosen.set(s.id, entry);
        pts += s.credits * entry.points;
      } else if (s.id === dipSub.id) {
        const entry = passingScale[dipIdx];
        customChosen.set(s.id, entry);
        pts += s.credits * entry.points;
      } else {
        const startIdx = Math.max(0, passingScale.findIndex((g) => g.points >= Math.floor(targetSgpa)));
        idxMap.set(s.id, startIdx);
        customChosen.set(s.id, passingScale[startIdx]);
        pts += s.credits * passingScale[startIdx].points;
      }
    }
    const others = unlockedHigh.slice(1);
    let safety = 0;
    while (pts < requiredPoints && safety < 150) {
      safety++;
      let moved = false;
      for (const s of others) {
        const ci = idxMap.get(s.id) ?? 0;
        if (ci < passingScale.length - 1) {
          pts += s.credits * (passingScale[ci + 1].points - passingScale[ci].points);
          idxMap.set(s.id, ci + 1);
          customChosen.set(s.id, passingScale[ci + 1]);
          moved = true;
          if (pts >= requiredPoints) break;
        }
      }
      if (!moved) break;
    }
    if (pts >= requiredPoints) {
      const dipOpt = buildOption(
        'dip-comp',
        'Single-course compensation',
        `Offsets a ${passingScale[dipIdx].letter} in ${dipSub.name || dipSub.code || 'a key course'} using remaining subjects.`,
        customChosen
      );
      if (!seen.has(signature(dipOpt))) {
        options.push(dipOpt);
      }
    }
  }

  return {
    feasible: true,
    message: `Found ${options.length} attainable grade combination${options.length === 1 ? '' : 's'} for ${formatScore(targetSgpa, 2)} SGPA.`,
    applicableCredits,
    maxAttainableSgpa,
    options,
  };
}
