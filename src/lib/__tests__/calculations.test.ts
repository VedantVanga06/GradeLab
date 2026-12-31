import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateCgpa,
  calculateSgpa,
  calculateTargetSimulation,
  calculateWhatIf,
  formatScore,
} from '../calculations';
import { createEmptyState, POLICY_PRESETS, WORKED_TARGET_EXAMPLE } from '../constants';
import {
  exportRecordsAsCsv,
  exportRecordsAsJson,
  loadStateFromStorage,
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

    // Default policy: failed included as 0, audit/excluded/non-credit excluded
    const resIncludeFail = calculateSgpa(subjects, basePolicy);
    assert.equal(resIncludeFail.applicableCredits, 8);
    assert.equal(resIncludeFail.earnedCredits, 4);
    assertClose(resIncludeFail.sgpa, 36 / 8); // 4.50

    // Alternative policy: exclude failed subjects from GPA denominator
    const excludeFailPolicy: GradingPolicy = {
      ...basePolicy,
      failedPolicy: 'exclude_from_gpa',
    };
    const resExcludeFail = calculateSgpa(subjects, excludeFailPolicy);
    assert.equal(resExcludeFail.applicableCredits, 4);
    assertClose(resExcludeFail.sgpa, 9.0);
  });

  it('flags invalid credits, unknown letters, and grade points above maximum scale', () => {
    const subjects: Subject[] = [
      { id: '1', name: 'Neg Credit', credits: -3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
      { id: '2', name: 'Over Max', credits: 3, gradeMode: 'numeric', numericGrade: 11, type: 'regular' },
      { id: '3', name: 'Bad Letter', credits: 3, gradeMode: 'letter', letterGrade: 'ZZ', type: 'regular' },
    ];
    const result = calculateSgpa(subjects, basePolicy);
    assert.equal(result.hasErrors, true);
    assert.equal(result.errorMessages.length, 3);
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
          { id: 's1', name: 'A', credits: 10, gradeMode: 'letter', letterGrade: 'O', type: 'regular' }, // 100
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'sem-2',
        semesterNumber: 2,
        label: 'Semester 2',
        entryMode: 'detailed',
        subjects: [
          { id: 's2', name: 'B', credits: 30, gradeMode: 'letter', letterGrade: 'A', type: 'regular' }, // 240
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];
    const result = calculateCgpa(semesters, basePolicy);
    assert.equal(result.hasUnequalCredits, true);
    assert.equal(result.hasApproximateSemesters, false);
    assert.equal(result.totalApplicableCredits, 40);
    assertClose(result.totalWeightedPoints, 340);
    // Weighted CGPA is 8.50, NOT the naive average (10 + 8) / 2 = 9.00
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
          { id: 'a', name: 'Course 1', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' }, // 36
          { id: 'b', name: 'Course 2', credits: 3, gradeMode: 'letter', letterGrade: 'A', type: 'regular' }, // 24 -> 60/7
        ],
        manualSgpa: 8.0, // Should be ignored because entryMode is detailed with subjects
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
});

describe('Target CGPA Simulator', () => {
  it('passes the required worked example (100 credits @ 9.12 + 60 remaining -> target 9.30 = 9.60)', () => {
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
  });

  it('identifies mathematically impossible targets accurately', () => {
    const res = calculateTargetSimulation({
      currentCgpa: 7.5,
      completedCredits: 120,
      remainingSemesters: [{ semesterNumber: 7, credits: 20, plannedSgpa: 10 }],
      targetCgpa: 9.0,
      maxGradePoint: 10,
    });
    assert.equal(res.isValid, true);
    assert.equal(res.feasibility, 'impossible');
    assert.ok((res.requiredAverageSgpa as number) > 10);
    assertClose(res.maxAchievableCgpa, (900 + 200) / 140);
    assertClose(res.shortfallFromTarget, 9.0 - 1100 / 140);
  });

  it('rejects zero remaining credits and out-of-range inputs', () => {
    const zeroRem = calculateTargetSimulation({
      currentCgpa: 8.5,
      completedCredits: 100,
      remainingSemesters: [{ semesterNumber: 8, credits: 0, plannedSgpa: 9 }],
      targetCgpa: 8.8,
      maxGradePoint: 10,
    });
    assert.equal(zeroRem.isValid, false);
    assert.equal(zeroRem.feasibility, 'invalid');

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
      { id: 'c1', name: 'Algorithms', credits: 4, gradeMode: 'letter', letterGrade: 'B+', type: 'regular' }, // 7 * 4 = 28 (gap 12)
      { id: 'c2', name: 'Lab', credits: 2, gradeMode: 'letter', letterGrade: 'A', type: 'regular' }, // 8 * 2 = 16 (gap 4)
    ];
    const snapshot = structuredClone(originals);
    const simulated: Subject[] = [
      { ...originals[0], letterGrade: 'O' }, // +12 weighted points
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
  });
});

describe('Import Validation & LocalStorage Persistence', () => {
  it('validates exported JSON backups and rejects corrupted or invalid payloads', () => {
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

    // Reject malformed JSON
    const badSyntax = validateImportedJson('{not valid json');
    assert.equal(badSyntax.valid, false);

    // Reject missing semesters array
    const missingSemesters = validateImportedJson({ schemaVersion: 1 });
    assert.equal(missingSemesters.valid, false);

    // Reject negative credits in import
    const negCreditPayload = JSON.parse(json);
    negCreditPayload.semesters[0].subjects[0].credits = -5;
    const negResult = validateImportedJson(negCreditPayload);
    assert.equal(negResult.valid, false);

    // Reject duplicate grade letters in scale
    const dupScalePayload = JSON.parse(json);
    dupScalePayload.settings.policy.scale.push({
      id: 'dup',
      letter: 'O',
      points: 9,
      label: 'Dup',
      isPassing: true,
    });
    const dupResult = validateImportedJson(dupScalePayload);
    assert.equal(dupResult.valid, false);
  });

  it('persists state and safely recovers from corrupted LocalStorage', () => {
    const mem = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, v);
      },
    };

    const state = createEmptyState();
    state.settings.targetCgpa = 9.25;
    const saveRes = saveStateToStorage(state, fakeStorage);
    assert.equal(saveRes.ok, true);

    const loaded = loadStateFromStorage(fakeStorage);
    assert.equal(loaded.recoveredFromCorruption, false);
    assert.equal(loaded.state.settings.targetCgpa, 9.25);

    // Simulate corrupted storage
    mem.set('gradelab_state_v1', '{corrupted');
    const recovered = loadStateFromStorage(fakeStorage);
    assert.equal(recovered.recoveredFromCorruption, true);
    assert.equal(recovered.state.semesters.length, 0);
  });
});
