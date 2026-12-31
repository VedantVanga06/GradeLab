import {
  CgpaCalculationResult,
  GradingPolicy,
  ProjectedSemesterPoint,
  SemesterRecord,
  SemesterSummaryCalculation,
  SgpaCalculationResult,
  Subject,
  SubjectCalculationResult,
  SubjectImpactRow,
  TargetSimulationInput,
  TargetSimulationResult,
  WhatIfResult,
} from './types';

const EPSILON = 1e-9;

/**
 * Formats a numeric value for UI display only.
 * Never use rounded output for downstream intermediate calculations.
 */
export function formatScore(value: number | null | undefined, precision = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const safePrecision = Math.min(4, Math.max(0, Math.round(precision)));
  // Avoid displaying "-0.00" due to floating point noise
  const normalized = Math.abs(value) < EPSILON ? 0 : value;
  return normalized.toFixed(safePrecision);
}

export function formatDelta(value: number | null | undefined, precision = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const normalized = Math.abs(value) < EPSILON ? 0 : value;
  const sign = normalized > 0 ? '+' : '';
  return `${sign}${normalized.toFixed(precision)}`;
}

export function formatCredits(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '0';
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, '');
}

export function validateCredits(credits: number): { valid: boolean; error?: string } {
  if (typeof credits !== 'number' || !Number.isFinite(credits)) {
    return { valid: false, error: 'Credits must be a valid number.' };
  }
  if (credits < 0) {
    return { valid: false, error: 'Credits cannot be negative.' };
  }
  if (credits > 60) {
    return { valid: false, error: 'Credits value seems unusually high (max 60 per item).' };
  }
  return { valid: true };
}

export function validateGradePoint(
  points: number,
  maxGradePoint: number
): { valid: boolean; error?: string } {
  if (typeof maxGradePoint !== 'number' || !Number.isFinite(maxGradePoint) || maxGradePoint <= 0) {
    return { valid: false, error: 'Maximum grade point must be greater than zero.' };
  }
  if (typeof points !== 'number' || !Number.isFinite(points)) {
    return { valid: false, error: 'Grade point must be a valid number.' };
  }
  if (points < 0) {
    return { valid: false, error: 'Grade point cannot be negative.' };
  }
  if (points > maxGradePoint + EPSILON) {
    return {
      valid: false,
      error: `Grade point cannot exceed maximum scale (${maxGradePoint}).`,
    };
  }
  return { valid: true };
}

export function resolveSubjectGrade(
  subject: Subject,
  policy: GradingPolicy
): {
  points: number | null;
  letter: string;
  isPassing: boolean;
  error?: string;
} {
  if (subject.gradeMode === 'numeric') {
    if (subject.numericGrade === undefined || subject.numericGrade === null) {
      return { points: null, letter: '—', isPassing: false, error: 'Missing numeric grade point.' };
    }
    const check = validateGradePoint(subject.numericGrade, policy.maxGradePoint);
    if (!check.valid) {
      return {
        points: null,
        letter: String(subject.numericGrade),
        isPassing: false,
        error: check.error,
      };
    }
    const matchingScale = policy.scale.find((g) => Math.abs(g.points - subject.numericGrade!) < EPSILON);
    const isPassing = matchingScale ? matchingScale.isPassing : subject.numericGrade > 0;
    return {
      points: subject.numericGrade,
      letter: matchingScale ? matchingScale.letter : formatScore(subject.numericGrade, 1),
      isPassing,
    };
  }

  // Letter grade mode
  const targetLetter = (subject.letterGrade ?? '').trim();
  if (!targetLetter) {
    return { points: null, letter: '—', isPassing: false, error: 'Select a letter grade.' };
  }
  const entry = policy.scale.find(
    (g) => g.letter.trim().toUpperCase() === targetLetter.toUpperCase()
  );
  if (!entry) {
    return {
      points: null,
      letter: targetLetter,
      isPassing: false,
      error: `Grade "${targetLetter}" is not defined in the active grading scale.`,
    };
  }
  const check = validateGradePoint(entry.points, policy.maxGradePoint);
  if (!check.valid) {
    return { points: null, letter: entry.letter, isPassing: entry.isPassing, error: check.error };
  }
  return {
    points: entry.points,
    letter: entry.letter,
    isPassing: entry.isPassing,
  };
}

export function calculateSubjectContribution(
  subject: Subject,
  policy: GradingPolicy
): SubjectCalculationResult {
  const creditCheck = validateCredits(subject.credits);
  const gradeInfo = resolveSubjectGrade(subject, policy);

  if (!creditCheck.valid) {
    return {
      subject,
      resolvedGradePoint: gradeInfo.points,
      resolvedLetter: gradeInfo.letter,
      isPassing: gradeInfo.isPassing,
      includedInGpa: false,
      includedInEarnedCredits: false,
      weightedPoints: 0,
      applicableCredits: 0,
      reason: creditCheck.error ?? 'Invalid credits',
      error: creditCheck.error,
    };
  }

  // Excluded / Audit / Non-credit type checks
  if (subject.type === 'excluded' && policy.excludedPolicy === 'exclude_from_gpa') {
    return {
      subject,
      resolvedGradePoint: gradeInfo.points,
      resolvedLetter: gradeInfo.letter,
      isPassing: gradeInfo.isPassing,
      includedInGpa: false,
      includedInEarnedCredits: false,
      weightedPoints: 0,
      applicableCredits: 0,
      reason: 'Excluded by policy',
    };
  }

  if (subject.type === 'audit' && policy.auditPolicy === 'exclude_from_gpa') {
    return {
      subject,
      resolvedGradePoint: gradeInfo.points,
      resolvedLetter: gradeInfo.letter,
      isPassing: gradeInfo.isPassing,
      includedInGpa: false,
      includedInEarnedCredits: false,
      weightedPoints: 0,
      applicableCredits: 0,
      reason: 'Audit course (excluded)',
    };
  }

  if (subject.type === 'non-credit' && policy.nonCreditPolicy === 'exclude_from_gpa') {
    return {
      subject,
      resolvedGradePoint: gradeInfo.points,
      resolvedLetter: gradeInfo.letter,
      isPassing: gradeInfo.isPassing,
      includedInGpa: false,
      includedInEarnedCredits: false,
      weightedPoints: 0,
      applicableCredits: 0,
      reason: 'Non-credit course',
    };
  }

  if (subject.credits === 0) {
    return {
      subject,
      resolvedGradePoint: gradeInfo.points,
      resolvedLetter: gradeInfo.letter,
      isPassing: gradeInfo.isPassing,
      includedInGpa: false,
      includedInEarnedCredits: false,
      weightedPoints: 0,
      applicableCredits: 0,
      reason: 'Zero credits',
    };
  }

  if (gradeInfo.error || gradeInfo.points === null) {
    return {
      subject,
      resolvedGradePoint: null,
      resolvedLetter: gradeInfo.letter,
      isPassing: false,
      includedInGpa: false,
      includedInEarnedCredits: false,
      weightedPoints: 0,
      applicableCredits: 0,
      reason: gradeInfo.error ?? 'Missing grade',
      error: gradeInfo.error ?? 'Missing grade',
    };
  }

  // Handle failed subject policy
  if (!gradeInfo.isPassing) {
    const includeFailed = policy.failedPolicy === 'include_zero';
    const earned = policy.countFailedAsEarnedCredits;
    if (!includeFailed) {
      return {
        subject,
        resolvedGradePoint: gradeInfo.points,
        resolvedLetter: gradeInfo.letter,
        isPassing: false,
        includedInGpa: false,
        includedInEarnedCredits: earned,
        weightedPoints: 0,
        applicableCredits: 0,
        reason: 'Failed course (excluded per policy)',
      };
    }
    return {
      subject,
      resolvedGradePoint: gradeInfo.points,
      resolvedLetter: gradeInfo.letter,
      isPassing: false,
      includedInGpa: true,
      includedInEarnedCredits: earned,
      weightedPoints: subject.credits * gradeInfo.points,
      applicableCredits: subject.credits,
      reason: 'Failed course (included in denominator)',
    };
  }

  return {
    subject,
    resolvedGradePoint: gradeInfo.points,
    resolvedLetter: gradeInfo.letter,
    isPassing: true,
    includedInGpa: true,
    includedInEarnedCredits: true,
    weightedPoints: subject.credits * gradeInfo.points,
    applicableCredits: subject.credits,
    reason: 'Included',
  };
}

/**
 * Pure SGPA calculation:
 * SGPA = Sum(subject credits * grade points) / Sum(applicable subject credits)
 * Keeps full floating-point precision in all returned numbers.
 */
export function calculateSgpa(subjects: Subject[], policy: GradingPolicy): SgpaCalculationResult {
  const subjectResults = subjects.map((s) => calculateSubjectContribution(s, policy));
  const warnings: string[] = [];
  const errorMessages: string[] = [];

  let totalWeightedPoints = 0;
  let applicableCredits = 0;
  let earnedCredits = 0;
  let registeredCredits = 0;
  let excludedCredits = 0;

  for (const res of subjectResults) {
    if (res.error) {
      const label = res.subject.name.trim() || res.subject.code?.trim() || 'Untitled subject';
      errorMessages.push(`${label}: ${res.error}`);
    }
    if (Number.isFinite(res.subject.credits) && res.subject.credits > 0) {
      registeredCredits += res.subject.credits;
    }
    if (res.includedInGpa) {
      totalWeightedPoints += res.weightedPoints;
      applicableCredits += res.applicableCredits;
    } else if (Number.isFinite(res.subject.credits) && res.subject.credits > 0) {
      excludedCredits += res.subject.credits;
    }
    if (res.includedInEarnedCredits && Number.isFinite(res.subject.credits)) {
      earnedCredits += res.subject.credits;
    }
  }

  if (subjects.length === 0) {
    warnings.push('Add at least one subject to calculate SGPA.');
  } else if (applicableCredits === 0) {
    warnings.push('Applicable credits total zero. SGPA cannot be divided by zero.');
  }

  const sgpa = applicableCredits > 0 ? totalWeightedPoints / applicableCredits : null;

  return {
    sgpa,
    totalWeightedPoints,
    applicableCredits,
    earnedCredits,
    registeredCredits,
    excludedCredits,
    subjectResults,
    warnings,
    hasErrors: errorMessages.length > 0,
    errorMessages,
  };
}

/**
 * Pure cumulative credit-weighted CGPA calculation.
 * Prefers exact weighted grade points when detailed subject records exist.
 * Flags semesters that fall back to manually entered (potentially rounded) SGPAs.
 */
export function calculateCgpa(
  semesters: SemesterRecord[],
  policy: GradingPolicy
): CgpaCalculationResult {
  const sorted = [...semesters].sort((a, b) => a.semesterNumber - b.semesterNumber);
  const semesterSummaries: SemesterSummaryCalculation[] = [];
  const warnings: string[] = [];
  const approximateSemesterNumbers: number[] = [];

  let cumulativeWeightedPoints = 0;
  let cumulativeApplicableCredits = 0;
  let cumulativeEarnedCredits = 0;
  let includedSemesterCount = 0;
  let sumOfSgpas = 0;
  const creditTotals: number[] = [];

  for (const sem of sorted) {
    const semWarnings: string[] = [];
    let sgpa: number | null = null;
    let applicableCredits = 0;
    let earnedCredits = 0;
    let weightedPoints = 0;
    let isApproximate = false;
    let hasErrors = false;

    const hasDetailedSubjects = sem.entryMode === 'detailed' && sem.subjects.length > 0;

    if (hasDetailedSubjects) {
      const calc = calculateSgpa(sem.subjects, policy);
      sgpa = calc.sgpa;
      applicableCredits = calc.applicableCredits;
      earnedCredits = calc.earnedCredits;
      weightedPoints = calc.totalWeightedPoints;
      hasErrors = calc.hasErrors;
      semWarnings.push(...calc.warnings, ...calc.errorMessages);
    } else if (sem.entryMode === 'summary') {
      const credits = sem.manualCredits ?? 0;
      const manualSgpa = sem.manualSgpa;
      const creditCheck = validateCredits(credits);

      if (!creditCheck.valid) {
        hasErrors = true;
        semWarnings.push(creditCheck.error ?? 'Invalid semester credits.');
      } else if (credits === 0) {
        semWarnings.push('Zero applicable credits; excluded from CGPA denominator.');
      } else if (manualSgpa === undefined || manualSgpa === null || !Number.isFinite(manualSgpa)) {
        hasErrors = true;
        semWarnings.push('Missing semester SGPA.');
      } else {
        const sgpaCheck = validateGradePoint(manualSgpa, policy.maxGradePoint);
        if (!sgpaCheck.valid) {
          hasErrors = true;
          semWarnings.push(sgpaCheck.error ?? 'Invalid semester SGPA.');
        } else {
          sgpa = manualSgpa;
          applicableCredits = credits;
          earnedCredits = credits;
          weightedPoints = credits * manualSgpa;
          isApproximate = true;
          approximateSemesterNumbers.push(sem.semesterNumber);
          semWarnings.push(
            'Calculated from a manually entered SGPA; exact subject-level points may differ slightly due to rounding.'
          );
        }
      }
    } else {
      semWarnings.push('No subject records or manual SGPA entered.');
    }

    if (applicableCredits > 0 && sgpa !== null && !hasErrors) {
      cumulativeWeightedPoints += weightedPoints;
      cumulativeApplicableCredits += applicableCredits;
      cumulativeEarnedCredits += earnedCredits;
      sumOfSgpas += sgpa;
      includedSemesterCount += 1;
      creditTotals.push(applicableCredits);
    }

    const cumulativeCgpa =
      cumulativeApplicableCredits > 0
        ? cumulativeWeightedPoints / cumulativeApplicableCredits
        : null;

    semesterSummaries.push({
      semesterId: sem.id,
      semesterNumber: sem.semesterNumber,
      label: sem.label || `Semester ${sem.semesterNumber}`,
      entryMode: hasDetailedSubjects ? 'detailed' : 'summary',
      sgpa,
      applicableCredits,
      earnedCredits,
      weightedPoints,
      isApproximate,
      cumulativeCgpa,
      cumulativeCredits: cumulativeApplicableCredits,
      hasErrors,
      warnings: semWarnings,
    });
  }

  const hasUnequalCredits =
    creditTotals.length > 1 &&
    creditTotals.some((c) => Math.abs(c - creditTotals[0]) > EPSILON);

  const cgpa =
    cumulativeApplicableCredits > 0
      ? cumulativeWeightedPoints / cumulativeApplicableCredits
      : null;

  const naiveAverageSgpa = includedSemesterCount > 0 ? sumOfSgpas / includedSemesterCount : null;

  if (approximateSemesterNumbers.length > 0) {
    warnings.push(
      `Approximate result: Semester ${approximateSemesterNumbers.join(', ')} use manually entered SGPAs rather than exact subject-level records.`
    );
  }
  if (hasUnequalCredits) {
    warnings.push(
      'Semester credits differ across terms. CGPA is strictly credit-weighted rather than a simple average of SGPAs.'
    );
  }

  return {
    cgpa,
    naiveAverageSgpa,
    totalWeightedPoints: cumulativeWeightedPoints,
    totalApplicableCredits: cumulativeApplicableCredits,
    totalEarnedCredits: cumulativeEarnedCredits,
    includedSemesterCount,
    hasApproximateSemesters: approximateSemesterNumbers.length > 0,
    approximateSemesterNumbers,
    hasUnequalCredits,
    semesterSummaries,
    warnings,
  };
}

/**
 * Pure Target CGPA Simulator:
 * Required future average SGPA =
 *   (Target CGPA * Total projected credits - Existing weighted grade points) / Remaining credits
 */
export function calculateTargetSimulation(input: TargetSimulationInput): TargetSimulationResult {
  const {
    currentCgpa,
    completedCredits,
    exactExistingWeightedPoints,
    remainingSemesters,
    targetCgpa,
    maxGradePoint,
  } = input;

  const emptyScenarios = {
    realistic: { label: 'Realistic', averageSgpa: 0, finalCgpa: null },
    optimistic: { label: 'Optimistic', averageSgpa: 0, finalCgpa: null },
    maximum: { label: 'Maximum', averageSgpa: maxGradePoint > 0 ? maxGradePoint : 10, finalCgpa: null },
  };

  const makeInvalid = (errorMessage: string): TargetSimulationResult => ({
    isValid: false,
    errorMessage,
    feasibility: 'invalid',
    existingWeightedPoints: 0,
    remainingCredits: 0,
    totalProjectedCredits: 0,
    requiredAverageSgpa: null,
    maxAchievableCgpa: null,
    minAchievableCgpa: null,
    shortfallFromTarget: null,
    plannedFinalCgpa: null,
    projectedSeries: [],
    scenarios: emptyScenarios,
  });

  if (!Number.isFinite(maxGradePoint) || maxGradePoint <= 0) {
    return makeInvalid('Maximum grade point must be greater than zero.');
  }
  if (!Number.isFinite(completedCredits) || completedCredits < 0) {
    return makeInvalid('Completed credits cannot be negative.');
  }
  if (!Number.isFinite(currentCgpa) || currentCgpa < 0 || currentCgpa > maxGradePoint + EPSILON) {
    return makeInvalid(`Current CGPA must be between 0 and ${maxGradePoint}.`);
  }
  if (!Number.isFinite(targetCgpa) || targetCgpa < 0 || targetCgpa > maxGradePoint + EPSILON) {
    return makeInvalid(`Target CGPA must be between 0 and ${maxGradePoint}.`);
  }

  let remainingCredits = 0;
  for (const sem of remainingSemesters) {
    if (!Number.isFinite(sem.credits) || sem.credits < 0) {
      return makeInvalid(`Credits for Semester ${sem.semesterNumber} cannot be negative.`);
    }
    if (!Number.isFinite(sem.plannedSgpa) || sem.plannedSgpa < 0 || sem.plannedSgpa > maxGradePoint + EPSILON) {
      return makeInvalid(
        `Planned SGPA for Semester ${sem.semesterNumber} must be between 0 and ${maxGradePoint}.`
      );
    }
    remainingCredits += sem.credits;
  }

  if (remainingCredits <= 0) {
    return makeInvalid('Remaining credits must be greater than zero to run a projection.');
  }

  const existingWeightedPoints =
    exactExistingWeightedPoints !== undefined && Number.isFinite(exactExistingWeightedPoints)
      ? exactExistingWeightedPoints
      : completedCredits * currentCgpa;

  const totalProjectedCredits = completedCredits + remainingCredits;
  const requiredAverageSgpa =
    (targetCgpa * totalProjectedCredits - existingWeightedPoints) / remainingCredits;

  const maxAchievableCgpa =
    (existingWeightedPoints + remainingCredits * maxGradePoint) / totalProjectedCredits;
  const minAchievableCgpa = existingWeightedPoints / totalProjectedCredits;

  let feasibility: TargetSimulationResult['feasibility'];
  let shortfallFromTarget: number | null = null;

  if (requiredAverageSgpa > maxGradePoint + EPSILON) {
    feasibility = 'impossible';
    shortfallFromTarget = targetCgpa - maxAchievableCgpa;
  } else if (Math.abs(requiredAverageSgpa - maxGradePoint) <= EPSILON) {
    feasibility = 'exact_maximum';
    shortfallFromTarget = 0;
  } else if (requiredAverageSgpa <= EPSILON) {
    feasibility = 'already_achieved';
    shortfallFromTarget = 0;
  } else {
    feasibility = 'achievable';
    shortfallFromTarget = 0;
  }

  // Individual future semester projection trajectory
  let runningCredits = completedCredits;
  let runningPoints = existingWeightedPoints;
  const projectedSeries: ProjectedSemesterPoint[] = [];

  for (const sem of remainingSemesters) {
    runningCredits += sem.credits;
    runningPoints += sem.credits * sem.plannedSgpa;
    const projectedCgpa = runningCredits > 0 ? runningPoints / runningCredits : 0;
    projectedSeries.push({
      semesterNumber: sem.semesterNumber,
      credits: sem.credits,
      plannedSgpa: sem.plannedSgpa,
      cumulativeCredits: runningCredits,
      cumulativeWeightedPoints: runningPoints,
      projectedCgpa,
    });
  }

  const plannedFinalCgpa =
    projectedSeries.length > 0
      ? projectedSeries[projectedSeries.length - 1].projectedCgpa
      : null;

  // Scenario presets anchored around current trajectory and max scale
  const baseline = completedCredits > 0 ? currentCgpa : maxGradePoint * 0.8;
  const realisticSgpa = Math.min(maxGradePoint, Math.max(0, baseline));
  const optimisticSgpa = Math.min(maxGradePoint, Math.max(realisticSgpa, baseline + (maxGradePoint - baseline) * 0.45));
  const maxSgpa = maxGradePoint;

  const projectUniform = (sgpa: number) =>
    (existingWeightedPoints + remainingCredits * sgpa) / totalProjectedCredits;

  return {
    isValid: true,
    feasibility,
    existingWeightedPoints,
    remainingCredits,
    totalProjectedCredits,
    requiredAverageSgpa,
    maxAchievableCgpa,
    minAchievableCgpa,
    shortfallFromTarget,
    plannedFinalCgpa,
    projectedSeries,
    scenarios: {
      realistic: {
        label: 'Realistic',
        averageSgpa: realisticSgpa,
        finalCgpa: projectUniform(realisticSgpa),
      },
      optimistic: {
        label: 'Optimistic',
        averageSgpa: optimisticSgpa,
        finalCgpa: projectUniform(optimisticSgpa),
      },
      maximum: {
        label: 'Maximum',
        averageSgpa: maxSgpa,
        finalCgpa: projectUniform(maxSgpa),
      },
    },
  };
}

/**
 * Computes hypothetical grade analysis without mutating actual academic records.
 */
export function calculateWhatIf(
  allSemesters: SemesterRecord[],
  targetSemesterId: string,
  originalSubjects: Subject[],
  simulatedSubjects: Subject[],
  policy: GradingPolicy
): WhatIfResult {
  const currentSgpa = calculateSgpa(originalSubjects, policy);
  const simulatedSgpa = calculateSgpa(simulatedSubjects, policy);

  const sgpaDelta =
    currentSgpa.sgpa !== null && simulatedSgpa.sgpa !== null
      ? simulatedSgpa.sgpa - currentSgpa.sgpa
      : null;

  const existingMatch = allSemesters.find((s) => s.id === targetSemesterId);

  const buildReplacedSemesters = (subjects: Subject[]): SemesterRecord[] => {
    if (existingMatch) {
      return allSemesters.map((s) =>
        s.id === targetSemesterId ? { ...s, entryMode: 'detailed', subjects } : s
      );
    }
    return allSemesters;
  };

  const currentCgpaResult = calculateCgpa(buildReplacedSemesters(originalSubjects), policy);
  const simulatedCgpaResult = calculateCgpa(buildReplacedSemesters(simulatedSubjects), policy);

  const currentCgpa = existingMatch ? currentCgpaResult.cgpa : null;
  const simulatedCgpa = existingMatch ? simulatedCgpaResult.cgpa : null;
  const cgpaDelta =
    currentCgpa !== null && simulatedCgpa !== null ? simulatedCgpa - currentCgpa : null;

  const totalApplicableCgpaCredits = currentCgpaResult.totalApplicableCredits;
  const semApplicableCredits = currentSgpa.applicableCredits;

  const impacts: SubjectImpactRow[] = originalSubjects.map((orig, idx) => {
    const sim = simulatedSubjects.find((s) => s.id === orig.id) ?? orig;
    const origRes = currentSgpa.subjectResults[idx];
    const simRes =
      simulatedSgpa.subjectResults.find((r) => r.subject.id === orig.id) ??
      calculateSubjectContribution(sim, policy);

    const pointDiff =
      origRes.includedInGpa &&
      simRes.includedInGpa &&
      origRes.resolvedGradePoint !== null &&
      simRes.resolvedGradePoint !== null
        ? simRes.weightedPoints - origRes.weightedPoints
        : simRes.weightedPoints - origRes.weightedPoints;

    const subjectSgpaDelta =
      semApplicableCredits > 0 ? pointDiff / semApplicableCredits : 0;
    const subjectCgpaDelta =
      existingMatch && totalApplicableCgpaCredits > 0
        ? pointDiff / totalApplicableCgpaCredits
        : 0;

    const maxGainPoints =
      origRes.includedInGpa && origRes.resolvedGradePoint !== null
        ? Math.max(0, (policy.maxGradePoint - origRes.resolvedGradePoint) * orig.credits)
        : 0;

    const maxPotentialSgpaGain =
      semApplicableCredits > 0 ? maxGainPoints / semApplicableCredits : 0;
    const maxPotentialCgpaGain =
      existingMatch && totalApplicableCgpaCredits > 0
        ? maxGainPoints / totalApplicableCgpaCredits
        : 0;

    const isModified =
      orig.gradeMode !== sim.gradeMode ||
      orig.letterGrade !== sim.letterGrade ||
      orig.numericGrade !== sim.numericGrade ||
      orig.credits !== sim.credits ||
      orig.type !== sim.type;

    return {
      subjectId: orig.id,
      name: orig.name.trim() || orig.code?.trim() || `Subject ${idx + 1}`,
      code: orig.code,
      credits: orig.credits,
      currentPoint: origRes.resolvedGradePoint,
      simulatedPoint: simRes.resolvedGradePoint,
      currentLetter: origRes.resolvedLetter,
      simulatedLetter: simRes.resolvedLetter,
      sgpaDelta: subjectSgpaDelta,
      cgpaDelta: subjectCgpaDelta,
      maxPotentialSgpaGain,
      maxPotentialCgpaGain,
      isModified,
    };
  });

  // Identify highest-leverage subject by maximum potential SGPA gain (tie-break by credits)
  const candidates = impacts
    .filter((row) => row.maxPotentialSgpaGain > EPSILON)
    .sort(
      (a, b) =>
        b.maxPotentialSgpaGain - a.maxPotentialSgpaGain || b.credits - a.credits
    );

  return {
    currentSgpa,
    simulatedSgpa,
    sgpaDelta,
    currentCgpa,
    simulatedCgpa,
    cgpaDelta,
    impacts,
    highestLeverageSubjectId: candidates.length > 0 ? candidates[0].subjectId : null,
  };
}
