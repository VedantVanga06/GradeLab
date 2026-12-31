import { calculateSgpa, formatScore } from './calculations';
import { reconstructPreviousAcademicState, ReconstructionResult } from './intelligence';
import { GradingPolicy, SemesterRecord, Subject, SubjectType } from './types';
import { createId } from './utils';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface ExtractedField<T> {
  value: T | null;
  confidence: ConfidenceLevel;
  evidence?: string;
}

export interface ExtractedSubject extends Subject {
  confidence: ConfidenceLevel;
  evidence: string;
  warnings: string[];
}

export interface ParsedResultDocument {
  sourceName: string;
  sourceKind: 'pdf' | 'image' | 'spreadsheet' | 'docx' | 'text';
  rawTextPreview: string;
  university: ExtractedField<string>;
  program: ExtractedField<string>;
  semesterNumber: ExtractedField<number>;
  semesterLabel: ExtractedField<string>;
  academicTerm: ExtractedField<string>;
  reportedSgpa: ExtractedField<number>;
  reportedCgpa: ExtractedField<number>;
  reportedTotalCredits: ExtractedField<number>;
  reportedEarnedCredits: ExtractedField<number>;
  subjects: ExtractedSubject[];
  calculatedSgpa: number | null;
  calculatedApplicableCredits: number;
  calculatedWeightedPoints: number;
  sgpaVerification: {
    status: 'verified' | 'mismatch' | 'insufficient_data';
    diff: number | null;
    message: string;
  };
  reconstruction: ReconstructionResult;
  warnings: string[];
}

const MAX_TEXT_LENGTH = 200_000;
const MAX_SUBJECT_ROWS = 120;

/**
 * Sanitizes untrusted document text before parsing.
 * Strips script tags, control characters, and caps length to prevent DoS.
 */
export function sanitizeExtractedText(raw: string): string {
  return String(raw ?? '')
    .slice(0, MAX_TEXT_LENGTH)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\u0000/g, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function safeLineTrim(line: string): string {
  return line.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}

function extractFirstMatch(
  text: string,
  patterns: RegExp[]
): { match: string; line: string } | null {
  const lines = text.split('\n');
  for (const re of patterns) {
    for (const rawLine of lines) {
      const line = safeLineTrim(rawLine);
      if (!line) continue;
      const m = line.match(re);
      if (m && m[1]) {
        return { match: m[1].trim(), line: line.slice(0, 120) };
      }
    }
  }
  return null;
}

function parseNumberInRange(raw: string | undefined, min: number, max: number): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, '.').trim();
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function normalizeGradeToken(raw: string, policy: GradingPolicy): {
  mode: 'letter' | 'numeric';
  letter?: string;
  numeric?: number;
  known: boolean;
} {
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, '');
  const exactLetter = policy.scale.find((g) => g.letter.trim().toUpperCase() === cleaned);
  if (exactLetter) {
    return { mode: 'letter', letter: exactLetter.letter, known: true };
  }
  // Recognize common alternate pass/fail tokens
  if (cleaned === 'PASS' || cleaned === 'PP') {
    const pass = policy.scale.find((g) => g.letter.toUpperCase() === 'P');
    if (pass) return { mode: 'letter', letter: pass.letter, known: true };
  }
  if (cleaned === 'FAIL' || cleaned === 'FF' || cleaned === 'AB' || cleaned === 'ABSENT') {
    const fail = policy.scale.find((g) => !g.isPassing);
    if (fail) return { mode: 'letter', letter: fail.letter, known: true };
  }
  // Check numeric grade point
  if (/^\d{1,2}(\.\d{1,2})?$/.test(cleaned)) {
    const n = Number(cleaned);
    if (Number.isFinite(n) && n >= 0 && n <= policy.maxGradePoint) {
      return { mode: 'numeric', numeric: n, known: true };
    }
  }
  return { mode: 'letter', letter: cleaned, known: false };
}

function inferSubjectType(line: string, credits: number): { type: SubjectType; isRepeated: boolean } {
  const upper = line.toUpperCase();
  const isRepeated = /\b(REPEAT|RETEST|BACKLOG|REAPPEAR|RE-EXAM)\b/.test(upper);
  if (/\b(AUDIT|AU)\b/.test(upper)) return { type: 'audit', isRepeated };
  if (/\b(NON[-\s]?CREDIT|NC|MANDATORY\s+NON)\b/.test(upper) || credits === 0) {
    return { type: 'non-credit', isRepeated };
  }
  return { type: 'regular', isRepeated };
}

const KNOWN_HEADER_KEYWORDS = [
  'course', 'subject', 'code', 'title', 'credit', 'grade', 'sgpa', 'cgpa',
  'internal', 'external', 'total', 'marks', 'result', 'status', 'semester', 'university',
  'student', 'roll', 'enrollment', 'prn', 'program', 'branch', 'name of',
];

function looksLikeHeaderOrFooter(line: string): boolean {
  const lower = line.toLowerCase();
  if (lower.startsWith('sgpa') || lower.startsWith('cgpa') || lower.startsWith('total')) return true;
  if (lower.startsWith('credits') || lower.startsWith('note:') || lower.startsWith('result:')) return true;
  const headerHits = KNOWN_HEADER_KEYWORDS.filter((k) => lower.includes(k)).length;
  return headerHits >= 3;
}

/**
 * Parses a structured 2D spreadsheet matrix (from XLSX or CSV).
 */
export function parseSpreadsheetRows(
  rows: unknown[][],
  sourceName: string,
  policy: GradingPolicy
): ParsedResultDocument {
  const safeRows = rows
    .slice(0, MAX_SUBJECT_ROWS + 40)
    .map((r) => (Array.isArray(r) ? r.map((c) => safeLineTrim(String(c ?? ''))) : []));

  const flatText = safeRows.map((r) => r.filter(Boolean).join(' | ')).join('\n');
  const baseDoc = parseResultText(flatText, sourceName, 'spreadsheet', policy);

  // Locate header row containing subject/code + credits + grade
  let headerIdx = -1;
  let cols = {
    code: -1,
    name: -1,
    credits: -1,
    internal: -1,
    external: -1,
    total: -1,
    grade: -1,
    points: -1,
    type: -1,
  };

  for (let i = 0; i < Math.min(safeRows.length, 30); i++) {
    const row = safeRows[i].map((c) => c.toLowerCase());
    const find = (re: RegExp) => row.findIndex((c) => re.test(c));
    const creditsCol = find(/\b(credits?|cr\.?|crd)\b/);
    const gradeCol = find(/\b(letter\s*grade|grade(?!\s*point)|grd)\b/);
    const pointsCol = find(/\b(grade\s*points?|gp|pts|point)\b/);
    const nameCol = find(/\b(subject(\s*name)?|course(\s*name|\s*title)?|title|paper)\b/);
    const codeCol = find(/\b(code|sub\s*code|course\s*code)\b/);

    if (creditsCol !== -1 && (gradeCol !== -1 || pointsCol !== -1) && (nameCol !== -1 || codeCol !== -1)) {
      headerIdx = i;
      cols = {
        code: codeCol,
        name: nameCol,
        credits: creditsCol,
        internal: find(/\b(internal|ia|mse|cie|mid)\b/),
        external: find(/\b(external|ese|see|end)\b/),
        total: find(/\b(total(\s*marks)?|marks)\b/),
        grade: gradeCol,
        points: pointsCol,
        type: find(/\b(type|category|nature)\b/),
      };
      break;
    }
  }

  if (headerIdx === -1) {
    return baseDoc;
  }

  const subjects: ExtractedSubject[] = [];
  for (let i = headerIdx + 1; i < safeRows.length && subjects.length < MAX_SUBJECT_ROWS; i++) {
    const r = safeRows[i];
    if (!r || r.every((c) => !c)) continue;
    const joined = r.filter(Boolean).join(' ').trim();
    if (/^(total|sgpa|cgpa|grand\s*total|summary|result)\b/i.test(joined)) continue;

    const code = cols.code !== -1 ? r[cols.code] : '';
    const name = cols.name !== -1 ? r[cols.name] : code;
    if (!name && !code) continue;

    const credits = parseNumberInRange(r[cols.credits], 0, 20);
    if (credits === null) continue;

    const rawGrade = cols.grade !== -1 ? r[cols.grade] : '';
    const rawPts = cols.points !== -1 ? r[cols.points] : '';
    const internalMarks = cols.internal !== -1 ? parseNumberInRange(r[cols.internal], 0, 200) ?? undefined : undefined;
    const externalMarks = cols.external !== -1 ? parseNumberInRange(r[cols.external], 0, 200) ?? undefined : undefined;
    const totalMarks = cols.total !== -1 ? parseNumberInRange(r[cols.total], 0, 300) ?? undefined : undefined;
    const typeCell = cols.type !== -1 ? r[cols.type] : '';
    const { type, isRepeated } = inferSubjectType(`${typeCell} ${name}`, credits);

    const warnings: string[] = [];
    let gradeMode: 'letter' | 'numeric' = 'letter';
    let letterGrade: string | undefined;
    let numericGrade: number | undefined;
    let confidence: ConfidenceLevel = 'high';

    if (rawGrade) {
      const norm = normalizeGradeToken(rawGrade, policy);
      if (norm.mode === 'letter') {
        letterGrade = norm.letter;
        if (!norm.known) {
          confidence = 'low';
          warnings.push(`Unrecognized grade "${rawGrade}".`);
        }
      } else {
        gradeMode = 'numeric';
        numericGrade = norm.numeric;
      }
    } else if (rawPts) {
      const pts = parseNumberInRange(rawPts, 0, policy.maxGradePoint);
      if (pts !== null) {
        gradeMode = 'numeric';
        numericGrade = pts;
      } else {
        confidence = 'low';
        warnings.push(`Invalid grade point "${rawPts}".`);
      }
    } else {
      confidence = 'low';
      warnings.push('Missing grade or grade point.');
    }

    subjects.push({
      id: createId('imp'),
      code: code || undefined,
      name: name || code,
      credits,
      gradeMode,
      letterGrade,
      numericGrade,
      type,
      internalMarks,
      externalMarks,
      totalMarks,
      isRepeated: isRepeated || undefined,
      confidence,
      evidence: joined.slice(0, 120),
      warnings,
    });
  }

  return finalizeParsedDocument({
    ...baseDoc,
    subjects: subjects.length > 0 ? subjects : baseDoc.subjects,
  }, policy);
}

/**
 * Pure deterministic parser for PDF, OCR, DOCX, CSV, and pasted result text.
 */
export function parseResultText(
  rawText: string,
  sourceName: string,
  sourceKind: ParsedResultDocument['sourceKind'],
  policy: GradingPolicy
): ParsedResultDocument {
  const text = sanitizeExtractedText(rawText);
  const warnings: string[] = [];

  if (!text) {
    return finalizeParsedDocument({
      sourceName,
      sourceKind,
      rawTextPreview: '',
      university: { value: null, confidence: 'low' },
      program: { value: null, confidence: 'low' },
      semesterNumber: { value: null, confidence: 'low' },
      semesterLabel: { value: null, confidence: 'low' },
      academicTerm: { value: null, confidence: 'low' },
      reportedSgpa: { value: null, confidence: 'low' },
      reportedCgpa: { value: null, confidence: 'low' },
      reportedTotalCredits: { value: null, confidence: 'low' },
      reportedEarnedCredits: { value: null, confidence: 'low' },
      subjects: [],
      calculatedSgpa: null,
      calculatedApplicableCredits: 0,
      calculatedWeightedPoints: 0,
      sgpaVerification: { status: 'insufficient_data', diff: null, message: 'No readable text extracted.' },
      reconstruction: {
        canReconstruct: false,
        previousCredits: 0,
        previousWeightedPoints: 0,
        previousCgpa: 0,
        isEstimated: true,
        currentWeightedPoints: 0,
        totalWeightedPointsAfter: 0,
        deltaFromPrevious: 0,
      },
      warnings: ['No readable text was found in this input. Try a clearer image or paste your marksheet text manually.'],
    }, policy);
  }

  // Extract metadata
  const uniMatch = extractFirstMatch(text, [
    /^([A-Za-z0-9.,&'() -]{5,90}(?:University|Institute of Technology|College of Engineering|Polytechnic|Academy)[A-Za-z0-9.,&'() -]*)$/i,
    /(?:university|institution)\s*[:\-]\s*([^\n|]{4,90})/i,
  ]);

  const programMatch = extractFirstMatch(text, [
    /(?:program(?:me)?|degree|branch|course)\s*[:\-]\s*([^\n|]{3,70})/i,
    /\b(B\.?\s*Tech\.?(?:\s+[A-Za-z& ]{2,35})?|B\.?\s*E\.?(?:\s+[A-Za-z& ]{2,35})?|M\.?\s*Tech\.?|B\.?\s*Sc\.?|BCA|MCA)\b/i,
  ]);

  const semMatch = extractFirstMatch(text, [
    /(?:semester|sem\.?|term)\s*[:\-#]?\s*(\d{1,2})\b/i,
    /\b(VIII|VII|VI|IV|V|III|II|I)\s*(?:sem(?:ester)?)\b/i,
  ]);

  let semNum: number | null = null;
  if (semMatch) {
    const roman: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
    const token = semMatch.match.toUpperCase();
    semNum = roman[token] ?? parseNumberInRange(token, 1, 16);
  }

  const termMatch = extractFirstMatch(text, [
    /(?:exam(?:ination)?|session|academic\s*year|term)\s*[:\-]\s*([A-Za-z]+[\s\-']*\d{4})/i,
    /\b((?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?|Monsoon|Spring|Autumn|Winter|Summer)\s+\d{4})\b/i,
  ]);

  const sgpaMatch = extractFirstMatch(text, [
    /\b(?:sgpa|spi|semester\s*(?:grade\s*point\s*average|gpa))\s*[:=\-|\s]\s*(\d{1,2}(?:[.,]\d{1,4})?)/i,
  ]);
  const cgpaMatch = extractFirstMatch(text, [
    /\b(?:cgpa|cpi|cumulative\s*(?:grade\s*point\s*average|gpa))\s*[:=\-|\s]\s*(\d{1,2}(?:[.,]\d{1,4})?)/i,
  ]);
  const totalCrMatch = extractFirstMatch(text, [
    /\b(?:total\s*(?:cumulative\s*)?credits|cumulative\s*credits|total\s*credits\s*(?:earned|completed|registered)?)\s*[:=\-|\s]\s*(\d{1,3}(?:\.\d{1,2})?)/i,
  ]);
  const earnedCrMatch = extractFirstMatch(text, [
    /\b(?:earned\s*credits|credits\s*earned)\s*[:=\-|\s]\s*(\d{1,3}(?:\.\d{1,2})?)/i,
  ]);

  // Extract subject lines deterministically (supports CSV/pipe/tab/space tables)
  const subjects: ExtractedSubject[] = [];
  const lines = text.split('\n').map(safeLineTrim).filter(Boolean);
  const gradeLetterSet = new Set(policy.scale.map((g) => g.letter.toUpperCase()));

  for (const line of lines) {
    if (subjects.length >= MAX_SUBJECT_ROWS) break;
    if (line.length < 8 || looksLikeHeaderOrFooter(line)) continue;

    // Strategy 1: Delimited rows (CSV / TSV / Pipe)
    if (line.includes('|') || line.includes('\t') || (line.match(/,/g)?.length ?? 0) >= 2) {
      const delim = line.includes('|') ? '|' : line.includes('\t') ? '\t' : ',';
      const cells = line.split(delim).map((c) => c.trim()).filter((c) => c.length > 0);
      if (cells.length >= 3) {
        const parsedRow = tryParseDelimitedRow(cells, line, policy, gradeLetterSet);
        if (parsedRow) {
          subjects.push(parsedRow);
          continue;
        }
      }
    }

    // Strategy 2: Classic space-separated PDF/OCR line:
    // e.g. "CS301 Machine Learning 4 A+ 9" or "MA101 Engineering Mathematics I 4 O"
    const codeMatch = line.match(
      /^([A-Z]{2,5}[-\s]?\d{2,4}[A-Z]?)\s+(.+?)\s+(\d{1,2}(?:\.\d{1,2})?)\s+(?:(\d{1,3})\s+)?(?:(\d{1,3})\s+)?(?:(\d{1,3})\s+)?([A-Za-z][+-]?|AA|AB|BB|BC|CC|CD|DD|FF|PP|PASS|FAIL)(?:\s+(\d{1,2}(?:\.\d{1,2})?))?(?:\s+(.*))?$/i
    );
    if (codeMatch) {
      const [, code, name, crRaw, , , , gradeRaw, , tail = ''] = codeMatch;
      const credits = parseNumberInRange(crRaw, 0, 15);
      if (credits === null) continue;
      const norm = normalizeGradeToken(gradeRaw, policy);
      const { type, isRepeated } = inferSubjectType(`${name} ${tail}`, credits);
      const rowWarnings: string[] = [];
      let confidence: ConfidenceLevel = 'high';
      if (!norm.known) {
        confidence = 'low';
        rowWarnings.push(`Grade "${gradeRaw}" is not in your active grading scale.`);
      }
      subjects.push({
        id: createId('imp'),
        code: code.replace(/\s+/g, ''),
        name: name.trim(),
        credits,
        gradeMode: norm.mode,
        letterGrade: norm.letter,
        numericGrade: norm.numeric,
        type,
        isRepeated: isRepeated || undefined,
        confidence,
        evidence: line.slice(0, 120),
        warnings: rowWarnings,
      });
    }
  }

  if (subjects.length === 0) {
    warnings.push(
      'No subject rows matched automatically. You can still review/save the extracted semester SGPA summary or add subjects manually below.'
    );
  }

  return finalizeParsedDocument({
    sourceName,
    sourceKind,
    rawTextPreview: text.slice(0, 2500),
    university: {
      value: uniMatch?.match ?? null,
      confidence: uniMatch ? 'high' : 'low',
      evidence: uniMatch?.line,
    },
    program: {
      value: programMatch?.match ?? null,
      confidence: programMatch ? 'medium' : 'low',
      evidence: programMatch?.line,
    },
    semesterNumber: {
      value: semNum,
      confidence: semNum !== null ? 'high' : 'low',
      evidence: semMatch?.line,
    },
    semesterLabel: {
      value: semNum !== null ? `Semester ${semNum}` : null,
      confidence: semNum !== null ? 'high' : 'low',
      evidence: semMatch?.line,
    },
    academicTerm: {
      value: termMatch?.match ?? null,
      confidence: termMatch ? 'medium' : 'low',
      evidence: termMatch?.line,
    },
    reportedSgpa: {
      value: parseNumberInRange(sgpaMatch?.match, 0, policy.maxGradePoint),
      confidence: sgpaMatch ? 'high' : 'low',
      evidence: sgpaMatch?.line,
    },
    reportedCgpa: {
      value: parseNumberInRange(cgpaMatch?.match, 0, policy.maxGradePoint),
      confidence: cgpaMatch ? 'high' : 'low',
      evidence: cgpaMatch?.line,
    },
    reportedTotalCredits: {
      value: parseNumberInRange(totalCrMatch?.match, 0, 400),
      confidence: totalCrMatch ? 'medium' : 'low',
      evidence: totalCrMatch?.line,
    },
    reportedEarnedCredits: {
      value: parseNumberInRange(earnedCrMatch?.match, 0, 400),
      confidence: earnedCrMatch ? 'medium' : 'low',
      evidence: earnedCrMatch?.line,
    },
    subjects,
    calculatedSgpa: null,
    calculatedApplicableCredits: 0,
    calculatedWeightedPoints: 0,
    sgpaVerification: { status: 'insufficient_data', diff: null, message: '' },
    reconstruction: {
      canReconstruct: false,
      previousCredits: 0,
      previousWeightedPoints: 0,
      previousCgpa: 0,
      isEstimated: true,
      currentWeightedPoints: 0,
      totalWeightedPointsAfter: 0,
      deltaFromPrevious: 0,
    },
    warnings,
  }, policy);
}

function tryParseDelimitedRow(
  cells: string[],
  rawLine: string,
  policy: GradingPolicy,
  gradeLetterSet: Set<string>
): ExtractedSubject | null {
  // Find a grade cell (from the right side) and a credit cell (0–15)
  let gradeIdx = -1;
  for (let i = cells.length - 1; i >= 1; i--) {
    const token = cells[i].toUpperCase().replace(/\s+/g, '');
    if (gradeLetterSet.has(token) || /^(PASS|FAIL|AB|AA|AB|BB|BC|CC|CD|DD|FF)$/i.test(token)) {
      gradeIdx = i;
      break;
    }
  }
  if (gradeIdx === -1) return null;

  let creditIdx = -1;
  for (let i = 1; i < cells.length; i++) {
    if (i === gradeIdx) continue;
    if (/^\d{1,2}(\.\d{1,2})?$/.test(cells[i])) {
      const n = Number(cells[i]);
      if (n >= 0 && n <= 12) {
        creditIdx = i;
        break;
      }
    }
  }
  if (creditIdx === -1) return null;

  const credits = Number(cells[creditIdx]);
  const maybeCode = /^[A-Z]{2,5}[-\s]?\d{2,4}[A-Z]?$/i.test(cells[0]) ? cells[0].replace(/\s+/g, '') : '';
  const nameIdx = maybeCode ? 1 : 0;
  const name = cells[nameIdx] && nameIdx !== creditIdx && nameIdx !== gradeIdx
    ? cells[nameIdx]
    : maybeCode || 'Course';

  const norm = normalizeGradeToken(cells[gradeIdx], policy);
  const { type, isRepeated } = inferSubjectType(rawLine, credits);
  const warnings: string[] = [];
  if (!norm.known) {
    warnings.push(`Unrecognized grade "${cells[gradeIdx]}".`);
  }

  return {
    id: createId('imp'),
    code: maybeCode || undefined,
    name,
    credits,
    gradeMode: norm.mode,
    letterGrade: norm.letter,
    numericGrade: norm.numeric,
    type,
    isRepeated: isRepeated || undefined,
    confidence: norm.known ? 'medium' : 'low',
    evidence: rawLine.slice(0, 120),
    warnings,
  };
}

/**
 * Independently recalculates SGPA from extracted subjects, cross-checks against
 * reported SGPA, and attempts mathematically supported prior CGPA reconstruction.
 */
export function finalizeParsedDocument(
  doc: ParsedResultDocument,
  policy: GradingPolicy
): ParsedResultDocument {
  const sgpaCalc = doc.subjects.length > 0 ? calculateSgpa(doc.subjects, policy) : null;
  const calculatedSgpa = sgpaCalc?.sgpa ?? null;
  const calculatedApplicableCredits = sgpaCalc?.applicableCredits ?? 0;
  const calculatedWeightedPoints = sgpaCalc?.totalWeightedPoints ?? 0;

  let sgpaVerification: ParsedResultDocument['sgpaVerification'] = {
    status: 'insufficient_data',
    diff: null,
    message: 'Add subject credits and grades to independently verify the reported SGPA.',
  };

  if (calculatedSgpa !== null && doc.reportedSgpa.value !== null) {
    const diff = calculatedSgpa - doc.reportedSgpa.value;
    if (Math.abs(diff) <= 0.015) {
      sgpaVerification = {
        status: 'verified',
        diff,
        message: `Calculated SGPA (${formatScore(calculatedSgpa, 2)}) matches reported SGPA (${formatScore(doc.reportedSgpa.value, 2)}).`,
      };
    } else {
      sgpaVerification = {
        status: 'mismatch',
        diff,
        message: `Calculated SGPA (${formatScore(calculatedSgpa, 2)}) differs from reported SGPA (${formatScore(doc.reportedSgpa.value, 2)}) by ${diff > 0 ? '+' : ''}${formatScore(diff, 2)}. Review extracted credits, grades, or grading scale.`,
      };
    }
  } else if (calculatedSgpa !== null) {
    sgpaVerification = {
      status: 'insufficient_data',
      diff: null,
      message: `Calculated SGPA from ${doc.subjects.length} extracted subjects is ${formatScore(calculatedSgpa, 2)}.`,
    };
  }

  const currentCredits =
    calculatedApplicableCredits > 0
      ? calculatedApplicableCredits
      : doc.reportedEarnedCredits.value ?? 0;
  const currentSgpa = calculatedSgpa ?? doc.reportedSgpa.value ?? 0;

  const reconstruction =
    doc.reportedCgpa.value !== null &&
    doc.reportedTotalCredits.value !== null &&
    currentCredits > 0
      ? reconstructPreviousAcademicState({
          currentSemesterCredits: currentCredits,
          currentSemesterSgpa: currentSgpa,
          exactCurrentWeightedPoints:
            calculatedApplicableCredits > 0 ? calculatedWeightedPoints : undefined,
          totalCreditsAfter: doc.reportedTotalCredits.value,
          reportedCgpaAfter: doc.reportedCgpa.value,
          maxGradePoint: policy.maxGradePoint,
        })
      : {
          canReconstruct: false,
          reason: 'Provide cumulative credits and CGPA to reconstruct prior academic standing.',
          previousCredits: 0,
          previousWeightedPoints: 0,
          previousCgpa: 0,
          isEstimated: true,
          currentWeightedPoints: calculatedWeightedPoints,
          totalWeightedPointsAfter: 0,
          deltaFromPrevious: 0,
        };

  return {
    ...doc,
    calculatedSgpa,
    calculatedApplicableCredits,
    calculatedWeightedPoints,
    sgpaVerification,
    reconstruction,
  };
}

/**
 * Converts a verified ParsedResultDocument into a clean SemesterRecord ready to save.
 */
export function buildSemesterRecordFromParsed(
  doc: ParsedResultDocument,
  fallbackSemesterNumber = 1
): SemesterRecord {
  const now = new Date().toISOString();
  const semNum = doc.semesterNumber.value ?? fallbackSemesterNumber;
  const hasSubjects = doc.subjects.length > 0;
  return {
    id: createId('sem'),
    semesterNumber: semNum,
    label: doc.semesterLabel.value || `Semester ${semNum}`,
    academicTerm: doc.academicTerm.value ?? undefined,
    university: doc.university.value ?? undefined,
    program: doc.program.value ?? undefined,
    entryMode: hasSubjects ? 'detailed' : 'summary',
    subjects: hasSubjects
      ? doc.subjects.map(({ confidence: _c, evidence: _e, warnings: _w, ...subject }) => subject)
      : [],
    manualSgpa: hasSubjects ? undefined : doc.reportedSgpa.value ?? undefined,
    manualCredits: hasSubjects ? undefined : doc.reportedEarnedCredits.value ?? doc.reportedTotalCredits.value ?? undefined,
    reportedSgpa: doc.reportedSgpa.value ?? undefined,
    reportedCgpa: doc.reportedCgpa.value ?? undefined,
    sourceFileName: doc.sourceName,
    importedAt: now,
    updatedAt: now,
  };
}
