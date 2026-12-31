import * as React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Badge, Input, Select } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { formatCredits, formatScore } from '@/src/lib/calculations';
import { extractFromFile, ExtractionProgress } from '@/src/lib/fileExtractors';
import { detectMergeConflict } from '@/src/lib/intelligence';
import {
  buildSemesterRecordFromParsed,
  ExtractedSubject,
  finalizeParsedDocument,
  ParsedResultDocument,
  parseResultText,
} from '@/src/lib/resultParser';
import { SubjectType } from '@/src/lib/types';
import { createId } from '@/src/lib/utils';

interface ResultImporterProps {
  onSaved?: (semesterNumber: number) => void;
}

const SAMPLE_DOCS = [
  {
    url: '/samples/btech-sem5-result.csv',
    filename: 'btech-sem5-result.csv',
    label: 'Sem 5 Marksheet (CSV)',
    desc: '7 courses + cumulative CGPA 9.13',
    icon: FileSpreadsheet,
  },
  {
    url: '/samples/btech-sem5-result.txt',
    filename: 'btech-sem5-result.txt',
    label: 'Sem 5 Portal Paste (TXT)',
    desc: 'Unstructured text + reconstruction',
    icon: FileText,
  },
  {
    url: '/samples/btech-sem6-planned.csv',
    filename: 'btech-sem6-planned.csv',
    label: 'Sem 6 Upcoming (CSV)',
    desc: '6 courses · 20 cr · 9.45 SGPA',
    icon: FileSpreadsheet,
  },
];

export function ResultImporter({ onSaved }: ResultImporterProps) {
  const {
    state,
    upsertSemesterRecord,
    saveCumulativeBaseline,
    pushToast,
    setResultsTab,
  } = useGradeLab();
  const policy = state.settings.policy;
  const precision = state.settings.decimalPrecision;

  const [mode, setMode] = React.useState<'upload' | 'paste'>('upload');
  const [pasteText, setPasteText] = React.useState('');
  const [isDragging, setIsDragging] = React.useState(false);
  const [progress, setProgress] = React.useState<ExtractionProgress | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [parsed, setParsed] = React.useState<ParsedResultDocument | null>(null);
  const [applyReconstruction, setApplyReconstruction] = React.useState(false);
  const [keepExistingOnConflict, setKeepExistingOnConflict] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setProgress(null);
  };

  const processFile = async (file: File) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setErrorMsg(null);
    setParsed(null);
    setProgress({ stage: 'Starting local extraction…', pct: 5 });

    try {
      const result = await extractFromFile(file, policy, setProgress, controller.signal);
      setParsed(result);
      setApplyReconstruction(
        result.reconstruction.canReconstruct &&
          !state.semesters.some((s) => s.isCumulativeBaseline) &&
          state.semesters.length === 0
      );
      setKeepExistingOnConflict(false);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setErrorMsg('Import cancelled.');
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Could not read this file. Try a clearer image or paste the result text manually.'
        );
      }
    } finally {
      setProgress(null);
      abortRef.current = null;
    }
  };

  const handleSampleLoad = async (url: string, filename: string) => {
    setErrorMsg(null);
    setProgress({ stage: `Loading ${filename}…`, pct: 20 });
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Could not load sample file (${res.status}).`);
      const text = await res.text();
      const mime = filename.endsWith('.csv') ? 'text/csv' : 'text/plain';
      const file = new File([text], filename, { type: mime });
      await processFile(file);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load sample file.');
      setProgress(null);
    }
  };

  const handlePasteParse = () => {
    if (!pasteText.trim()) {
      setErrorMsg('Paste your marksheet text first.');
      return;
    }
    setErrorMsg(null);
    const result = parseResultText(pasteText, 'Pasted result text', 'text', policy);
    setParsed(result);
    setApplyReconstruction(
      result.reconstruction.canReconstruct &&
        !state.semesters.some((s) => s.isCumulativeBaseline) &&
        state.semesters.length === 0
    );
    setKeepExistingOnConflict(false);
  };

  const updateParsed = (updater: (doc: ParsedResultDocument) => ParsedResultDocument) => {
    setParsed((prev) => (prev ? finalizeParsedDocument(updater(prev), policy) : prev));
  };

  const updateSubjectRow = (id: string, patch: Partial<ExtractedSubject>) => {
    updateParsed((doc) => ({
      ...doc,
      subjects: doc.subjects.map((s) =>
        s.id === id ? { ...s, ...patch, confidence: 'high', warnings: [] } : s
      ),
    }));
  };

  const addSubjectRow = () => {
    const defaultLetter = policy.scale[1]?.letter ?? policy.scale[0]?.letter ?? 'A';
    updateParsed((doc) => ({
      ...doc,
      subjects: [
        ...doc.subjects,
        {
          id: createId('imp'),
          name: '',
          code: '',
          credits: 3,
          gradeMode: 'letter',
          letterGrade: defaultLetter,
          type: 'regular',
          confidence: 'high',
          evidence: 'Added manually during review',
          warnings: [],
        },
      ],
    }));
  };

  const removeSubjectRow = (id: string) => {
    updateParsed((doc) => ({
      ...doc,
      subjects: doc.subjects.filter((s) => s.id !== id),
    }));
  };

  const incomingRecord = React.useMemo(
    () => (parsed ? buildSemesterRecordFromParsed(parsed, Math.max(1, state.semesters.filter((s) => !s.isCumulativeBaseline).length + 1)) : null),
    [parsed, state.semesters]
  );

  const conflict = React.useMemo(
    () => (incomingRecord ? detectMergeConflict(state.semesters, incomingRecord, policy) : null),
    [incomingRecord, state.semesters, policy]
  );

  const handleConfirmSave = () => {
    if (!parsed || !incomingRecord) return;
    if (conflict && keepExistingOnConflict) {
      pushToast({ text: `Kept existing ${conflict.existingSemester.label}.`, tone: 'neutral' });
      setParsed(null);
      return;
    }
    if (applyReconstruction && parsed.reconstruction.canReconstruct) {
      saveCumulativeBaseline(
        Number(parsed.reconstruction.previousCgpa.toFixed(4)),
        parsed.reconstruction.previousCredits,
        'Prior Semesters (Reconstructed)',
        false
      );
    }
    upsertSemesterRecord(incomingRecord);
    pushToast({
      text: `Saved ${incomingRecord.label}${applyReconstruction && parsed.reconstruction.canReconstruct ? ' + reconstructed prior baseline' : ''}.`,
      tone: 'positive',
    });
    setParsed(null);
    setPasteText('');
    if (onSaved) {
      onSaved(incomingRecord.semesterNumber);
    } else {
      setResultsTab('analysis');
    }
  };

  if (parsed && incomingRecord) {
    const lowConfCount = parsed.subjects.filter((s) => s.confidence === 'low').length;
    return (
      <div className="space-y-4">
        {/* Review Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-ink">Review extracted result</h2>
              <Badge tone="neutral">{parsed.sourceName}</Badge>
              {lowConfCount > 0 && (
                <Badge tone="warning">{lowConfCount} field{lowConfCount === 1 ? '' : 's'} to verify</Badge>
              )}
            </div>
            <p className="text-xs text-ink-muted mt-0.5">
              Correct any field before saving. Nothing changes until you confirm.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setParsed(null)}>
              <X className="h-3.5 w-3.5" />
              Discard
            </Button>
            <Button variant="primary" size="sm" onClick={handleConfirmSave}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {conflict && keepExistingOnConflict ? 'Keep existing' : conflict ? 'Replace & analyze' : 'Save & analyze'}
            </Button>
          </div>
        </div>

        {/* Independent Verification Banner */}
        <div
          className={`rounded-lg border px-4 py-3 text-xs flex flex-wrap items-start justify-between gap-3 ${
            parsed.sgpaVerification.status === 'verified'
              ? 'border-positive/30 bg-positive-soft text-ink'
              : parsed.sgpaVerification.status === 'mismatch'
              ? 'border-warning/35 bg-warning-soft text-ink'
              : 'border-line bg-elevated text-ink-secondary'
          }`}
        >
          <div className="flex items-start gap-2">
            {parsed.sgpaVerification.status === 'verified' ? (
              <CheckCircle2 className="h-4 w-4 text-positive shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-semibold text-ink">
                {parsed.sgpaVerification.status === 'verified'
                  ? 'Independent SGPA verification passed'
                  : parsed.sgpaVerification.status === 'mismatch'
                  ? 'Reported vs calculated SGPA differ'
                  : 'Calculation summary'}
              </div>
              <p className="mt-0.5 leading-relaxed">{parsed.sgpaVerification.message}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 font-mono text-xs tabular-nums shrink-0">
            <span>
              Reported:{' '}
              <strong className="text-ink">{formatScore(parsed.reportedSgpa.value, precision)}</strong>
            </span>
            <span>
              Calculated:{' '}
              <strong className="text-ink">{formatScore(parsed.calculatedSgpa, precision)}</strong>
            </span>
          </div>
        </div>

        {/* Conflict / Duplicate Review */}
        {conflict && (
          <div className="rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-xs space-y-2">
            <div className="font-semibold text-ink flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-warning" />
              Duplicate semester detected
            </div>
            <p className="text-ink-secondary">{conflict.summary}</p>
            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-ink">
                <input
                  type="radio"
                  name="conflict-mode"
                  checked={!keepExistingOnConflict}
                  onChange={() => setKeepExistingOnConflict(false)}
                  className="accent-accent"
                />
                Replace existing ({formatScore(conflict.existingSgpa, 2)} → {formatScore(conflict.incomingSgpa, 2)})
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer text-ink">
                <input
                  type="radio"
                  name="conflict-mode"
                  checked={keepExistingOnConflict}
                  onChange={() => setKeepExistingOnConflict(true)}
                  className="accent-accent"
                />
                Keep existing record
              </label>
            </div>
          </div>
        )}

        {/* Metadata Grid */}
        <div className="surface-card p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Semester #</label>
            <Input
              type="number"
              min={1}
              max={16}
              value={parsed.semesterNumber.value ?? 1}
              onChange={(e) => {
                const n = Math.max(1, Number(e.target.value) || 1);
                updateParsed((doc) => ({
                  ...doc,
                  semesterNumber: { value: n, confidence: 'high' },
                  semesterLabel: { value: `Semester ${n}`, confidence: 'high' },
                }));
              }}
              className="tabular-nums"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-[11px] font-medium text-ink-muted mb-1">University / Institution</label>
            <Input
              value={parsed.university.value ?? ''}
              placeholder="Optional"
              onChange={(e) =>
                updateParsed((doc) => ({
                  ...doc,
                  university: { value: e.target.value || null, confidence: 'high' },
                }))
              }
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Term</label>
            <Input
              value={parsed.academicTerm.value ?? ''}
              placeholder="e.g. Monsoon 2026"
              onChange={(e) =>
                updateParsed((doc) => ({
                  ...doc,
                  academicTerm: { value: e.target.value || null, confidence: 'high' },
                }))
              }
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Reported SGPA</label>
            <Input
              type="number"
              step={0.01}
              min={0}
              max={policy.maxGradePoint}
              value={parsed.reportedSgpa.value ?? ''}
              placeholder="—"
              onChange={(e) =>
                updateParsed((doc) => ({
                  ...doc,
                  reportedSgpa: {
                    value: e.target.value === '' ? null : Number(e.target.value),
                    confidence: 'high',
                  },
                }))
              }
              className="tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Reported CGPA</label>
            <Input
              type="number"
              step={0.01}
              min={0}
              max={policy.maxGradePoint}
              value={parsed.reportedCgpa.value ?? ''}
              placeholder="—"
              onChange={(e) =>
                updateParsed((doc) => ({
                  ...doc,
                  reportedCgpa: {
                    value: e.target.value === '' ? null : Number(e.target.value),
                    confidence: 'high',
                  },
                }))
              }
              className="tabular-nums"
            />
          </div>
        </div>

        {/* Previous Cumulative Reconstruction Callout */}
        {parsed.reconstruction.canReconstruct && (
          <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-accent/25 bg-accent-soft/35">
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-ink">
                <Sparkles className="h-3.5 w-3.5 text-accent" />
                Previous academic standing derived mathematically
              </div>
              <p className="text-ink-secondary leading-relaxed">
                Before this term, you held approximately{' '}
                <strong className="text-ink tabular-nums">
                  {formatScore(parsed.reconstruction.previousCgpa, precision)} CGPA
                </strong>{' '}
                across{' '}
                <strong className="text-ink tabular-nums">
                  {formatCredits(parsed.reconstruction.previousCredits)} credits
                </strong>
                {parsed.reconstruction.uncertaintyRange && (
                  <span className="text-ink-muted">
                    {' '}(rounding band {formatScore(parsed.reconstruction.uncertaintyRange.minCgpa, precision)}–
                    {formatScore(parsed.reconstruction.uncertaintyRange.maxCgpa, precision)})
                  </span>
                )}
                . Individual previous semester SGPAs are never fabricated.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink shrink-0 cursor-pointer">
              <input
                type="checkbox"
                checked={applyReconstruction}
                onChange={(e) => setApplyReconstruction(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Save prior baseline (est.)
            </label>
          </div>
        )}

        {/* Editable Extracted Subjects Table */}
        <section className="surface-card overflow-hidden">
          <div className="px-4 py-2.5 border-b border-line flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[13px] font-semibold text-ink">Extracted subjects</h3>
              <Badge tone="neutral">{parsed.subjects.length}</Badge>
            </div>
            <Button variant="outline" size="sm" onClick={addSubjectRow}>
              <Plus className="h-3.5 w-3.5" />
              Add course
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-[13px]">
              <thead>
                <tr className="border-b border-line bg-subtle/50 text-left text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  <th className="py-2 pl-4 pr-2 w-[26%]">Course</th>
                  <th className="py-2 px-1.5 w-[12%]">Code</th>
                  <th className="py-2 px-1.5 w-[9%] text-right">Credits</th>
                  <th className="py-2 px-1.5 w-[13%]">Grade</th>
                  <th className="py-2 px-1.5 w-[14%]">Type</th>
                  <th className="py-2 px-1.5 w-[12%]">Confidence</th>
                  <th className="py-2 pl-1 pr-3 w-[8%] text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {parsed.subjects.map((sub) => (
                  <tr key={sub.id} className={sub.confidence === 'low' ? 'bg-warning-soft/50' : ''}>
                    <td className="py-1.5 pl-4 pr-2">
                      <Input
                        value={sub.name}
                        placeholder="Course title"
                        onChange={(e) => updateSubjectRow(sub.id, { name: e.target.value })}
                      />
                      {sub.warnings.length > 0 && (
                        <p className="text-[11px] text-warning mt-0.5">{sub.warnings[0]}</p>
                      )}
                    </td>
                    <td className="py-1.5 px-1.5">
                      <Input
                        value={sub.code ?? ''}
                        placeholder="CS101"
                        onChange={(e) => updateSubjectRow(sub.id, { code: e.target.value || undefined })}
                        className="font-mono text-xs"
                      />
                    </td>
                    <td className="py-1.5 px-1.5">
                      <Input
                        type="number"
                        min={0}
                        max={20}
                        step={0.5}
                        value={sub.credits}
                        onChange={(e) => updateSubjectRow(sub.id, { credits: Math.max(0, Number(e.target.value) || 0) })}
                        className="text-right tabular-nums"
                      />
                    </td>
                    <td className="py-1.5 px-1.5">
                      <Select
                        value={sub.gradeMode === 'letter' ? sub.letterGrade ?? '' : policy.scale.find((g) => g.points === sub.numericGrade)?.letter ?? ''}
                        onChange={(e) =>
                          updateSubjectRow(sub.id, {
                            gradeMode: 'letter',
                            letterGrade: e.target.value,
                            numericGrade: undefined,
                          })
                        }
                      >
                        {policy.scale.map((g) => (
                          <option key={g.id} value={g.letter}>
                            {g.letter} ({g.points})
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="py-1.5 px-1.5">
                      <Select
                        value={sub.type}
                        onChange={(e) => updateSubjectRow(sub.id, { type: e.target.value as SubjectType })}
                      >
                        <option value="regular">Regular</option>
                        <option value="audit">Audit</option>
                        <option value="non-credit">Non-credit</option>
                        <option value="excluded">Excluded</option>
                      </Select>
                    </td>
                    <td className="py-1.5 px-1.5">
                      <Badge
                        tone={sub.confidence === 'high' ? 'positive' : sub.confidence === 'medium' ? 'neutral' : 'warning'}
                        title={sub.evidence}
                      >
                        {sub.confidence === 'high' ? 'High' : sub.confidence === 'medium' ? 'Medium' : 'Check'}
                      </Badge>
                    </td>
                    <td className="py-1.5 pl-1 pr-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeSubjectRow(sub.id)}
                        aria-label={`Remove ${sub.name || 'course'}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Progressive disclosure for raw source evidence */}
        {parsed.rawTextPreview && (
          <details className="surface-card px-4 py-2.5 text-xs">
            <summary className="cursor-pointer font-medium text-ink-secondary hover:text-ink">
              View extracted source text
            </summary>
            <pre className="mt-2.5 max-h-48 overflow-auto rounded-md bg-elevated p-3 font-mono text-[11px] text-ink-secondary whitespace-pre-wrap break-words">
              {parsed.rawTextPreview}
            </pre>
          </details>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Mode switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Upload your result</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Files are parsed privately in your browser and never uploaded to any server.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-line bg-elevated p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('upload');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              mode === 'upload' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload file
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('paste');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors cursor-pointer ${
              mode === 'paste' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            Paste text
          </button>
        </div>
      </div>

      {/* Upload Dropzone OR Text Paste */}
      {mode === 'upload' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void processFile(file);
          }}
          className={`surface-card border-2 border-dashed p-8 sm:p-10 text-center transition-colors ${
            isDragging ? 'border-accent bg-accent-soft/40' : 'border-line-strong hover:border-accent/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.csv,.docx,.txt,.tsv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
              e.target.value = '';
            }}
          />

          {progress ? (
            <div className="max-w-sm mx-auto space-y-3">
              <Loader2 className="h-6 w-6 text-accent animate-spin mx-auto" />
              <div className="text-sm font-medium text-ink">{progress.stage}</div>
              <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
                <div
                  className="h-full bg-accent rounded-full transition-all duration-300"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
              <Button variant="ghost" size="sm" onClick={handleCancel}>
                Cancel
              </Button>
            </div>
          ) : (
            <div className="max-w-md mx-auto space-y-3">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent border border-accent/20">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">
                  Drop your marksheet here, or browse
                </p>
                <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                  Supports text &amp; scanned PDFs, JPG/PNG/WebP photos &amp; screenshots, XLSX/CSV spreadsheets, DOCX, and TXT.
                </p>
              </div>
              <Button variant="primary" size="md" onClick={() => fileInputRef.current?.click()}>
                Choose file
              </Button>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2 text-[11px] text-ink-muted">
                <span className="inline-flex items-center gap-1"><FileText className="h-3 w-3" /> PDF / DOCX</span>
                <span className="inline-flex items-center gap-1"><ImageIcon className="h-3 w-3" /> Local OCR</span>
                <span className="inline-flex items-center gap-1"><FileSpreadsheet className="h-3 w-3" /> XLSX / CSV</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="surface-card p-4 space-y-3">
          <label htmlFor="paste-result-area" className="block text-xs font-medium text-ink-secondary">
            Paste text copied from your university result portal
          </label>
          <textarea
            id="paste-result-area"
            rows={8}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={`Example:\nSemester 5\nCS301  Machine Learning  4  A+  9\nCS302  Compiler Design   4  A   8\nSGPA: 8.60   CGPA: 9.13   Total Credits: 104`}
            className="w-full rounded-md border border-line bg-elevated p-3 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setPasteText('')}>
              Clear
            </Button>
            <Button variant="primary" size="sm" onClick={handlePasteParse}>
              Extract &amp; review
            </Button>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Sample Marksheet Gallery — exercises the REAL extraction pipeline */}
      <div className="space-y-2.5 pt-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          Try a sample marksheet (runs the real parser)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SAMPLE_DOCS.map((sample) => {
            const Icon = sample.icon;
            return (
              <button
                key={sample.filename}
                type="button"
                onClick={() => void handleSampleLoad(sample.url, sample.filename)}
                className="surface-card p-3.5 text-left hover:border-accent/50 transition-colors cursor-pointer flex items-start gap-3"
              >
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-elevated text-accent border border-line">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-ink truncate">{sample.label}</div>
                  <div className="text-[11px] text-ink-muted mt-0.5">{sample.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
