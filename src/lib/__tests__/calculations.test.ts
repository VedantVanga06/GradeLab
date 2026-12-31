import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateCgpa,
  calculateSgpa,
  calculateTargetSimulation,
  calculateWhatIf,
  formatScore,
} from '../calculations';
import {
  createDemoState,
  createEmptyState,
  DEMO_REMAINING_SEMESTERS,
  DEMO_SESSION_KEY,
  DEMO_TARGET_CGPA,
  POLICY_PRESETS,
  STORAGE_KEY,
  WORKED_TARGET_EXAMPLE,
} from '../constants';
import {
  clearDemoStateFromSession,
  exportRecordsAsCsv,
  exportRecordsAsJson,
  loadDemoStateFromSession,
  loadStateFromStorage,
  saveDemoStateToSession,
  saveStateToStorage,
  validateImportedJson,
} from '../storage';
import { GradingPolicy, SemesterRecord, Subject } from '../types';

const basePolicy: GradingPolicy = structuredClone(POLICY_PRESETS[0]);

function assertClose(actual: number | null, expected: number, tolerance = 1e-6) {
  assert.notEqual(actual, null, `Expected ${expected}, got null`);
  assert.ok(
    Math.abs((actual as number) - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

describe('SGPA Calculator', () => {
  it('computes exact credit-weighted SGPA for mixed letter and numeric grades', () => {
    const subjects: Subject[] = [
      { id: '1', name: 'Maths', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'regular' }, // 40
      { id: '2', name: 'DSA', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' }, // 36
      { id: '3', name: 'Physics', credits: 3, gradeMode: 'numeric', numericGrade: 8.5, type: 'regular' }, // 25.5
      { id: '4', name: 'Lab', credits: 2, gradeMode: 'letter', letterGrade: 'A', type: 'regular' }, // 16
    ];
    const result = calculateSgpa(subjects, basePolicy);
    assert.equal(result.hasErrors, false);
    assert.equal(result.applicableCredits, 13);
    assertClose(result.totalWeightedPoints, 117.5);
    assertClose(result.sgpa, 117.5 / 13);
    assert.equal(result.earnedCredits, 13);
  });

  it('handles zero-credit and empty subject lists without dividing by zero', () => {
    const empty = calculateSgpa([], basePolicy);
    assert.equal(empty.sgpa, null);
    assert.equal(empty.applicableCredits, 0);

    const zeroOnly = calculateSgpa(
      [
        { id: 'z1', name: 'Orientation', credits: 0, gradeMode: 'letter', letterGrade: 'P', type: 'non-credit' },
        { id: 'z2', name: 'Seminar', credits: 0, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
      ],
      basePolicy
    );
    assert.equal(zeroOnly.sgpa, null);
    assert.equal(zeroOnly.applicableCredits, 0);
    assert.ok(zeroOnly.warnings.length > 0);
  });

  it('respects failed, audit, non-credit, and excluded subject policies', () => {
    const subjects: Subject[] = [
      { id: '1', name: 'Core', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' }, // 36
      { id: '2', name: 'Failed Course', credits: 4, gradeMode: 'letter', letterGrade: 'F', type: 'regular' }, // 0
      { id: '3', name: 'Audit Ethics', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'audit' },
      { id: '4', name: 'Excluded Elective', credits: 3, gradeMode: 'letter', letterGrade: 'P', type: 'excluded' },
      { id: '5', name: 'Non-credit Sports', credits: 1, gradeMode: 'letter', letterGrade: 'O', type: 'non-credit' },
    ];

    const resIncludeFail = calculateSgpa(subjects, basePolicy);
    assert.equal(resIncludeFail.applicableCredits, 8);
    assert.equal(resIncludeFail.earnedCredits, 4);
    assertClose(resIncludeFail.sgpa, 36 / 8);

    const excludeFailPolicy: GradingPolicy = {
      ...basePolicy,
      failedPolicy: 'exclude_from_gpa',
    };
    const resExcludeFail = calculateSgpa(subjects, excludeFailPolicy);
    assert.equal(resExcludeFail.applicableCredits, 4);
    assertClose(resExcludeFail.sgpa, 9.0);
  });

  it('flags invalid credits, NaN, unknown letters, and grade points above maximum scale', () => {
    const subjects: Subject[] = [
      { id: '1', name: 'Neg Credit', credits: -3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
      { id: '2', name: 'Over Max', credits: 3, gradeMode: 'numeric', numericGrade: 11, type: 'regular' },
      { id: '3', name: 'Bad Letter', credits: 3, gradeMode: 'letter', letterGrade: 'ZZ', type: 'regular' },
      { id: '4', name: 'Blank Credits', credits: Number.NaN, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
    ];
    const result = calculateSgpa(subjects, basePolicy);
    assert.equal(result.hasErrors, true);
    assert.equal(result.errorMessages.length, 4);
    assert.equal(result.sgpa, null);
  });
});

describe('CGPA Calculator', () => {
  it('computes strict credit-weighted CGPA across unequal semester credits', () => {
    const semesters: SemesterRecord[] = [
      {
        id: 'sem-1',
        semesterNumber: 1,
        label: 'Semester 1',
        entryMode: 'detailed',
        subjects: [
          { id: 's1', name: 'A', credits: 10, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'sem-2',
        semesterNumber: 2,
        label: 'Semester 2',
        entryMode: 'detailed',
        subjects: [
          { id: 's2', name: 'B', credits: 30, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const result = calculateCgpa(semesters, basePolicy);
    assert.equal(result.hasUnequalCredits, true);
    assert.equal(result.hasApproximateSemesters, false);
    assert.equal(result.totalApplicableCredits, 40);
    assertClose(result.totalWeightedPoints, 340);
    assertClose(result.cgpa, 8.5);
    assertClose(result.naiveAverageSgpa, 9.0);
  });

  it('prefers exact subject records and flags manually entered rounded SGPAs as approximate', () => {
    const semesters: SemesterRecord[] = [
      {
        id: 'sem-1',
        semesterNumber: 1,
        label: 'Semester 1',
        entryMode: 'detailed',
        subjects: [
          { id: 'a', name: 'Course 1', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
          { id: 'b', name: 'Course 2', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
        ],
        manualSgpa: 8.0,
        manualCredits: 20,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'sem-2',
        semesterNumber: 2,
        label: 'Semester 2',
        entryMode: 'summary',
        subjects: [],
        manualSgpa: 9.25,
        manualCredits: 20,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const result = calculateCgpa(semesters, basePolicy);
    assert.equal(result.hasApproximateSemesters, true);
    assert.deepEqual(result.approximateSemesterNumbers, [2]);
    assert.equal(result.totalApplicableCredits, 27);
    assertClose(result.totalWeightedPoints, 60 + 20 * 9.25);
    assertClose(result.cgpa, (60 + 185) / 27);
  });

  it('prevents double-counting duplicate semester numbers and prefers detailed records', () => {
    const semesters: SemesterRecord[] = [
      {
        id: 'dup-summary',
        semesterNumber: 1,
        label: 'Semester 1 (Summary)',
        entryMode: 'summary',
        subjects: [],
        manualCredits: 20,
        manualSgpa: 8.0,
        updatedAt: '2026-02-01T00:00:00.000Z',
      },
      {
        id: 'dup-detailed',
        semesterNumber: 1,
        label: 'Semester 1 (Detailed)',
        entryMode: 'detailed',
        subjects: [
          { id: 's1', name: 'Math', credits: 20, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const result = calculateCgpa(semesters, basePolicy);
    assert.deepEqual(result.duplicateSemesterNumbers, [1]);
    assert.equal(result.includedSemesterCount, 1);
    assert.equal(result.totalApplicableCredits, 20);
    assertClose(result.cgpa, 9.0);
    assert.equal(result.semesterSummaries.filter((s) => s.skippedDuplicate).length, 1);
  });

  it('combines a cumulative baseline with later detailed semesters accurately', () => {
    const semesters: SemesterRecord[] = [
      {
        id: 'baseline-prior',
        semesterNumber: 0,
        label: 'Prior Semesters',
        entryMode: 'summary',
        isCumulativeBaseline: true,
        subjects: [],
        manualCredits: 80,
        manualSgpa: 8.5, // 680
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'sem-5',
        semesterNumber: 5,
        label: 'Semester 5',
        entryMode: 'detailed',
        subjects: [
          { id: 's5', name: 'Capstone', credits: 20, gradeMode: 'letter', letterGrade: 'O', type: 'regular' }, // 200
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const result = calculateCgpa(semesters, basePolicy);
    assert.equal(result.hasApproximateSemesters, true);
    assert.equal(result.totalApplicableCredits, 100);
    assertClose(result.cgpa, 880 / 100);
  });
});

describe('Interactive Demo Dataset Accuracy', () => {
  it('computes exact values dynamically for the fictional B.Tech student', () => {
    const demo = createDemoState('dark');
    const cgpaRes = calculateCgpa(demo.semesters, demo.settings.policy);

    assert.equal(demo.semesters.length, 5);
    assert.equal(cgpaRes.totalApplicableCredits, 104); // 20 + 22 + 21 + 21 + 20
    assert.equal(cgpaRes.totalEarnedCredits, 104);
    assert.equal(cgpaRes.hasApproximateSemesters, true);
    assert.deepEqual(cgpaRes.approximateSemesterNumbers, [2, 3, 4]);

    // Verify each semester SGPA dynamically
    const bySem = new Map(cgpaRes.semesterSummaries.map((s) => [s.semesterNumber, s]));
    assertClose(bySem.get(1)!.sgpa, 9.2);
    assertClose(bySem.get(2)!.sgpa, 9.4);
    assertClose(bySem.get(3)!.sgpa, 9.1);
    assertClose(bySem.get(4)!.sgpa, 9.3);
    assertClose(bySem.get(5)!.sgpa, 8.6);
    assert.equal(bySem.get(1)!.isApproximate, false);
    assert.equal(bySem.get(5)!.isApproximate, false);

    // 184 + 206.8 + 191.1 + 195.3 + 172 = 949.2
    assertClose(cgpaRes.totalWeightedPoints, 949.2);
    assertClose(cgpaRes.cgpa, 949.2 / 104);
    assert.equal(formatScore(cgpaRes.cgpa, 2), '9.13');

    // Target 9.30 across remaining 20 + 20 + 16 = 56 credits (160 total)
    const sim = calculateTargetSimulation({
      currentCgpa: cgpaRes.cgpa!,
      completedCredits: cgpaRes.totalApplicableCredits,
      remainingSemesters: DEMO_REMAINING_SEMESTERS,
      targetCgpa: DEMO_TARGET_CGPA,
      maxGradePoint: 10,
    });
    assert.equal(sim.isValid, true);
    assert.equal(sim.feasibility, 'achievable');
    assert.equal(sim.remainingCredits, 56);
    assert.equal(sim.totalProjectedCredits, 160);
    assertClose(sim.requiredAverageSgpa, (9.3 * 160 - 949.2) / 56);
    assert.equal(formatScore(sim.requiredAverageSgpa, 2), '9.62');
    assertClose(sim.maxAchievableCgpa, (949.2 + 560) / 160);
    assert.equal(formatScore(sim.maxAchievableCgpa, 2), '9.43');
  });
});

describe('Target CGPA Simulator', () => {
  it('passes the worked example (100 credits @ 9.12 + 60 remaining -> target 9.30 = 9.60)', () => {
    const res = calculateTargetSimulation({
      currentCgpa: WORKED_TARGET_EXAMPLE.currentCgpa,
      completedCredits: WORKED_TARGET_EXAMPLE.completedCredits,
      remainingSemesters: WORKED_TARGET_EXAMPLE.remainingSemesters,
      targetCgpa: WORKED_TARGET_EXAMPLE.targetCgpa,
      maxGradePoint: WORKED_TARGET_EXAMPLE.maxGradePoint,
    });
    assert.equal(res.isValid, true);
    assert.equal(res.feasibility, 'achievable');
    assert.equal(res.remainingCredits, 60);
    assert.equal(res.totalProjectedCredits, 160);
    assertClose(res.existingWeightedPoints, 912);
    assertClose(res.requiredAverageSgpa, 9.6);
    assert.equal(formatScore(res.requiredAverageSgpa, 2), '9.60');
    assertClose(res.plannedFinalCgpa, 9.3);
    assertClose(res.differenceFromTarget, 0);
    assert.ok(res.scenarios.conservative.averageSgpa < res.scenarios.balanced.averageSgpa);
    assert.ok(res.scenarios.balanced.averageSgpa < res.scenarios.ambitious.averageSgpa);
  });

  it('identifies mathematically impossible, exact maximum, and already achieved targets', () => {
    const impossible = calculateTargetSimulation({
      currentCgpa: 7.5,
      completedCredits: 120,
      remainingSemesters: [{ semesterNumber: 7, credits: 20, plannedSgpa: 10 }],
      targetCgpa: 9.0,
      maxGradePoint: 10,
    });
    assert.equal(impossible.feasibility, 'impossible');
    assertClose(impossible.maxAchievableCgpa, 1100 / 140);
    assertClose(impossible.shortfallFromTarget, 9.0 - 1100 / 140);

    const exactMax = calculateTargetSimulation({
      currentCgpa: 8.0,
      completedCredits: 100,
      remainingSemesters: [{ semesterNumber: 6, credits: 25, plannedSgpa: 10 }],
      targetCgpa: 1050 / 125,
      maxGradePoint: 10,
    });
    assert.equal(exactMax.feasibility, 'exact_maximum');

    const alreadyAchieved = calculateTargetSimulation({
      currentCgpa: 9.5,
      completedCredits: 100,
      remainingSemesters: [{ semesterNumber: 8, credits: 20, plannedSgpa: 0 }],
      targetCgpa: 7.0,
      maxGradePoint: 10,
    });
    assert.equal(alreadyAchieved.feasibility, 'already_achieved');
  });

  it('handles completed degrees (0 remaining credits) and rejects invalid inputs', () => {
    const completed = calculateTargetSimulation({
      currentCgpa: 8.75,
      completedCredits: 160,
      remainingSemesters: [],
      targetCgpa: 9.0,
      maxGradePoint: 10,
    });
    assert.equal(completed.isValid, true);
    assert.equal(completed.feasibility, 'completed');
    assertClose(completed.plannedFinalCgpa, 8.75);
    assertClose(completed.maxAchievableCgpa, 8.75);
    assertClose(completed.differenceFromTarget, -0.25);

    const noCreditsAtAll = calculateTargetSimulation({
      currentCgpa: 0,
      completedCredits: 0,
      remainingSemesters: [{ semesterNumber: 1, credits: 0, plannedSgpa: 9 }],
      targetCgpa: 8.5,
      maxGradePoint: 10,
    });
    assert.equal(noCreditsAtAll.isValid, false);

    const badTarget = calculateTargetSimulation({
      currentCgpa: 8.5,
      completedCredits: 100,
      remainingSemesters: [{ semesterNumber: 8, credits: 20, plannedSgpa: 9 }],
      targetCgpa: 10.5,
      maxGradePoint: 10,
    });
    assert.equal(badTarget.isValid, false);
  });
});

describe('What-if Grade Analysis', () => {
  it('simulates hypothetical modifications without mutating actual records and finds top leverage subject', () => {
    const originals: Subject[] = [
      { id: 'c1', name: 'Algorithms', credits: 4, gradeMode: 'letter', letterGrade: 'B+', type: 'regular' },
      { id: 'c2', name: 'Lab', credits: 2, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
    ];
    const snapshot = structuredClone(originals);
    const simulated: Subject[] = [
      { ...originals[0], letterGrade: 'O' },
      { ...originals[1] },
    ];
    const semesters: SemesterRecord[] = [
      {
        id: 'sem-1',
        semesterNumber: 1,
        label: 'Semester 1',
        entryMode: 'detailed',
        subjects: originals,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const res = calculateWhatIf(semesters, 'sem-1', originals, simulated, basePolicy);
    assert.deepEqual(originals, snapshot, 'Original subjects must not be mutated');
    assert.equal(res.highestLeverageSubjectId, 'c1');
    assertClose(res.currentSgpa.sgpa, 44 / 6);
    assertClose(res.simulatedSgpa.sgpa, 56 / 6);
    assertClose(res.sgpaDelta, 2.0);
    assertClose(res.cgpaDelta, 2.0);
    assertClose(res.impacts[0].creditSharePct, (4 / 6) * 100);
    assert.equal(res.impacts[0].isHighCredit, true);
  });

  it('computes exact leave-one-out delta even when subject type changes GPA denominator', () => {
    const originals: Subject[] = [
      { id: 'c1', name: 'Core', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' }, // 32/4 = 8.0
      { id: 'c2', name: 'Audit Elective', credits: 4, gradeMode: 'letter', letterGrade: 'O', type: 'audit' },
    ];
    const simulated: Subject[] = [
      originals[0],
      { ...originals[1], type: 'regular' }, // 72/8 = 9.0 -> delta is +1.0, NOT +10.0!
    ];
    const semesters: SemesterRecord[] = [
      {
        id: 'sem-1',
        semesterNumber: 1,
        label: 'Semester 1',
        entryMode: 'detailed',
        subjects: originals,
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const res = calculateWhatIf(semesters, 'sem-1', originals, simulated, basePolicy);
    assertClose(res.sgpaDelta, 1.0);
    assertClose(res.impacts[1].sgpaDelta, 1.0);
  });
});

describe('Import Validation, Persistence & Demo Isolation', () => {
  it('validates exported JSON backups, preserves V1.0 compatibility, and rejects invalid payloads', () => {
    const state = createEmptyState();
    state.semesters = [
      {
        id: 'sem-1',
        semesterNumber: 1,
        label: 'Semester 1',
        entryMode: 'detailed',
        subjects: [
          { id: 's1', name: 'Signals, Systems & "Noise"', code: 'EC201', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    const json = exportRecordsAsJson(state);
    const validResult = validateImportedJson(json);
    assert.equal(validResult.valid, true);
    assert.equal(validResult.data?.semesters.length, 1);

    // Ensure CSV properly escapes commas and quotes
    const csv = exportRecordsAsCsv(state);
    assert.ok(csv.includes('"Signals, Systems & ""Noise"""'));

    // Accept cumulative baseline with semesterNumber 0
    const withBaseline = JSON.parse(json);
    withBaseline.semesters.push({
      id: 'baseline-prior',
      semesterNumber: 0,
      label: 'Prior',
      entryMode: 'summary',
      isCumulativeBaseline: true,
      subjects: [],
      manualCredits: 80,
      manualSgpa: 8.4,
    });
    assert.equal(validateImportedJson(withBaseline).valid, true);

    // Reject semesterNumber 0 without isCumulativeBaseline flag
    const badZero = JSON.parse(json);
    badZero.semesters.push({
      id: 'bad-zero',
      semesterNumber: 0,
      label: 'Invalid',
      entryMode: 'summary',
      subjects: [],
      manualCredits: 20,
      manualSgpa: 8.4,
    });
    assert.equal(validateImportedJson(badZero).valid, false);

    // Reject malformed JSON, missing semesters, negative credits, duplicate scale letters
    assert.equal(validateImportedJson('{not valid json').valid, false);
    assert.equal(validateImportedJson({ schemaVersion: 1 }).valid, false);

    const negCreditPayload = JSON.parse(json);
    negCreditPayload.semesters[0].subjects[0].credits = -5;
    assert.equal(validateImportedJson(negCreditPayload).valid, false);

    const dupScalePayload = JSON.parse(json);
    dupScalePayload.settings.policy.scale.push({
      id: 'dup',
      letter: 'O',
      points: 9,
      label: 'Dup',
      isPassing: true,
    });
    assert.equal(validateImportedJson(dupScalePayload).valid, false);
  });

  it('persists real records in localStorage and keeps demo session completely isolated', () => {
    const localMem = new Map<string, string>();
    const sessionMem = new Map<string, string>();

    const fakeLocal = {
      getItem: (k: string) => localMem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        localMem.set(k, v);
      },
    };
    const fakeSession = {
      getItem: (k: string) => sessionMem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        sessionMem.set(k, v);
      },
      removeItem: (k: string) => {
        sessionMem.delete(k);
      },
    };

    // Save real user state
    const realState = createEmptyState();
    realState.settings.targetCgpa = 8.95;
    assert.equal(saveStateToStorage(realState, fakeLocal).ok, true);
    const realSnapshot = localMem.get(STORAGE_KEY);

    // Save and mutate isolated demo state
    const demoState = createDemoState('dark');
    demoState.settings.targetCgpa = 9.75;
    saveDemoStateToSession(demoState, fakeSession);

    assert.equal(localMem.get(STORAGE_KEY), realSnapshot, 'Demo mode must never modify localStorage');
    assert.ok(sessionMem.has(DEMO_SESSION_KEY));

    const loadedDemo = loadDemoStateFromSession(fakeSession);
    assert.equal(loadedDemo?.isSampleData, true);
    assert.equal(loadedDemo?.settings.targetCgpa, 9.75);

    // Exit demo clears sessionStorage while preserving localStorage
    clearDemoStateFromSession(fakeSession);
    assert.equal(sessionMem.has(DEMO_SESSION_KEY), false);

    const loadedReal = loadStateFromStorage(fakeLocal);
    assert.equal(loadedReal.state.settings.targetCgpa, 8.95);
    assert.equal(loadedReal.state.isSampleData, false);

    // Simulate corrupted localStorage recovery
    localMem.set(STORAGE_KEY, '{corrupted');
    const recovered = loadStateFromStorage(fakeLocal);
    assert.equal(recovered.recoveredFromCorruption, true);
    assert.equal(recovered.state.semesters.length, 0);
  });
});
