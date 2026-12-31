import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDemoState, POLICY_PRESETS } from '../constants';
import {
  calculateNextSemesterTargets,
  detectMergeConflict,
  generateAcademicAnalysis,
  optimizeSubjectGrades,
  reconstructPreviousAcademicState,
} from '../intelligence';
import {
  buildSemesterRecordFromParsed,
  parseResultText,
  parseSpreadsheetRows,
  sanitizeExtractedText,
} from '../resultParser';
import { GradingPolicy, Subject } from '../types';

const basePolicy: GradingPolicy = structuredClone(POLICY_PRESETS[0]);

function assertClose(actual: number | null, expected: number, tolerance = 1e-4) {
  assert.notEqual(actual, null, `Expected ${expected}, got null`);
  assert.ok(
    Math.abs((actual as number) - expected) <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

describe('Universal Result Parser & Security Sanitization', () => {
  it('strips malicious HTML, scripts, and control characters from untrusted document text', () => {
    const dirty = 'Semester 5\n<script>alert("xss")</script><b>CS301</b>\u0000 Machine Learning 4 A+ 9\nSGPA: 9.00';
    const clean = sanitizeExtractedText(dirty);
    assert.ok(!clean.includes('<script'));
    assert.ok(!clean.includes('alert('));
    assert.ok(!clean.includes('\u0000'));
  });

  it('parses university portal text, verifies SGPA independently, and reconstructs prior CGPA', () => {
    const portalText = `
Example Institute of Technology
Program: B.Tech Computer Science & Engineering
Semester 5 Examination Result - Monsoon 2026

CS301  Machine Learning             4  A+  9
CS302  Compiler Design              4  A   8
CS303  Computer Networks            4  A+  9
CS304  Software Engineering         3  A   8
CS321  Elective I: Cloud Systems    3  A   8
CS301L ML & Systems Lab             2  O   10
HU301  Professional Ethics (Audit)  2  P   4

SGPA: 8.60
Earned Credits: 20
Total Credits: 104
CGPA: 9.13
    `;
    const doc = parseResultText(portalText, 'btech-sem5.txt', 'text', basePolicy);
    assert.equal(doc.semesterNumber.value, 5);
    assert.equal(doc.subjects.length, 7);
    assert.equal(doc.reportedSgpa.value, 8.6);
    assert.equal(doc.reportedCgpa.value, 9.13);
    assert.equal(doc.calculatedApplicableCredits, 20);
    assertClose(doc.calculatedSgpa, 8.6);
    assert.equal(doc.sgpaVerification.status, 'verified');
    assert.equal(doc.reconstruction.canReconstruct, true);
    assert.equal(doc.reconstruction.previousCredits, 84);
    assertClose(doc.reconstruction.previousCgpa, (104 * 9.13 - 172) / 84, 0.01);

    const rec = buildSemesterRecordFromParsed(doc);
    assert.equal(rec.entryMode, 'detailed');
    assert.equal(rec.subjects.length, 7);
    assert.equal(rec.semesterNumber, 5);
  });

  it('flags SGPA mismatches honestly and handles spreadsheets safely', () => {
    const rows = [
      ['University: Test Tech University'],
      ['Semester: 3'],
      ['SGPA: 9.50'],
      ['Code', 'Subject Name', 'Credits', 'Internal', 'External', 'Total', 'Grade', 'Type'],
      ['CS201', 'Algorithms', '4', '30', '48', '78', 'A', 'regular'],
      ['CS202', 'DBMS', '4', '35', '50', '85', 'A+', 'regular'],
    ];
    const doc = parseSpreadsheetRows(rows, 'sem3.xlsx', basePolicy);
    assert.equal(doc.subjects.length, 2);
    assertClose(doc.calculatedSgpa, 8.5);
    assert.equal(doc.sgpaVerification.status, 'mismatch');
  });

  it('handles empty, corrupted, and ambiguous inputs gracefully without throwing', () => {
    const empty = parseResultText('', 'empty.txt', 'text', basePolicy);
    assert.equal(empty.subjects.length, 0);
    assert.ok(empty.warnings.length > 0);

    const unknown = parseResultText('CS101 Mystery Course 4 ZZZ\nSGPA: 9.0', 'bad.txt', 'text', basePolicy);
    assert.ok(unknown.subjects.length === 0 || unknown.subjects.every((s) => s.confidence === 'low'));
  });
});

describe('Previous Academic Reconstruction & Conflict Detection', () => {
  it('computes exact prior cumulative CGPA and rounding uncertainty band', () => {
    const res = reconstructPreviousAcademicState({
      currentSemesterCredits: 20,
      currentSemesterSgpa: 8.6,
      exactCurrentWeightedPoints: 172,
      totalCreditsAfter: 104,
      reportedCgpaAfter: 9.13,
      maxGradePoint: 10,
    });
    assert.equal(res.canReconstruct, true);
    assert.equal(res.previousCredits, 84);
    assert.ok(res.uncertaintyRange !== undefined);
    assert.ok(res.uncertaintyRange!.minCgpa <= res.previousCgpa);
    assert.ok(res.uncertaintyRange!.maxCgpa >= res.previousCgpa);
  });

  it('rejects impossible reconstructions and Semester 1 cleanly', () => {
    const sem1 = reconstructPreviousAcademicState({
      currentSemesterCredits: 20,
      currentSemesterSgpa: 9.0,
      totalCreditsAfter: 20,
      reportedCgpaAfter: 9.0,
    });
    assert.equal(sem1.canReconstruct, false);

    const impossible = reconstructPreviousAcademicState({
      currentSemesterCredits: 20,
      currentSemesterSgpa: 2.0,
      totalCreditsAfter: 40,
      reportedCgpaAfter: 9.5,
      maxGradePoint: 10,
    });
    assert.equal(impossible.canReconstruct, false);
  });

  it('detects duplicate semester merge conflicts', () => {
    const demo = createDemoState('dark');
    const incoming = {
      ...demo.semesters[0],
      id: 'new-sem-1',
      manualSgpa: 9.0,
    };
    const conflict = detectMergeConflict(demo.semesters, incoming, demo.settings.policy);
    assert.notEqual(conflict, null);
    assert.equal(conflict?.existingSemester.semesterNumber, 1);
  });
});

describe('Intelligent Academic Analysis', () => {
  it('produces grounded grade distributions, trends, and leverage insights for demo data', () => {
    const demo = createDemoState('dark');
    const report = generateAcademicAnalysis(demo.semesters, demo.settings.policy);
    assertClose(report.cgpa, 949.2 / 104);
    assertClose(report.latestSgpa, 8.6);
    assert.ok(report.gradeDistribution.length > 0);
    assert.ok(report.highLeverageSubjects.length > 0);
    assert.ok(report.insights.length >= 2);
    assert.equal(report.failedSubjects.length, 0);
  });
});

describe('Next Semester Targets & Subject Grade Planner', () => {
  it('calculates maintain, +0.05, +0.10, milestone, placement, and impossible targets accurately', () => {
    const res = calculateNextSemesterTargets({
      currentCgpa: 9.13,
      completedCredits: 104,
      exactExistingWeightedPoints: 949.2,
      nextSemesterCredits: 20,
      maxGradePoint: 10,
      placementThreshold: 7.5,
      customTargetCgpa: 9.5,
    });
    assert.equal(res.isValid, true);
    const byId = new Map(res.targets.map((t) => [t.id, t]));
    assertClose(byId.get('maintain')!.requiredSgpa, 949.2 / 104, 0.01);
    assert.equal(byId.get('placement')!.status, 'already_met');
    assert.equal(byId.get('custom')!.status, 'impossible');
    assertClose(res.maxAchievableCgpa, (949.2 + 200) / 124);
  });

  it('finds attainable grade combinations honoring locked subjects and flags unattainable targets', () => {
    const subjects: Subject[] = [
      { id: 's1', name: 'ML', credits: 4, gradeMode: 'letter', letterGrade: 'A+', type: 'regular' },
      { id: 's2', name: 'Networks', credits: 4, gradeMode: 'letter', letterGrade: 'A', type: 'regular' },
      { id: 's3', name: 'Lab', credits: 2, gradeMode: 'letter', letterGrade: 'O', type: 'regular' },
    ];
    const ok = optimizeSubjectGrades(subjects, 9.0, basePolicy, ['s3']);
    assert.equal(ok.feasible, true);
    assert.ok(ok.options.length >= 1);
    for (const opt of ok.options) {
      assert.ok(opt.sgpa >= 9.0 - 1e-6);
      const locked = opt.assignments.find((a) => a.subjectId === 's3');
      assert.equal(locked?.letter, 'O');
      assert.equal(locked?.locked, true);
    }

    // Lock s1 at C (5) -> max attainable = (20 + 40 + 20) / 10 = 8.0 -> 9.0 impossible
    const badSubjects: Subject[] = [
      { ...subjects[0], letterGrade: 'C' },
      subjects[1],
      subjects[2],
    ];
    const infeasible = optimizeSubjectGrades(badSubjects, 9.0, basePolicy, ['s1']);
    assert.equal(infeasible.feasible, false);
    assertClose(infeasible.maxAttainableSgpa, 8.0);
  });
});
