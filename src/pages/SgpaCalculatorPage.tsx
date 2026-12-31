import * as React from 'react';
import { Copy, Plus, RotateCcw, Save, Trash2, Undo2 } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import { Input, Select } from '@/src/components/ui/controls';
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

  const addSubject = () => {
    const defaultGrade = policy.scale[1]?.letter ?? policy.scale[0]?.letter ?? 'A';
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

  const handleSave = () => {
    if (result.hasErrors) {
      pushToast({
        text: 'Resolve the highlighted input errors before saving.',
        tone: 'danger',
      });
      return;
    }
    const existingByNumber = state.semesters.find(
      (s) => s.semesterNumber === draft.semesterNumber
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            SGPA Calculator
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Real-time weighted grade point calculation · {policy.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleUndo}
            disabled={history.length === 0}
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setConfirmReset(true)}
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

      {/* Live Result Strip */}
      <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4">
            <div className="text-xs font-medium text-ink-muted">Calculated SGPA</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-semibold tracking-tight text-ink tabular-nums">
                {formatScore(result.sgpa, precision)}
              </span>
              <span className="font-mono text-sm text-ink-muted tabular-nums">
                / {policy.maxGradePoint}.00
              </span>
            </div>
          </div>

          <div className="md:col-span-8 grid grid-cols-3 gap-4 md:border-l md:border-line md:pl-6">
            <div>
              <div className="text-xs text-ink-muted">Weighted points</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                {formatScore(result.totalWeightedPoints, 2)}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Applicable credits</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                {formatCredits(result.applicableCredits)}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Earned credits</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                {formatCredits(result.earnedCredits)}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-mono tabular-nums">
            SGPA = Σ(credits × grade point) / Σ(applicable credits)
            {result.applicableCredits > 0
              ? ` = ${formatScore(result.totalWeightedPoints, 2)} / ${formatCredits(result.applicableCredits)}`
              : ''}
          </span>
          {result.excludedCredits > 0 && (
            <span>
              {formatCredits(result.excludedCredits)} credit{result.excludedCredits === 1 ? '' : 's'} excluded by policy
            </span>
          )}
        </div>
      </section>

      {/* Semester Metadata Controls */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label htmlFor="sgpa-sem-num" className="block text-xs font-medium text-ink-secondary mb-1.5">
            Semester number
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
            {Array.from({ length: Math.max(12, state.settings.defaultSemesterCount) }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                Semester {n}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="sgpa-sem-label" className="block text-xs font-medium text-ink-secondary mb-1.5">
            Display label
          </label>
          <Input
            id="sgpa-sem-label"
            value={draft.label}
            placeholder={`Semester ${draft.semesterNumber}`}
            onChange={(e) => setDraftSgpa({ ...draft, label: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="sgpa-sem-term" className="block text-xs font-medium text-ink-secondary mb-1.5">
            Academic term (optional)
          </label>
          <Input
            id="sgpa-sem-term"
            value={draft.academicTerm}
            placeholder="e.g. Monsoon 2026"
            onChange={(e) => setDraftSgpa({ ...draft, academicTerm: e.target.value })}
          />
        </div>
      </section>

      {/* Subject Table */}
      <section className="rounded-lg border border-line bg-surface overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-line">
          <h2 className="text-sm font-semibold text-ink">
            Subjects ({draft.subjects.length})
          </h2>
          <Button variant="outline" size="sm" onClick={addSubject}>
            <Plus className="h-3.5 w-3.5" />
            Add Subject
          </Button>
        </div>

        {draft.subjects.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm text-ink-secondary">
              No subjects added yet. Add your first course to calculate SGPA.
            </p>
            <Button variant="primary" size="sm" className="mt-4" onClick={addSubject}>
              <Plus className="h-3.5 w-3.5" />
              Add Subject
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-line bg-subtle/60 text-left text-xs font-medium text-ink-muted">
                  <th className="py-2.5 pl-4 pr-2 w-[26%]">Subject name</th>
                  <th className="py-2.5 px-2 w-[12%]">Code</th>
                  <th className="py-2.5 px-2 w-[10%] text-right">Credits</th>
                  <th className="py-2.5 px-2 w-[11%]">Mode</th>
                  <th className="py-2.5 px-2 w-[13%]">Grade</th>
                  <th className="py-2.5 px-2 w-[12%]">Type</th>
                  <th className="py-2.5 px-2 w-[8%] text-right">Points</th>
                  <th className="py-2.5 pl-2 pr-4 w-[8%] text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {draft.subjects.map((subject, idx) => {
                  const rowCalc = result.subjectResults[idx];
                  return (
                    <tr
                      key={subject.id}
                      className="hover:bg-subtle/40 transition-colors"
                    >
                      <td className="py-2 pl-4 pr-2 align-middle">
                        <Input
                          aria-label={`Subject ${idx + 1} name`}
                          value={subject.name}
                          placeholder={`Subject ${idx + 1}`}
                          onChange={(e) => updateSubject(subject.id, { name: e.target.value })}
                          className="h-8 text-sm"
                        />
                        {rowCalc?.error && (
                          <p className="mt-1 text-xs text-danger">{rowCalc.error}</p>
                        )}
                      </td>
                      <td className="py-2 px-2 align-middle">
                        <Input
                          aria-label={`Subject ${idx + 1} code`}
                          value={subject.code ?? ''}
                          placeholder="CS101"
                          onChange={(e) => updateSubject(subject.id, { code: e.target.value })}
                          className="h-8 font-mono text-xs"
                        />
                      </td>
                      <td className="py-2 px-2 align-middle">
                        <Input
                          aria-label={`Subject ${idx + 1} credits`}
                          type="number"
                          min={0}
                          max={60}
                          step={0.5}
                          value={Number.isFinite(subject.credits) ? subject.credits : ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const val = raw === '' ? Number.NaN : Number(raw);
                            updateSubject(subject.id, { credits: val });
                          }}
                          className="h-8 font-mono text-right tabular-nums text-sm"
                        />
                      </td>
                      <td className="py-2 px-2 align-middle">
                        <Select
                          aria-label={`Subject ${idx + 1} grade mode`}
                          value={subject.gradeMode}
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
                          className="h-8 text-xs"
                        >
                          <option value="letter">Letter</option>
                          <option value="numeric">Points</option>
                        </Select>
                      </td>
                      <td className="py-2 px-2 align-middle">
                        {subject.gradeMode === 'letter' ? (
                          <Select
                            aria-label={`Subject ${idx + 1} letter grade`}
                            value={subject.letterGrade ?? ''}
                            onChange={(e) =>
                              updateSubject(subject.id, { letterGrade: e.target.value })
                            }
                            className="h-8 font-mono text-xs"
                          >
                            {policy.scale.map((entry) => (
                              <option key={entry.id} value={entry.letter}>
                                {entry.letter} ({entry.points})
                              </option>
                            ))}
                          </Select>
                        ) : (
                          <Input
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
                            onChange={(e) => {
                              const val = e.target.value === '' ? undefined : Number(e.target.value);
                              updateSubject(subject.id, { numericGrade: val });
                            }}
                            className="h-8 font-mono text-right tabular-nums text-sm"
                          />
                        )}
                      </td>
                      <td className="py-2 px-2 align-middle">
                        <Select
                          aria-label={`Subject ${idx + 1} type`}
                          value={subject.type}
                          onChange={(e) =>
                            updateSubject(subject.id, { type: e.target.value as SubjectType })
                          }
                          className="h-8 text-xs"
                        >
                          {SUBJECT_TYPES.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="py-2 px-2 align-middle text-right font-mono tabular-nums text-sm">
                        {rowCalc?.includedInGpa ? (
                          <span className="text-ink font-medium">
                            {formatScore(rowCalc.weightedPoints, 2)}
                          </span>
                        ) : (
                          <span className="text-ink-muted" title={rowCalc?.reason}>
                            Excl.
                          </span>
                        )}
                      </td>
                      <td className="py-2 pl-2 pr-4 align-middle text-right">
                        <div className="inline-flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => duplicateSubject(subject)}
                            aria-label={`Duplicate ${subject.name || `subject ${idx + 1}`}`}
                            title="Duplicate subject"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSubject(subject.id)}
                            aria-label={`Remove ${subject.name || `subject ${idx + 1}`}`}
                            title="Remove subject"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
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
        )}
      </section>

      {/* Inline Warnings */}
      {(result.warnings.length > 0 || result.errorMessages.length > 0) && (
        <div className="rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-ink space-y-1">
          {result.errorMessages.map((msg, i) => (
            <p key={`err-${i}`} className="text-danger font-medium">{msg}</p>
          ))}
          {result.warnings.map((msg, i) => (
            <p key={`warn-${i}`}>{msg}</p>
          ))}
        </div>
      )}

      {/* Overwrite Existing Semester Confirmation */}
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
