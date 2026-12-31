import * as React from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  Edit3,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import { Dialog } from '@/src/components/ui/dialog';
import { Badge, Input } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  calculateSgpa,
  formatCredits,
  formatScore,
} from '@/src/lib/calculations';
import {
  exportRecordsAsCsv,
  exportRecordsAsJson,
  validateImportedJson,
} from '@/src/lib/storage';
import { ImportValidationResult, SemesterRecord } from '@/src/lib/types';
import { downloadTextFile } from '@/src/lib/utils';

export function RecordsPage() {
  const {
    state,
    cgpaSummary,
    loadSemesterIntoDraft,
    deleteSemester,
    replaceAllState,
    navigate,
    pushToast,
  } = useGradeLab();

  const precision = state.settings.decimalPrecision;
  const policy = state.settings.policy;

  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set());
  const [searchQuery, setSearchQuery] = React.useState('');
  const [pendingDelete, setPendingDelete] = React.useState<SemesterRecord | null>(null);
  const [importPreview, setImportPreview] = React.useState<ImportValidationResult | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const sortedSemesters = React.useMemo(
    () => [...state.semesters].sort((a, b) => a.semesterNumber - b.semesterNumber),
    [state.semesters]
  );

  const filteredSemesters = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedSemesters;
    return sortedSemesters.filter((sem) => {
      if (sem.label.toLowerCase().includes(q)) return true;
      if (sem.academicTerm?.toLowerCase().includes(q)) return true;
      return sem.subjects.some(
        (sub) =>
          sub.name.toLowerCase().includes(q) ||
          sub.code?.toLowerCase().includes(q)
      );
    });
  }, [sortedSemesters, searchQuery]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleExportCsv = () => {
    if (sortedSemesters.length === 0) {
      pushToast({ text: 'No records available to export.', tone: 'neutral' });
      return;
    }
    const csv = exportRecordsAsCsv(state);
    downloadTextFile(`gradelab-records-${new Date().toISOString().slice(0, 10)}.csv`, csv, 'text/csv;charset=utf-8');
    pushToast({ text: 'Exported academic records as CSV.', tone: 'positive' });
  };

  const handleExportJson = () => {
    const json = exportRecordsAsJson(state);
    downloadTextFile(
      `gradelab-backup-${new Date().toISOString().slice(0, 10)}.json`,
      json,
      'application/json'
    );
    pushToast({ text: 'Exported JSON backup file.', tone: 'positive' });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const validation = validateImportedJson(text);
      setImportPreview(validation);
    };
    reader.onerror = () => {
      setImportPreview({
        valid: false,
        errors: ['Could not read the selected file.'],
        warnings: [],
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmImport = () => {
    if (importPreview?.valid && importPreview.data) {
      replaceAllState(importPreview.data);
      pushToast({
        text: `Imported ${importPreview.data.semesters.length} semester record${importPreview.data.semesters.length === 1 ? '' : 's'
          }.`,
        tone: 'positive',
      });
    }
    setImportPreview(null);
  };

  const handlePrint = () => {
    // Expand all semesters temporarily via print-only view below
    window.print();
  };

  return (
    <div className="space-y-4">
      {/* Print-Only Formal Summary Header */}
      <div className="print-only border-b border-line pb-4 mb-6">
        <p className="text-xl font-bold text-ink">
          GradeLab — Academic Performance Summary
        </p>
        <p className="text-xs text-ink-secondary mt-1">
          Policy template: {policy.name} ({policy.maxGradePoint}-point scale) · Generated{' '}
          {new Date().toLocaleDateString()} · Cumulative CGPA:{' '}
          {formatScore(cgpaSummary.cgpa, precision)} · Total Credits:{' '}
          {formatCredits(cgpaSummary.totalApplicableCredits)}
        </p>
      </div>

      {/* Screen Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
            Academic Records
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            {sortedSemesters.length} saved semester{sortedSemesters.length === 1 ? '' : 's'} · Cumulative CGPA{' '}
            <span className="font-mono font-semibold text-ink tabular-nums">
              {formatScore(cgpaSummary.cgpa, precision)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleFileChange}
          />
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportJson}>
            <Download className="h-3.5 w-3.5" />
            Backup JSON
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={sortedSemesters.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            disabled={sortedSemesters.length === 0}
          >
            <Printer className="h-3.5 w-3.5" />
            Print summary
          </Button>
        </div>
      </div>

      {/* Filter + Privacy Bar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {sortedSemesters.length > 0 ? (
          <div className="w-full sm:max-w-xs">
            <Input
              aria-label="Filter semesters or subjects"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter semester, subject, or code..."
            />
          </div>
        ) : (
          <div />
        )}
        <p className="text-[11.5px] text-ink-muted">
          Stored only in this browser · Export JSON backups regularly.
        </p>
      </div>

      {sortedSemesters.length === 0 ? (
        <section className="rounded-lg border border-line bg-surface p-10 text-center">
          <h2 className="text-base font-semibold text-ink">No saved semesters yet</h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Save a semester from the SGPA Calculator, enter summary SGPAs in CGPA Calculator, or import a JSON backup.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="sm" onClick={() => navigate('sgpa')}>
              Add Semester
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Import JSON Backup
            </Button>
          </div>
        </section>
      ) : filteredSemesters.length === 0 ? (
        <section className="rounded-lg border border-line bg-surface p-8 text-center text-sm text-ink-secondary">
          No records match “{searchQuery}”.
        </section>
      ) : (
        <div className="space-y-2.5">
          {filteredSemesters.map((sem) => {
            const summary = cgpaSummary.semesterSummaries.find(
              (s) => s.semesterId === sem.id
            );
            const isDetailed = sem.entryMode === 'detailed' && sem.subjects.length > 0;
            const sgpaCalc = isDetailed ? calculateSgpa(sem.subjects, policy) : null;
            const isExpanded = expandedIds.has(sem.id);

            return (
              <section
                key={sem.id}
                className="print-avoid-break surface-card overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 hover:bg-subtle/35 transition-colors">
                  <button
                    type="button"
                    onClick={() => toggleExpand(sem.id)}
                    aria-expanded={isExpanded}
                    className="flex items-center gap-2.5 text-left flex-1 min-w-[200px] cursor-pointer"
                  >
                    <span className="no-print text-ink-muted">
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[13.5px] text-ink">{sem.label}</span>
                        {sem.isCumulativeBaseline ? (
                          <Badge tone="warning">Baseline · Est.</Badge>
                        ) : isDetailed ? (
                          <Badge tone="positive">Exact · {sem.subjects.length} subj.</Badge>
                        ) : (
                          <Badge tone="warning">Manual · Est.</Badge>
                        )}
                        {summary?.skippedDuplicate && (
                          <Badge tone="danger">Duplicate skipped</Badge>
                        )}
                      </div>
                      {sem.academicTerm && (
                        <div className="text-[11px] text-ink-muted mt-0.5">{sem.academicTerm}</div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right">
                      <div className="text-[11px] text-ink-muted">SGPA</div>
                      <div className="font-mono text-sm font-semibold text-ink tabular-nums">
                        {formatScore(summary?.sgpa, precision)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-ink-muted">Credits</div>
                      <div className="font-mono text-sm text-ink-secondary tabular-nums">
                        {formatCredits(summary?.applicableCredits)}
                      </div>
                    </div>
                    <div className="text-right hidden sm:block">
                      <div className="text-[11px] text-ink-muted">Cum. CGPA</div>
                      <div className="font-mono text-sm text-ink-secondary tabular-nums">
                        {formatScore(summary?.cumulativeCgpa, precision)}
                      </div>
                    </div>
                    <div className="no-print flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => loadSemesterIntoDraft(sem)}
                        aria-label={`Edit ${sem.label}`}
                        title="Edit semester"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(sem)}
                        aria-label={`Delete ${sem.label}`}
                        title="Delete semester"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expanded detail table (always visible in print) */}
                <div className={isExpanded ? 'border-t border-line' : 'hidden print:block border-t border-line'}>
                  {isDetailed && sgpaCalc ? (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[580px] text-xs">
                        <thead>
                          <tr className="bg-subtle/60 border-b border-line text-left font-medium text-ink-muted">
                            <th className="py-2 pl-4 pr-2">Code</th>
                            <th className="py-2 px-2">Subject</th>
                            <th className="py-2 px-2">Type</th>
                            <th className="py-2 px-2 text-right">Credits</th>
                            <th className="py-2 px-2 text-right">Grade</th>
                            <th className="py-2 pl-2 pr-4 text-right">Weighted pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {sgpaCalc.subjectResults.map((sr) => (
                            <tr key={sr.subject.id}>
                              <td className="py-2 pl-4 pr-2 font-mono text-ink-muted">
                                {sr.subject.code || '—'}
                              </td>
                              <td className="py-2 px-2 text-ink font-medium">
                                {sr.subject.name || 'Untitled subject'}
                              </td>
                              <td className="py-2 px-2 text-ink-secondary capitalize">
                                {sr.subject.type}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-ink-secondary">
                                {formatCredits(sr.subject.credits)}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-ink">
                                {sr.resolvedLetter}
                                {sr.resolvedGradePoint !== null ? ` (${sr.resolvedGradePoint})` : ''}
                              </td>
                              <td className="py-2 pl-2 pr-4 text-right font-mono tabular-nums text-ink">
                                {sr.includedInGpa ? formatScore(sr.weightedPoints, 2) : 'Excl.'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="px-4 py-3 text-xs text-ink-secondary">
                      Recorded as a manual semester summary ({formatCredits(sem.manualCredits)} credits at SGPA {formatScore(sem.manualSgpa, precision)}). Add individual subjects via Edit for exact weighted grade points.
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Delete ${pendingDelete?.label ?? 'semester'}?`}
        description="This permanently removes the semester record from your browser storage. Export a JSON backup first if you may want it later."
        confirmLabel="Delete record"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            deleteSemester(pendingDelete.id);
            pushToast({ text: `Deleted ${pendingDelete.label}.`, tone: 'neutral' });
          }
          setPendingDelete(null);
        }}
      />

      {/* JSON Import Validation Dialog */}
      <Dialog
        open={importPreview !== null}
        onClose={() => setImportPreview(null)}
        title={importPreview?.valid ? 'Confirm JSON backup import' : 'Invalid backup file'}
        description={
          importPreview?.valid
            ? 'Validation passed. Importing will replace your current local records and settings.'
            : 'Please fix the following issues before importing.'
        }
      >
        {importPreview && (
          <div className="space-y-4">
            {importPreview.errors.length > 0 && (
              <ul className="rounded-md border border-danger/30 bg-danger-soft p-3 text-xs text-danger space-y-1 list-disc list-inside">
                {importPreview.errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            )}

            {importPreview.warnings.length > 0 && (
              <ul className="rounded-md border border-warning/30 bg-warning-soft p-3 text-xs text-ink space-y-1 list-disc list-inside">
                {importPreview.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}

            {importPreview.valid && importPreview.data && (
              <dl className="grid grid-cols-2 gap-3 rounded-md bg-subtle p-3 text-xs">
                <div>
                  <dt className="text-ink-muted">Semesters</dt>
                  <dd className="font-mono font-semibold text-ink mt-0.5 tabular-nums">
                    {importPreview.data.semesters.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-muted">Policy scale</dt>
                  <dd className="font-medium text-ink mt-0.5">
                    {importPreview.data.settings.policy.maxGradePoint}-point ({importPreview.data.settings.policy.scale.length} grades)
                  </dd>
                </div>
              </dl>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setImportPreview(null)}>
                {importPreview.valid ? 'Cancel' : 'Close'}
              </Button>
              {importPreview.valid && (
                <Button variant="primary" onClick={confirmImport}>
                  Import backup
                </Button>
              )}
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
