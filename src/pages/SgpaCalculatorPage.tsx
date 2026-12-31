import * as React from 'react';
import { Copy, Plus, RotateCcw, Save, Trash2, Undo2 } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import { Badge, Input, Select } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  calculateSgpa,
  formatCredits,
  formatScore,
} from '@/src/lib/calculations';
import { createInitialDraftSgpa } from '@/src/lib/constants';
import { DraftSgpaState, Subject, SubjectType } from '@/src/lib/types';
import { createId } from '@/src/lib/utils';

const SUBJECT_TYPES: { value: SubjectType; label: string }[] = [
  { value: 'regular', label: 'Regular' },
  { value: 'audit', label: 'Audit' },
  { value: 'non-credit', label: 'Non-credit' },
  { value: 'excluded', label: 'Excluded' },
];

export function SgpaCalculatorPage() {
  const {
    state,
    setDraftSgpa,
    saveDraftAsSemester,
    pushToast,
    editingSemesterId,
    setEditingSemesterId,
  } = useGradeLab();

  const policy = state.settings.policy;
  const precision = state.settings.decimalPrecision;
  const draft = state.draftSgpa;

  const [history, setHistory] = React.useState<DraftSgpaState[]>([]);
  const [confirmOverwrite, setConfirmOverwrite] = React.useState<{
    open: boolean;
    existingId: string;
    label: string;
  }>({ open: false, existingId: '', label: '' });
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [showStickyMobile, setShowStickyMobile] = React.useState(false);

  const heroRef = React.useRef<HTMLElement | null>(null);
  const tableRef = React.useRef<HTMLTableElement | null>(null);

  React.useEffect(() => {
    const el = heroRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => setShowStickyMobile(!entry.isIntersecting),
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const result = React.useMemo(
    () => calculateSgpa(draft.subjects, policy),
    [draft.subjects, policy]
  );

  const commitDraft = (next: DraftSgpaState) => {
    setHistory((prev) => [...prev.slice(-19), structuredClone(draft)]);
    setDraftSgpa(next);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setDraftSgpa(previous);
    pushToast({ text: 'Reverted last change.', tone: 'neutral' });
  };

  const updateSubject = (id: string, patch: Partial<Subject>) => {
    commitDraft({
      ...draft,
      subjects: draft.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const addSubject = (focusNew = false) => {
    const defaultGrade = policy.scale[1]?.letter ?? policy.scale[0]?.letter ?? 'A';
    const nextIdx = draft.subjects.length;
    commitDraft({
      ...draft,
      subjects: [
        ...draft.subjects,
        {
          id: createId('sub'),
          name: '',
          code: '',
          credits: 3,
          gradeMode: 'letter',
          letterGrade: defaultGrade,
          type: 'regular',
        },
      ],
    });
    if (focusNew) {
      window.requestAnimationFrame(() => {
        const target = tableRef.current?.querySelector<HTMLElement>(
          `[data-grid-row="${nextIdx}"][data-grid-col="0"]`
        );
        target?.focus();
      });
    }
  };

  const duplicateSubject = (subject: Subject) => {
    const idx = draft.subjects.findIndex((s) => s.id === subject.id);
    const copy: Subject = {
      ...structuredClone(subject),
      id: createId('sub'),
      name: subject.name ? `${subject.name} (Copy)` : '',
    };
    const nextSubjects = [...draft.subjects];
    nextSubjects.splice(idx + 1, 0, copy);
    commitDraft({ ...draft, subjects: nextSubjects });
  };

  const removeSubject = (id: string) => {
    commitDraft({
      ...draft,
      subjects: draft.subjects.filter((s) => s.id !== id),
    });
  };

  // Smooth keyboard movement between editable subject table cells
  const handleCellKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>,
    row: number,
    col: number
  ) => {
    const isInput = e.currentTarget.tagName === 'INPUT';
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const nextRow = row + 1;
      if (nextRow < draft.subjects.length) {
        const target = tableRef.current?.querySelector<HTMLElement>(
          `[data-grid-row="${nextRow}"][data-grid-col="${col}"]`
        );
        target?.focus();
      } else {
        addSubject(true);
      }
      return;
    }
    if (isInput && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const targetInput = e.currentTarget as HTMLInputElement;
      if (targetInput.type === 'number') return; // preserve native number stepping
      e.preventDefault();
      const nextRow = e.key === 'ArrowDown' ? row + 1 : row - 1;
      const target = tableRef.current?.querySelector<HTMLElement>(
        `[data-grid-row="${nextRow}"][data-grid-col="${col}"]`
      );
      target?.focus();
    }
  };

  const handleSave = () => {
    if (result.hasErrors) {
      pushToast({
        text: 'Resolve the highlighted input errors before saving.',
        tone: 'danger',
      });
      return;
    }
    const existingByNumber = state.semesters.find(
      (s) => !s.isCumulativeBaseline && s.semesterNumber === draft.semesterNumber
    );
    if (existingByNumber && existingByNumber.id !== editingSemesterId) {
      setConfirmOverwrite({
        open: true,
        existingId: existingByNumber.id,
        label: existingByNumber.label,
      });
      return;
    }
    const saved = saveDraftAsSemester(editingSemesterId ?? undefined);
    pushToast({
      text: `Saved ${saved.label} with SGPA ${formatScore(result.sgpa, precision)}.`,
      tone: 'positive',
    });
  };

  const handleConfirmReset = () => {
    setHistory((prev) => [...prev.slice(-19), structuredClone(draft)]);
    setDraftSgpa(createInitialDraftSgpa(draft.semesterNumber));
    setEditingSemesterId(null);
    setConfirmReset(false);
    pushToast({
      text: 'Calculator reset.',
      tone: 'neutral',
      actionLabel: 'Undo',
      onAction: handleUndo,
    });
  };

  return (
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-line">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
              SGPA Calculator
            </h1>
            <Badge tone="neutral">{policy.maxGradePoint}-pt scale</Badge>
          </div>
          <p className="mt-0.5 text-xs text-ink-muted truncate">
            {policy.name} · Credit-weighted real-time calculation
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Revert last change"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmReset(true)}
            title="Clear current unsaved draft"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleSave}
            disabled={draft.subjects.length === 0}
          >
            <Save className="h-3.5 w-3.5" />
            Save as Semester
          </Button>
        </div>
      </div>

      {/* Compact Sticky Mobile Result Bar (only when scrolled past summary) */}
      {showStickyMobile && (
        <div
          className="no-print md:hidden fixed top-14 left-0 right-0 z-20 border-b border-line bg-surface/95 px-4 py-2 flex items-center justify-between gap-3 shadow-sm"
          aria-live="polite"
        >
          <div className="flex items-baseline gap-1.5">
            <span className="text-[11px] font-medium text-ink-muted">SGPA</span>
            <span className="font-mono text-lg font-semibold text-ink tabular-nums">
              {formatScore(result.sgpa, precision)}
            </span>
            <span className="font-mono text-[11px] text-ink-muted">/ {policy.maxGradePoint}</span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-mono text-ink-secondary tabular-nums">
            <span>{formatScore(result.totalWeightedPoints, 1)} pts</span>
            <span>{formatCredits(result.applicableCredits)} cr</span>
          </div>
        </div>
      )}

      {/* Compact Focal Result Strip */}
      <section
        ref={heroRef}
        aria-label="Calculated SGPA summary"
        className="surface-card overflow-hidden"
      >
        <div className="flex flex-col md:flex-row md:items-stretch md:divide-x divide-y md:divide-y-0 divide-line">
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 md:w-[36%] flex items-center justify-between md:block bg-elevated/55">
            <div>
              <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Calculated SGPA
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono text-[32px] sm:text-[36px] leading-none font-semibold tracking-tight text-ink tabular-nums">
                  {formatScore(result.sgpa, precision)}
                </span>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  / {policy.maxGradePoint}.00
                </span>
              </div>
            </div>
            {result.excludedCredits > 0 ? (
              <Badge tone="warning" className="md:mt-2">
                {formatCredits(result.excludedCredits)} cr excl.
              </Badge>
            ) : (
              <Badge tone="positive" className="md:mt-2">
                Exact
              </Badge>
            )}
          </div>

          <div className="flex-1 grid grid-cols-3 divide-x divide-line">
            <div className="px-3 py-3 sm:px-4 sm:py-4 flex flex-col justify-between">
              <div className="text-[11px] font-medium text-ink-muted">Weighted pts</div>
              <div className="mt-1.5 font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums">
                {formatScore(result.totalWeightedPoints, 2)}
              </div>
            </div>
            <div className="px-3 py-3 sm:px-4 sm:py-4 flex flex-col justify-between">
              <div className="text-[11px] font-medium text-ink-muted">Applicable</div>
              <div className="mt-1.5 font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums">
                {formatCredits(result.applicableCredits)}
                <span className="ml-1 text-[11px] font-normal text-ink-muted">cr</span>
              </div>
            </div>
            <div className="px-3 py-3 sm:px-4 sm:py-4 flex flex-col justify-between">
              <div className="text-[11px] font-medium text-ink-muted">Earned</div>
              <div className="mt-1.5 font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums">
                {formatCredits(result.earnedCredits)}
                <span className="ml-1 text-[11px] font-normal text-ink-muted">cr</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-line bg-subtle/40 px-4 py-2 sm:px-5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-ink-muted">
          <span className="font-mono tabular-nums">
            SGPA = Σ(credits × grade point) ÷ Σ(applicable credits)
            {result.applicableCredits > 0
              ? ` = ${formatScore(result.totalWeightedPoints, 2)} ÷ ${formatCredits(result.applicableCredits)}`
              : ''}
          </span>
          <span className="hidden sm:inline text-[11px] text-ink-muted">
            Press Enter to jump to the next row
          </span>
        </div>
      </section>

      {/* Unified Semester Metadata + Subject Table */}
      <section className="surface-card overflow-hidden">
        {/* Semester Metadata Toolbar */}
        <div className="px-4 py-3 border-b border-line bg-elevated/45 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label htmlFor="sgpa-sem-num" className="block text-[11px] font-medium text-ink-muted mb-1">
              Semester
            </label>
            <Select
              id="sgpa-sem-num"
              value={draft.semesterNumber}
              onChange={(e) => {
                const num = Number(e.target.value);
                const autoLabel =
                  !draft.label || /^Semester \d+$/.test(draft.label.trim())
                    ? `Semester ${num}`
                    : draft.label;
                setEditingSemesterId(null);
                commitDraft({ ...draft, semesterNumber: num, label: autoLabel });
              }}
            >
              {Array.from(
                { length: Math.max(12, state.settings.defaultSemesterCount) },
                (_, i) => i + 1
              ).map((n) => (
                <option key={n} value={n}>
                  Semester {n}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="sgpa-sem-label" className="block text-[11px] font-medium text-ink-muted mb-1">
              Display label
            </label>
            <Input
              id="sgpa-sem-label"
              value={draft.label}
              placeholder={`Semester ${draft.semesterNumber}`}
              onChange={(e) => setDraftSgpa({ ...draft, label: e.target.value })}
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="sgpa-sem-term" className="block text-[11px] font-medium text-ink-muted mb-1">
              Academic term <span className="font-normal">(optional)</span>
            </label>
            <Input
              id="sgpa-sem-term"
              value={draft.academicTerm}
              placeholder="e.g. Monsoon 2026"
              onChange={(e) => setDraftSgpa({ ...draft, academicTerm: e.target.value })}
            />
          </div>
        </div>

        {/* Table Header Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-line">
          <div className="flex items-center gap-2">
            <h2 className="text-[13px] font-semibold text-ink">Subjects</h2>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-subtle px-1.5 font-mono text-[11px] font-medium text-ink-secondary tabular-nums">
              {draft.subjects.length}
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={() => addSubject(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Subject
          </Button>
        </div>

        {draft.subjects.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-ink">No subjects in this semester yet</p>
            <p className="mt-1 text-xs text-ink-muted">
              Add your courses with credits and grades to compute SGPA in real time.
            </p>
            <Button
              variant="primary"
              size="sm"
              className="mt-4"
              onClick={() => addSubject(true)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add First Subject
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table ref={tableRef} className="w-full min-w-[820px] table-fixed text-[13px]">
                <colgroup>
                  <col />
                  <col className="w-[96px]" />
                  <col className="w-[74px]" />
                  <col className="w-[98px]" />
                  <col className="w-[108px]" />
                  <col className="w-[116px]" />
                  <col className="w-[72px]" />
                  <col className="w-[68px]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-line bg-subtle/50 text-left text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    <th className="py-2 pl-4 pr-2">Subject name</th>
                    <th className="py-2 px-1.5">Code</th>
                    <th className="py-2 px-1.5 text-right">Credits</th>
                    <th className="py-2 px-1.5">Mode</th>
                    <th className="py-2 px-1.5">Grade</th>
                    <th className="py-2 px-1.5">Type</th>
                    <th className="py-2 px-1.5 text-right">Points</th>
                    <th className="py-2 pl-1 pr-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {draft.subjects.map((subject, idx) => {
                    const rowCalc = result.subjectResults[idx];
                    return (
                      <tr
                        key={subject.id}
                        className="group hover:bg-subtle/35 transition-colors"
                      >
                        <td className="py-1.5 pl-4 pr-2 align-middle">
                          <Input
                            data-grid-row={idx}
                            data-grid-col={0}
                            aria-label={`Subject ${idx + 1} name`}
                            value={subject.name}
                            placeholder={`Course name ${idx + 1}`}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, 0)}
                            onChange={(e) => updateSubject(subject.id, { name: e.target.value })}
                          />
                          {rowCalc?.error && (
                            <p className="mt-1 text-[11px] text-danger leading-tight">
                              {rowCalc.error}
                            </p>
                          )}
                        </td>
                        <td className="py-1.5 px-1.5 align-middle">
                          <Input
                            data-grid-row={idx}
                            data-grid-col={1}
                            aria-label={`Subject ${idx + 1} code`}
                            value={subject.code ?? ''}
                            placeholder="CS101"
                            onKeyDown={(e) => handleCellKeyDown(e, idx, 1)}
                            onChange={(e) => updateSubject(subject.id, { code: e.target.value })}
                            className="font-mono text-xs"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 align-middle">
                          <Input
                            data-grid-row={idx}
                            data-grid-col={2}
                            aria-label={`Subject ${idx + 1} credits`}
                            type="number"
                            min={0}
                            max={60}
                            step={0.5}
                            value={Number.isFinite(subject.credits) ? subject.credits : ''}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, 2)}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw === '' ? Number.NaN : Number(raw);
                              updateSubject(subject.id, { credits: val });
                            }}
                            className="font-mono text-right tabular-nums"
                          />
                        </td>
                        <td className="py-1.5 px-1.5 align-middle">
                          <Select
                            data-grid-row={idx}
                            data-grid-col={3}
                            aria-label={`Subject ${idx + 1} grade mode`}
                            value={subject.gradeMode}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, 3)}
                            onChange={(e) => {
                              const mode = e.target.value as 'letter' | 'numeric';
                              if (mode === 'numeric') {
                                updateSubject(subject.id, {
                                  gradeMode: 'numeric',
                                  numericGrade: rowCalc?.resolvedGradePoint ?? policy.maxGradePoint - 1,
                                });
                              } else {
                                const match =
                                  policy.scale.find((g) => g.points === rowCalc?.resolvedGradePoint) ??
                                  policy.scale[0];
                                updateSubject(subject.id, {
                                  gradeMode: 'letter',
                                  letterGrade: match?.letter ?? '',
                                });
                              }
                            }}
                          >
                            <option value="letter">Letter</option>
                            <option value="numeric">Points</option>
                          </Select>
                        </td>
                        <td className="py-1.5 px-1.5 align-middle">
                          {subject.gradeMode === 'letter' ? (
                            <Select
                              data-grid-row={idx}
                              data-grid-col={4}
                              aria-label={`Subject ${idx + 1} letter grade`}
                              value={subject.letterGrade ?? ''}
                              onKeyDown={(e) => handleCellKeyDown(e, idx, 4)}
                              onChange={(e) =>
                                updateSubject(subject.id, { letterGrade: e.target.value })
                              }
                              className="font-mono text-xs"
                            >
                              {policy.scale.map((entry) => (
                                <option key={entry.id} value={entry.letter}>
                                  {entry.letter} ({entry.points})
                                </option>
                              ))}
                            </Select>
                          ) : (
                            <Input
                              data-grid-row={idx}
                              data-grid-col={4}
                              aria-label={`Subject ${idx + 1} numeric grade point`}
                              type="number"
                              min={0}
                              max={policy.maxGradePoint}
                              step={0.1}
                              value={
                                subject.numericGrade !== undefined && Number.isFinite(subject.numericGrade)
                                  ? subject.numericGrade
                                  : ''
                              }
                              onKeyDown={(e) => handleCellKeyDown(e, idx, 4)}
                              onChange={(e) => {
                                const val = e.target.value === '' ? undefined : Number(e.target.value);
                                updateSubject(subject.id, { numericGrade: val });
                              }}
                              className="font-mono text-right tabular-nums"
                            />
                          )}
                        </td>
                        <td className="py-1.5 px-1.5 align-middle">
                          <Select
                            data-grid-row={idx}
                            data-grid-col={5}
                            aria-label={`Subject ${idx + 1} type`}
                            value={subject.type}
                            onKeyDown={(e) => handleCellKeyDown(e, idx, 5)}
                            onChange={(e) =>
                              updateSubject(subject.id, { type: e.target.value as SubjectType })
                            }
                          >
                            {SUBJECT_TYPES.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="py-1.5 px-1.5 align-middle text-right font-mono tabular-nums text-[13px]">
                          {rowCalc?.includedInGpa ? (
                            <span className="text-ink font-medium">
                              {formatScore(rowCalc.weightedPoints, 2)}
                            </span>
                          ) : (
                            <span
                              className="text-xs text-ink-muted"
                              title={rowCalc?.reason}
                            >
                              Excl.
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 pl-1 pr-3 align-middle text-right">
                          <div className="inline-flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => duplicateSubject(subject)}
                              aria-label={`Duplicate ${subject.name || `subject ${idx + 1}`}`}
                              title="Duplicate subject"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer transition-colors"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSubject(subject.id)}
                              aria-label={`Remove ${subject.name || `subject ${idx + 1}`}`}
                              title="Delete subject"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger cursor-pointer transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Subtle footer add-row bar */}
            <div className="px-4 py-2 border-t border-line bg-elevated/40 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => addSubject(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Add another subject
              </button>
              <span className="font-mono text-[11.5px] text-ink-muted tabular-nums">
                Total: {formatScore(result.totalWeightedPoints, 2)} pts · {formatCredits(result.applicableCredits)} applicable cr
              </span>
            </div>
          </>
        )}
      </section>

      {/* Inline Warnings */}
      {(result.warnings.length > 0 || result.errorMessages.length > 0) && (
        <div className="rounded-lg border border-warning/30 bg-warning-soft px-4 py-2.5 text-xs text-ink space-y-1">
          {result.errorMessages.map((msg, i) => (
            <p key={`err-${i}`} className="text-danger font-medium">{msg}</p>
          ))}
          {result.warnings.map((msg, i) => (
            <p key={`warn-${i}`}>{msg}</p>
          ))}
        </div>
      )}

      {/* Overwrite Confirmation */}
      <ConfirmDialog
        open={confirmOverwrite.open}
        title={`Overwrite ${confirmOverwrite.label}?`}
        description={`A saved record for Semester ${draft.semesterNumber} already exists. Saving will replace it with these subjects.`}
        confirmLabel="Replace record"
        onCancel={() => setConfirmOverwrite({ open: false, existingId: '', label: '' })}
        onConfirm={() => {
          const saved = saveDraftAsSemester(confirmOverwrite.existingId);
          setConfirmOverwrite({ open: false, existingId: '', label: '' });
          pushToast({
            text: `Updated ${saved.label} with SGPA ${formatScore(result.sgpa, precision)}.`,
            tone: 'positive',
          });
        }}
      />

      {/* Reset Confirmation */}
      <ConfirmDialog
        open={confirmReset}
        title="Reset SGPA calculator?"
        description="This clears your current unsaved rows in the calculator. Saved semester records are not affected."
        confirmLabel="Reset"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={handleConfirmReset}
      />
    </div>
  );
}
