import { calculateCgpa, calculateSgpa, formatScore } from './calculations';
import {
  createDefaultSettings,
  createEmptyState,
  createInitialDraftSgpa,
  DEMO_SESSION_KEY,
  STORAGE_KEY,
} from './constants';
import {
  GradeLabState,
  GradeScaleEntry,
  ImportValidationResult,
  SCHEMA_VERSION,
  SemesterRecord,
  Subject,
  SubjectType,
} from './types';

const VALID_SUBJECT_TYPES: SubjectType[] = ['regular', 'audit', 'non-credit', 'excluded'];

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function validateGradeScale(raw: unknown): { scale?: GradeScaleEntry[]; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return { errors: ['Grading scale must be a non-empty array.'] };
  }
  const scale: GradeScaleEntry[] = [];
  const seenLetters = new Set<string>();
  raw.forEach((item, idx) => {
    if (!isPlainObject(item)) {
      errors.push(`Grade scale entry ${idx + 1} is invalid.`);
      return;
    }
    const letter = typeof item.letter === 'string' ? item.letter.trim() : '';
    const points = item.points;
    if (!letter) {
      errors.push(`Grade scale entry ${idx + 1} is missing a letter code.`);
      return;
    }
    const upper = letter.toUpperCase();
    if (seenLetters.has(upper)) {
      errors.push(`Duplicate grade letter "${letter}" in grading scale.`);
      return;
    }
    seenLetters.add(upper);
    if (!isFiniteNumber(points) || points < 0 || points > 100) {
      errors.push(`Grade "${letter}" has an invalid point value.`);
      return;
    }
    scale.push({
      id: typeof item.id === 'string' && item.id ? item.id : `g-${idx + 1}`,
      letter,
      points,
      label: typeof item.label === 'string' ? item.label : letter,
      isPassing: typeof item.isPassing === 'boolean' ? item.isPassing : points > 0,
    });
  });
  return { scale: errors.length === 0 ? scale : undefined, errors };
}

function validateSubject(raw: unknown, prefix: string): { subject?: Subject; errors: string[] } {
  const errors: string[] = [];
  if (!isPlainObject(raw)) {
    return { errors: [`${prefix}: Subject must be an object.`] };
  }
  const credits = raw.credits;
  if (!isFiniteNumber(credits) || credits < 0 || credits > 60) {
    errors.push(`${prefix}: Invalid credit value.`);
  }
  const gradeMode = raw.gradeMode === 'numeric' ? 'numeric' : raw.gradeMode === 'letter' ? 'letter' : null;
  if (!gradeMode) {
    errors.push(`${prefix}: gradeMode must be "letter" or "numeric".`);
  }
  const type = VALID_SUBJECT_TYPES.includes(raw.type as SubjectType)
    ? (raw.type as SubjectType)
    : 'regular';

  if (gradeMode === 'numeric' && raw.numericGrade !== undefined && !isFiniteNumber(raw.numericGrade)) {
    errors.push(`${prefix}: numericGrade must be a number.`);
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    subject: {
      id: typeof raw.id === 'string' && raw.id ? raw.id : `sub-${Math.random().toString(36).slice(2, 8)}`,
      name: typeof raw.name === 'string' ? raw.name : '',
      code: typeof raw.code === 'string' ? raw.code : undefined,
      credits: credits as number,
      gradeMode: gradeMode!,
      letterGrade: typeof raw.letterGrade === 'string' ? raw.letterGrade : undefined,
      numericGrade: isFiniteNumber(raw.numericGrade) ? raw.numericGrade : undefined,
      type,
    },
    errors: [],
  };
}

function validateSemester(raw: unknown, idx: number): { semester?: SemesterRecord; errors: string[] } {
  const errors: string[] = [];
  const labelPrefix = `Semester item ${idx + 1}`;
  if (!isPlainObject(raw)) {
    return { errors: [`${labelPrefix} must be an object.`] };
  }
  const isCumulativeBaseline = Boolean(raw.isCumulativeBaseline);
  const minSemNum = isCumulativeBaseline ? 0 : 1;
  if (!isFiniteNumber(raw.semesterNumber) || raw.semesterNumber < minSemNum || raw.semesterNumber > 20) {
    errors.push(`${labelPrefix}: semesterNumber must be between ${minSemNum} and 20.`);
  }
  const entryMode = raw.entryMode === 'summary' ? 'summary' : raw.entryMode === 'detailed' ? 'detailed' : null;
  if (!entryMode) {
    errors.push(`${labelPrefix}: entryMode must be "detailed" or "summary".`);
  }

  const subjects: Subject[] = [];
  if (Array.isArray(raw.subjects)) {
    raw.subjects.forEach((s, sIdx) => {
      const res = validateSubject(s, `${labelPrefix}, subject ${sIdx + 1}`);
      if (res.errors.length > 0) {
        errors.push(...res.errors);
      } else if (res.subject) {
        subjects.push(res.subject);
      }
    });
  } else if (entryMode === 'detailed') {
    errors.push(`${labelPrefix}: subjects must be an array for detailed records.`);
  }

  if (entryMode === 'summary') {
    const maxManualCredits = isCumulativeBaseline ? 400 : 100;
    if (
      raw.manualCredits !== undefined &&
      (!isFiniteNumber(raw.manualCredits) || raw.manualCredits < 0 || raw.manualCredits > maxManualCredits)
    ) {
      errors.push(`${labelPrefix}: Invalid manualCredits value.`);
    }
    if (raw.manualSgpa !== undefined && (!isFiniteNumber(raw.manualSgpa) || raw.manualSgpa < 0 || raw.manualSgpa > 100)) {
      errors.push(`${labelPrefix}: Invalid manualSgpa value.`);
    }
  }

  if (errors.length > 0) {
    return { errors };
  }

  return {
    semester: {
      id: typeof raw.id === 'string' && raw.id ? raw.id : `sem-${raw.semesterNumber}-${idx}`,
      semesterNumber: Math.round(raw.semesterNumber as number),
      label:
        typeof raw.label === 'string' && raw.label.trim()
          ? raw.label.trim()
          : isCumulativeBaseline
          ? 'Prior Semesters (Baseline)'
          : `Semester ${Math.round(raw.semesterNumber as number)}`,
      academicTerm: typeof raw.academicTerm === 'string' ? raw.academicTerm : undefined,
      entryMode: entryMode!,
      subjects,
      manualSgpa: isFiniteNumber(raw.manualSgpa) ? raw.manualSgpa : undefined,
      manualCredits: isFiniteNumber(raw.manualCredits) ? raw.manualCredits : undefined,
      isCumulativeBaseline: isCumulativeBaseline || undefined,
      updatedAt:
        typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    },
    errors: [],
  };
}

/**
 * Validates an imported JSON payload (from string or parsed object) strictly
 * before allowing it to replace local academic records.
 */
export function validateImportedJson(input: string | unknown): ImportValidationResult {
  let parsed: unknown;
  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch {
      return {
        valid: false,
        errors: ['Invalid JSON syntax. Please select a valid GradeLab backup file.'],
        warnings: [],
      };
    }
  } else {
    parsed = input;
  }

  if (!isPlainObject(parsed)) {
    return {
      valid: false,
      errors: ['Backup root must be a JSON object.'],
      warnings: [],
    };
  }

  const errors: string[] = [];
  const warnings: string[] = [];

  if (parsed.schemaVersion !== undefined && !isFiniteNumber(parsed.schemaVersion)) {
    errors.push('schemaVersion must be a number.');
  } else if (isFiniteNumber(parsed.schemaVersion) && parsed.schemaVersion > SCHEMA_VERSION) {
    warnings.push(
      `Backup uses schema version ${parsed.schemaVersion} (app expects ${SCHEMA_VERSION}). Attempting best-effort import.`
    );
  }

  if (!Array.isArray(parsed.semesters)) {
    errors.push('Backup must include a "semesters" array.');
  }

  const semesters: SemesterRecord[] = [];
  const seenSemNumbers = new Set<number>();
  if (Array.isArray(parsed.semesters)) {
    parsed.semesters.forEach((sem, idx) => {
      const res = validateSemester(sem, idx);
      if (res.errors.length > 0) {
        errors.push(...res.errors);
      } else if (res.semester) {
        if (seenSemNumbers.has(res.semester.semesterNumber)) {
          warnings.push(
            `Duplicate Semester ${res.semester.semesterNumber} found; kept both entries.`
          );
        }
        seenSemNumbers.add(res.semester.semesterNumber);
        semesters.push(res.semester);
      }
    });
  }

  const defaultSettings = createDefaultSettings();
  let settings = defaultSettings;

  if (isPlainObject(parsed.settings)) {
    const rawSettings = parsed.settings;
    const theme =
      rawSettings.theme === 'light' || rawSettings.theme === 'dark' || rawSettings.theme === 'system'
        ? rawSettings.theme
        : defaultSettings.theme;
    const precision =
      rawSettings.decimalPrecision === 2 ||
      rawSettings.decimalPrecision === 3 ||
      rawSettings.decimalPrecision === 4
        ? rawSettings.decimalPrecision
        : defaultSettings.decimalPrecision;

    let policy = defaultSettings.policy;
    if (isPlainObject(rawSettings.policy)) {
      const rp = rawSettings.policy;
      const scaleCheck = validateGradeScale(rp.scale);
      if (scaleCheck.errors.length > 0) {
        errors.push(...scaleCheck.errors);
      }
      const maxGp = isFiniteNumber(rp.maxGradePoint) && rp.maxGradePoint > 0 && rp.maxGradePoint <= 100
        ? rp.maxGradePoint
        : defaultSettings.policy.maxGradePoint;
      policy = {
        presetId: typeof rp.presetId === 'string' ? rp.presetId : 'custom',
        name: typeof rp.name === 'string' ? rp.name : 'Imported Policy',
        description: typeof rp.description === 'string' ? rp.description : '',
        maxGradePoint: maxGp,
        failedPolicy: rp.failedPolicy === 'exclude_from_gpa' ? 'exclude_from_gpa' : 'include_zero',
        auditPolicy: rp.auditPolicy === 'include_in_gpa' ? 'include_in_gpa' : 'exclude_from_gpa',
        nonCreditPolicy: rp.nonCreditPolicy === 'include_in_gpa' ? 'include_in_gpa' : 'exclude_from_gpa',
        excludedPolicy: rp.excludedPolicy === 'include_in_gpa' ? 'include_in_gpa' : 'exclude_from_gpa',
        countFailedAsEarnedCredits: Boolean(rp.countFailedAsEarnedCredits),
        scale: scaleCheck.scale ?? defaultSettings.policy.scale,
      };
    }

    settings = {
      theme,
      decimalPrecision: precision,
      defaultSemesterCount:
        isFiniteNumber(rawSettings.defaultSemesterCount) &&
        rawSettings.defaultSemesterCount >= 1 &&
        rawSettings.defaultSemesterCount <= 12
          ? Math.round(rawSettings.defaultSemesterCount)
          : defaultSettings.defaultSemesterCount,
      targetCgpa:
        isFiniteNumber(rawSettings.targetCgpa) &&
        rawSettings.targetCgpa >= 0 &&
        rawSettings.targetCgpa <= policy.maxGradePoint
          ? rawSettings.targetCgpa
          : Math.min(defaultSettings.targetCgpa, policy.maxGradePoint),
      totalProgramCredits:
        isFiniteNumber(rawSettings.totalProgramCredits) &&
        rawSettings.totalProgramCredits >= 1 &&
        rawSettings.totalProgramCredits <= 400
          ? rawSettings.totalProgramCredits
          : defaultSettings.totalProgramCredits,
      policy,
    };
  } else if (parsed.settings !== undefined) {
    warnings.push('Settings object was invalid; using default preferences.');
  }

  let draftSgpa = createInitialDraftSgpa(semesters.length + 1);
  if (isPlainObject(parsed.draftSgpa) && Array.isArray(parsed.draftSgpa.subjects)) {
    const validDraftSubjects: Subject[] = [];
    parsed.draftSgpa.subjects.forEach((s, idx) => {
      const res = validateSubject(s, `Draft subject ${idx + 1}`);
      if (res.subject) {
        validDraftSubjects.push(res.subject);
      }
    });
    if (validDraftSubjects.length > 0) {
      draftSgpa = {
        semesterNumber: isFiniteNumber(parsed.draftSgpa.semesterNumber)
          ? Math.max(1, Math.round(parsed.draftSgpa.semesterNumber))
          : semesters.length + 1,
        label:
          typeof parsed.draftSgpa.label === 'string' && parsed.draftSgpa.label.trim()
            ? parsed.draftSgpa.label
            : `Semester ${semesters.length + 1}`,
        academicTerm:
          typeof parsed.draftSgpa.academicTerm === 'string' ? parsed.draftSgpa.academicTerm : '',
        subjects: validDraftSubjects,
      };
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors, warnings };
  }

  return {
    valid: true,
    errors: [],
    warnings,
    data: {
      schemaVersion: SCHEMA_VERSION,
      semesters: semesters.sort((a, b) => a.semesterNumber - b.semesterNumber),
      draftSgpa,
      settings,
      isSampleData: Boolean(parsed.isSampleData),
      lastUpdated: new Date().toISOString(),
    },
  };
}

export interface LoadStateResult {
  state: GradeLabState;
  recoveredFromCorruption: boolean;
  storageUnavailable: boolean;
  warning?: string;
}

export function loadStateFromStorage(storage?: Pick<Storage, 'getItem'>): LoadStateResult {
  let targetStorage = storage;
  if (!targetStorage) {
    if (typeof window === 'undefined') {
      return { state: createEmptyState(), recoveredFromCorruption: false, storageUnavailable: true };
    }
    try {
      targetStorage = window.localStorage;
    } catch {
      return {
        state: createEmptyState(),
        recoveredFromCorruption: false,
        storageUnavailable: true,
        warning: 'LocalStorage is unavailable in this browser context. Changes will not persist after reload.',
      };
    }
  }

  try {
    const raw = targetStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createEmptyState(), recoveredFromCorruption: false, storageUnavailable: false };
    }
    const validation = validateImportedJson(raw);
    if (!validation.valid || !validation.data) {
      return {
        state: createEmptyState(),
        recoveredFromCorruption: true,
        storageUnavailable: false,
        warning:
          'Saved local data appeared corrupted and could not be loaded. Started with a clean workspace.',
      };
    }
    return {
      state: validation.data,
      recoveredFromCorruption: false,
      storageUnavailable: false,
    };
  } catch {
    return {
      state: createEmptyState(),
      recoveredFromCorruption: true,
      storageUnavailable: false,
      warning: 'Could not read saved local data. Started with a clean workspace.',
    };
  }
}

export function saveStateToStorage(
  state: GradeLabState,
  storage?: Pick<Storage, 'setItem'>
): { ok: boolean; error?: string } {
  let targetStorage = storage;
  if (!targetStorage) {
    if (typeof window === 'undefined') {
      return { ok: false, error: 'Browser storage unavailable.' };
    }
    try {
      targetStorage = window.localStorage;
    } catch {
      return { ok: false, error: 'LocalStorage is blocked or unavailable.' };
    }
  }

  try {
    const payload: GradeLabState = {
      ...state,
      schemaVersion: SCHEMA_VERSION,
      lastUpdated: new Date().toISOString(),
    };
    targetStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Failed to save changes to LocalStorage (storage quota may be full).' };
  }
}

function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsAsCsv(state: GradeLabState): string {
  const precision = state.settings.decimalPrecision;
  const policy = state.settings.policy;
  const cgpaResult = calculateCgpa(state.semesters, policy);

  const header = [
    'Semester',
    'Term',
    'Entry Mode',
    'Subject Code',
    'Subject Name',
    'Type',
    'Credits',
    'Grade',
    'Grade Point',
    'Weighted Points',
    'Included In GPA',
    'Semester SGPA',
    'Cumulative CGPA',
  ];

  const rows: string[] = [header.join(',')];
  const sorted = [...state.semesters].sort((a, b) => a.semesterNumber - b.semesterNumber);

  for (const sem of sorted) {
    const summary = cgpaResult.semesterSummaries.find((s) => s.semesterId === sem.id);
    const sgpaStr = summary?.sgpa !== null && summary?.sgpa !== undefined ? formatScore(summary.sgpa, precision) : '';
    const cgpaStr = summary?.cumulativeCgpa !== null && summary?.cumulativeCgpa !== undefined ? formatScore(summary.cumulativeCgpa, precision) : '';

    if (sem.entryMode === 'detailed' && sem.subjects.length > 0) {
      const sgpaCalc = calculateSgpa(sem.subjects, policy);
      for (const sr of sgpaCalc.subjectResults) {
        rows.push(
          [
            sem.label,
            sem.academicTerm ?? '',
            'Detailed',
            sr.subject.code ?? '',
            sr.subject.name,
            sr.subject.type,
            sr.subject.credits,
            sr.resolvedLetter,
            sr.resolvedGradePoint ?? '',
            sr.includedInGpa ? formatScore(sr.weightedPoints, 2) : '0',
            sr.includedInGpa ? 'Yes' : 'No',
            sgpaStr,
            cgpaStr,
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    } else {
      rows.push(
        [
          sem.label,
          sem.academicTerm ?? '',
          'Summary (Approx)',
          '',
          'Manual Semester Summary',
          'regular',
          sem.manualCredits ?? 0,
          '',
          sem.manualSgpa ?? '',
          summary ? formatScore(summary.weightedPoints, 2) : '',
          'Yes',
          sgpaStr,
          cgpaStr,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
  }

  return rows.join('\n');
}

export function exportRecordsAsJson(state: GradeLabState): string {
  const payload = {
    application: 'GradeLab',
    exportedAt: new Date().toISOString(),
    ...state,
    schemaVersion: SCHEMA_VERSION,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Isolated demo session storage (sessionStorage only).
 * Real user records in localStorage are never read or overwritten by demo actions.
 */
export function loadDemoStateFromSession(
  storage?: Pick<Storage, 'getItem'>
): GradeLabState | null {
  let targetStorage = storage;
  if (!targetStorage) {
    if (typeof window === 'undefined') return null;
    try {
      targetStorage = window.sessionStorage;
    } catch {
      return null;
    }
  }
  try {
    const raw = targetStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const validation = validateImportedJson(raw);
    if (!validation.valid || !validation.data) return null;
    return { ...validation.data, isSampleData: true };
  } catch {
    return null;
  }
}

export function saveDemoStateToSession(
  state: GradeLabState,
  storage?: Pick<Storage, 'setItem'>
): void {
  let targetStorage = storage;
  if (!targetStorage) {
    if (typeof window === 'undefined') return;
    try {
      targetStorage = window.sessionStorage;
    } catch {
      return;
    }
  }
  try {
    targetStorage.setItem(
      DEMO_SESSION_KEY,
      JSON.stringify({ ...state, isSampleData: true, schemaVersion: SCHEMA_VERSION })
    );
  } catch {
    // Non-fatal: demo continues in memory
  }
}

export function clearDemoStateFromSession(
  storage?: Pick<Storage, 'removeItem'>
): void {
  let targetStorage = storage;
  if (!targetStorage) {
    if (typeof window === 'undefined') return;
    try {
      targetStorage = window.sessionStorage;
    } catch {
      return;
    }
  }
  try {
    targetStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}

export function readRawLocalBackup(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}
