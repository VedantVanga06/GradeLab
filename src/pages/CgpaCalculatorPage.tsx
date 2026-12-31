import * as React from 'react';
import { AlertTriangle, Edit3, Minus, Plus, Zap } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { QuickBaselineDialog } from '@/src/components/QuickBaselineDialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  calculateSgpa,
  formatCredits,
  formatScore,
} from '@/src/lib/calculations';

export function CgpaCalculatorPage() {
  const {
    state,
    cgpaSummary,
    updateSettings,
    upsertSummarySemester,
    loadSemesterIntoDraft,
    updateSemesterMeta,
    pushToast,
  } = useGradeLab();

  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;
  const semesterCount = state.settings.defaultSemesterCount;
  const [quickOpen, setQuickOpen] = React.useState(false);
  const [rowError, setRowError] = React.useState<string | null>(null);

  const baselineRecord = state.semesters.find((s) => s.isCumulativeBaseline) ?? null;
  const baselineSummary = baselineRecord
    ? cgpaSummary.semesterSummaries.find((s) => s.semesterId === baselineRecord.id)
    : null;

  const setSemesterCount = (next: number) => {
    const clamped = Math.min(12, Math.max(1, next));
    updateSettings({ defaultSemesterCount: clamped });
  };

  const rows = React.useMemo(() => {
    const maxExisting = state.semesters.reduce(
      (max, s) => Math.max(max, s.semesterNumber),
      0
    );
    const totalRows = Math.max(semesterCount, maxExisting);
    return Array.from({ length: totalRows }, (_, i) => {
      const semNum = i + 1;
      const record = state.semesters.find((s) => s.semesterNumber === semNum);
      const summary = cgpaSummary.semesterSummaries.find(
        (s) => s.semesterNumber === semNum
      );
      return { semNum, record, summary };
    });
  }, [semesterCount, state.semesters, cgpaSummary.semesterSummaries]);

  const handleManualSgpaChange = (semNum: number, raw: string) => {
    const existing = state.semesters.find((s) => !s.isCumulativeBaseline && s.semesterNumber === semNum);
    if (raw === '') {
      setRowError(null);
      if (existing && existing.entryMode === 'summary') {
        updateSemesterMeta(existing.id, { manualSgpa: undefined });
      }
      return;
    }
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0 || val > maxGp) {
      setRowError(`Semester ${semNum}: SGPA must be between 0 and ${maxGp}.`);
      return;
    }
    setRowError(null);
    upsertSummarySemester(
      semNum,
      existing?.label ?? `Semester ${semNum}`,
      val,
      existing?.manualCredits ?? 20,
      existing?.academicTerm
    );
  };

  const handleManualCreditsChange = (semNum: number, raw: string) => {
    const existing = state.semesters.find((s) => !s.isCumulativeBaseline && s.semesterNumber === semNum);
    if (raw === '') {
      setRowError(null);
      if (existing && existing.entryMode === 'summary') {
        updateSemesterMeta(existing.id, { manualCredits: 0 });
      }
      return;
    }
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0 || val > 60) {
      setRowError(`Semester ${semNum}: Credits must be between 0 and 60.`);
      return;
    }
    setRowError(null);
    upsertSummarySemester(
      semNum,
      existing?.label ?? `Semester ${semNum}`,
      existing?.manualSgpa ?? 0,
      val,
      existing?.academicTerm
    );
  };

  const chartData = cgpaSummary.semesterSummaries
    .filter((s) => !s.skippedDuplicate && s.sgpa !== null && !s.hasErrors && s.applicableCredits > 0)
    .map((s) => ({
      name: s.isCumulativeBaseline ? 'Prior' : `Sem ${s.semesterNumber}`,
      sgpa: Number(s.sgpa!.toFixed(4)),
      credits: s.applicableCredits,
    }));

  const differenceFromNaive =
    cgpaSummary.cgpa !== null && cgpaSummary.naiveAverageSgpa !== null
      ? cgpaSummary.cgpa - cgpaSummary.naiveAverageSgpa
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            CGPA Calculator
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Credit-weighted cumulative performance across semesters. Detailed subject records take priority over rounded SGPAs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setQuickOpen(true)}>
            <Zap className="h-3.5 w-3.5" />
            {baselineRecord ? 'Edit baseline' : 'Start with current CGPA'}
          </Button>
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-muted">Semesters</span>
            <div className="inline-flex items-center border border-line rounded-md bg-surface">
              <button
                type="button"
                onClick={() => setSemesterCount(semesterCount - 1)}
                aria-label="Decrease semester count"
                disabled={semesterCount <= 1}
                className="inline-flex h-8 w-8 items-center justify-center text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-8 text-center font-mono text-sm font-medium tabular-nums">
                {semesterCount}
              </span>
              <button
                type="button"
                onClick={() => setSemesterCount(semesterCount + 1)}
                aria-label="Increase semester count"
                disabled={semesterCount >= 12}
                className="inline-flex h-8 w-8 items-center justify-center text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Cumulative Summary */}
      <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4">
            <div className="text-xs font-medium text-ink-muted">Cumulative CGPA</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-4xl font-semibold tracking-tight text-ink tabular-nums">
                {formatScore(cgpaSummary.cgpa, precision)}
              </span>
              <span className="font-mono text-sm text-ink-muted tabular-nums">
                / {maxGp}.00
              </span>
            </div>
            {cgpaSummary.hasApproximateSemesters && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-warning">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                Approximate (contains manual SGPAs)
              </p>
            )}
          </div>

          <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-4 md:border-l md:border-line md:pl-6">
            <div>
              <div className="text-xs text-ink-muted">Total weighted points</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                {formatScore(cgpaSummary.totalWeightedPoints, 2)}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Total applicable credits</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                {formatCredits(cgpaSummary.totalApplicableCredits)}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Simple SGPA avg</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ink-secondary tabular-nums">
                {formatScore(cgpaSummary.naiveAverageSgpa, precision)}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span className="font-mono tabular-nums">
            CGPA = Σ(exact weighted grade points) / Σ(applicable credits)
          </span>
          {cgpaSummary.hasUnequalCredits && differenceFromNaive !== null && (
            <span>
              Credit weighting shifts CGPA by {differenceFromNaive >= 0 ? '+' : ''}
              {formatScore(differenceFromNaive, precision)} vs unweighted average.
            </span>
          )}
        </div>
      </section>

      {/* Semester Table */}
      <section className="rounded-lg border border-line bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Semester breakdown</h2>
          <span className="text-xs text-ink-muted">
            Detailed records use exact subject points automatically
          </span>
        </div>

        {rowError && (
          <div className="px-4 py-2 border-b border-danger/20 bg-danger-soft text-xs text-danger">
            {rowError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle/60 text-left text-xs font-medium text-ink-muted">
                <th className="py-2.5 pl-4 pr-2 w-[22%]">Semester</th>
                <th className="py-2.5 px-2 w-[18%]">Source</th>
                <th className="py-2.5 px-2 w-[14%] text-right">SGPA</th>
                <th className="py-2.5 px-2 w-[14%] text-right">Credits</th>
                <th className="py-2.5 px-2 w-[16%] text-right">Cumulative</th>
                <th className="py-2.5 pl-2 pr-4 w-[16%] text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {baselineRecord && (
                <tr className="bg-subtle/35">
                  <td className="py-2.5 pl-4 pr-2 font-medium text-ink">
                    <div>{baselineRecord.label}</div>
                    <div className="text-xs font-normal text-ink-muted">Cumulative summary</div>
                  </td>
                  <td className="py-2.5 px-2 text-xs text-warning">Est. · Prior baseline</td>
                  <td className="py-2.5 px-2 text-right font-mono font-medium text-ink tabular-nums">
                    {formatScore(baselineRecord.manualSgpa, precision)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-ink-secondary tabular-nums">
                    {formatCredits(baselineRecord.manualCredits)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-ink">
                    {formatScore(baselineSummary?.cumulativeCgpa, precision)}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setQuickOpen(true)}>
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  </td>
                </tr>
              )}
              {rows.map(({ semNum, record, summary }) => {
                const isDetailed = record?.entryMode === 'detailed' && record.subjects.length > 0;
                const detailedCalc = isDetailed
                  ? calculateSgpa(record.subjects, state.settings.policy)
                  : null;

                return (
                  <tr key={semNum} className="hover:bg-subtle/40 transition-colors">
                    <td className="py-2.5 pl-4 pr-2 font-medium text-ink">
                      <div>{record?.label ?? `Semester ${semNum}`}</div>
                      {record?.academicTerm && (
                        <div className="text-xs font-normal text-ink-muted">
                          {record.academicTerm}
                        </div>
                      )}
                    </td>

                    <td className="py-2.5 px-2 text-xs text-ink-secondary">
                      {isDetailed ? (
                        <span>
                          Exact · {record.subjects.length} subjects
                        </span>
                      ) : summary?.isApproximate ? (
                        <span className="text-warning">Approx. · Manual SGPA</span>
                      ) : (
                        <span className="text-ink-muted">Not entered</span>
                      )}
                    </td>

                    <td className="py-2.5 px-2 text-right">
                      {isDetailed ? (
                        <span className="font-mono font-medium text-ink tabular-nums">
                          {formatScore(detailedCalc?.sgpa, precision)}
                        </span>
                      ) : (
                        <Input
                          aria-label={`Semester ${semNum} SGPA`}
                          type="number"
                          min={0}
                          max={maxGp}
                          step={0.01}
                          placeholder="—"
                          value={
                            record?.manualSgpa !== undefined && Number.isFinite(record.manualSgpa)
                              ? record.manualSgpa
                              : ''
                          }
                          onChange={(e) => handleManualSgpaChange(semNum, e.target.value)}
                          className="h-8 w-24 ml-auto font-mono text-right tabular-nums text-sm"
                        />
                      )}
                    </td>

                    <td className="py-2.5 px-2 text-right">
                      {isDetailed ? (
                        <span className="font-mono text-ink-secondary tabular-nums">
                          {formatCredits(detailedCalc?.applicableCredits)}
                        </span>
                      ) : (
                        <Input
                          aria-label={`Semester ${semNum} credits`}
                          type="number"
                          min={0}
                          max={60}
                          step={0.5}
                          placeholder="20"
                          value={
                            record?.manualCredits !== undefined &&
                            Number.isFinite(record.manualCredits)
                              ? record.manualCredits
                              : ''
                          }
                          onChange={(e) => handleManualCreditsChange(semNum, e.target.value)}
                          className="h-8 w-20 ml-auto font-mono text-right tabular-nums text-sm"
                        />
                      )}
                    </td>

                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-ink">
                      {summary?.cumulativeCgpa !== null && summary?.cumulativeCgpa !== undefined
                        ? formatScore(summary.cumulativeCgpa, precision)
                        : '—'}
                    </td>

                    <td className="py-2.5 pl-2 pr-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          if (record) {
                            loadSemesterIntoDraft(record);
                          } else {
                            loadSemesterIntoDraft({
                              id: `new-sem-${semNum}`,
                              semesterNumber: semNum,
                              label: `Semester ${semNum}`,
                              entryMode: 'detailed',
                              subjects: [],
                              updatedAt: new Date().toISOString(),
                            });
                            pushToast({
                              text: `Ready to add subject records for Semester ${semNum}.`,
                              tone: 'neutral',
                            });
                          }
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {isDetailed ? 'Edit' : 'Add subjects'}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Credit & SGPA Distribution */}
      {chartData.length > 0 && (
        <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-ink">Semester SGPA Comparison</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              Hover any bar to inspect semester credit weight alongside SGPA
            </p>
          </div>
          <div className="h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-line)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
                  axisLine={{ stroke: 'var(--border-line)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, maxGp]}
                  tick={{ fontSize: 12, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--bg-subtle)' }}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-line)',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                  formatter={(value, _name, item) => [
                    `${formatScore(typeof value === 'number' ? value : null, precision)} (${item.payload.credits} credits)`,
                    'SGPA',
                  ]}
                />
                <Bar dataKey="sgpa" fill="var(--accent-primary)" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <QuickBaselineDialog open={quickOpen} onClose={() => setQuickOpen(false)} />
    </div>
  );
}
