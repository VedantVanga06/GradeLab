import * as React from 'react';
import { ArrowRight, Check, RotateCcw, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { Button } from '@/src/components/ui/button';
import { Select } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  calculateWhatIf,
  formatCredits,
  formatDelta,
  formatScore,
} from '@/src/lib/calculations';
import { Subject } from '@/src/lib/types';

const DRAFT_OPTION_ID = '__draft__';

export function WhatIfPage() {
  const {
    state,
    updateSemesterSubjects,
    setDraftSgpa,
    navigate,
    pushToast,
  } = useGradeLab();

  const policy = state.settings.policy;
  const precision = state.settings.decimalPrecision;

  const detailedSemesters = React.useMemo(
    () =>
      [...state.semesters]
        .filter((s) => s.entryMode === 'detailed' && s.subjects.length > 0)
        .sort((a, b) => a.semesterNumber - b.semesterNumber),
    [state.semesters]
  );

  const [selectedId, setSelectedId] = React.useState<string>(() =>
    detailedSemesters.length > 0
      ? detailedSemesters[detailedSemesters.length - 1].id
      : DRAFT_OPTION_ID
  );

  // Keep selectedId valid when switching between Demo Mode and real records
  React.useEffect(() => {
    if (selectedId === DRAFT_OPTION_ID) return;
    if (!detailedSemesters.some((s) => s.id === selectedId)) {
      setSelectedId(
        detailedSemesters.length > 0
          ? detailedSemesters[detailedSemesters.length - 1].id
          : DRAFT_OPTION_ID
      );
    }
  }, [detailedSemesters, selectedId]);

  const selectedSemester = React.useMemo(
    () => detailedSemesters.find((s) => s.id === selectedId) ?? null,
    [detailedSemesters, selectedId]
  );

  const originalSubjects: Subject[] = React.useMemo(() => {
    if (selectedSemester) return selectedSemester.subjects;
    return state.draftSgpa.subjects;
  }, [selectedSemester, state.draftSgpa.subjects]);

  const [simulatedSubjects, setSimulatedSubjects] = React.useState<Subject[]>(() =>
    structuredClone(originalSubjects)
  );
  const [confirmApply, setConfirmApply] = React.useState(false);

  React.useEffect(() => {
    setSimulatedSubjects(structuredClone(originalSubjects));
  }, [selectedId, originalSubjects]);

  const analysis = React.useMemo(
    () =>
      calculateWhatIf(
        state.semesters,
        selectedSemester?.id ?? DRAFT_OPTION_ID,
        originalSubjects,
        simulatedSubjects,
        policy
      ),
    [state.semesters, selectedSemester, originalSubjects, simulatedSubjects, policy]
  );

  const modifiedCount = analysis.impacts.filter((i) => i.isModified).length;

  const handleSimulatedGradeChange = (subjectId: string, letter: string) => {
    setSimulatedSubjects((prev) =>
      prev.map((s) =>
        s.id === subjectId
          ? { ...s, gradeMode: 'letter', letterGrade: letter }
          : s
      )
    );
  };

  const handleReset = () => {
    setSimulatedSubjects(structuredClone(originalSubjects));
    pushToast({ text: 'Hypothetical grades reverted to current values.', tone: 'neutral' });
  };

  const handleApplyToActual = () => {
    if (selectedSemester) {
      updateSemesterSubjects(selectedSemester.id, simulatedSubjects);
      pushToast({
        text: `Applied changes to ${selectedSemester.label}.`,
        tone: 'positive',
      });
    } else {
      setDraftSgpa({ ...state.draftSgpa, subjects: structuredClone(simulatedSubjects) });
      pushToast({
        text: 'Applied hypothetical grades to SGPA calculator draft.',
        tone: 'positive',
      });
    }
    setConfirmApply(false);
  };

  const chartData = [
    {
      metric: 'Semester SGPA',
      Current: analysis.currentSgpa.sgpa !== null ? Number(analysis.currentSgpa.sgpa.toFixed(4)) : 0,
      Simulated: analysis.simulatedSgpa.sgpa !== null ? Number(analysis.simulatedSgpa.sgpa.toFixed(4)) : 0,
    },
    ...(selectedSemester
      ? [
          {
            metric: 'Cumulative CGPA',
            Current: analysis.currentCgpa !== null ? Number(analysis.currentCgpa.toFixed(4)) : 0,
            Simulated: analysis.simulatedCgpa !== null ? Number(analysis.simulatedCgpa.toFixed(4)) : 0,
          },
        ]
      : []),
  ];

  const highestLeverage = analysis.impacts.find(
    (i) => i.subjectId === analysis.highestLeverageSubjectId
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            What-if Grade Analysis
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Sandbox mode — actual records are never modified unless you explicitly apply changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="min-w-[220px]">
            <Select
              aria-label="Select semester to analyze"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {detailedSemesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.subjects.length} subjects)
                </option>
              ))}
              <option value={DRAFT_OPTION_ID}>
                Current SGPA Draft
              </option>
            </Select>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            disabled={modifiedCount === 0}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={modifiedCount === 0}
            onClick={() => setConfirmApply(true)}
          >
            <Check className="h-3.5 w-3.5" />
            Apply to record
          </Button>
        </div>
      </div>

      {originalSubjects.length === 0 ? (
        <section className="rounded-lg border border-line bg-surface p-10 text-center">
          <h2 className="text-base font-semibold text-ink">
            No subject records available
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Add subjects in the SGPA Calculator first to test hypothetical grade changes.
          </p>
          <Button variant="primary" size="sm" className="mt-5" onClick={() => navigate('sgpa')}>
            Open SGPA Calculator
            <ArrowRight className="h-4 w-4" />
          </Button>
        </section>
      ) : (
        <>
          {/* Current vs Simulated Strip */}
          <section className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
            <div className="md:col-span-7 grid grid-cols-2 border border-line rounded-lg bg-surface divide-x divide-line overflow-hidden">
              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-ink-muted">
                  {selectedSemester ? `${selectedSemester.label} SGPA` : 'Draft SGPA'}
                </div>
                <div className="mt-2 flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-lg sm:text-xl text-ink-muted tabular-nums">
                    {formatScore(analysis.currentSgpa.sgpa, precision)}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
                  <span className="font-mono text-2xl sm:text-3xl font-semibold text-ink tabular-nums">
                    {formatScore(analysis.simulatedSgpa.sgpa, precision)}
                  </span>
                </div>
                <div className="mt-1.5 font-mono text-xs tabular-nums">
                  {analysis.sgpaDelta !== null && Math.abs(analysis.sgpaDelta) > 1e-9 ? (
                    <span className={analysis.sgpaDelta > 0 ? 'text-positive' : 'text-danger'}>
                      {formatDelta(analysis.sgpaDelta, precision)} change
                    </span>
                  ) : (
                    <span className="text-ink-muted">No change</span>
                  )}
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-ink-muted">
                  Cumulative CGPA{analysis.hasApproximateHistory ? ' (est.)' : ''}
                </div>
                {selectedSemester ? (
                  <>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2">
                      <span className="font-mono text-lg sm:text-xl text-ink-muted tabular-nums">
                        {formatScore(analysis.currentCgpa, precision)}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-ink-muted" />
                      <span className="font-mono text-2xl sm:text-3xl font-semibold text-ink tabular-nums">
                        {formatScore(analysis.simulatedCgpa, precision)}
                      </span>
                    </div>
                    <div className="mt-1.5 font-mono text-xs tabular-nums">
                      {analysis.cgpaDelta !== null && Math.abs(analysis.cgpaDelta) > 1e-9 ? (
                        <span className={analysis.cgpaDelta > 0 ? 'text-positive' : 'text-danger'}>
                          {formatDelta(analysis.cgpaDelta, precision)} change
                        </span>
                      ) : (
                        <span className="text-ink-muted">No change</span>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="mt-2 text-xs text-ink-muted leading-relaxed">
                    Save this draft as a semester to see cumulative CGPA impact.
                  </p>
                )}
              </div>
            </div>

            {/* Highest-Impact Highlight */}
            <div className="md:col-span-5 rounded-lg border border-line bg-surface p-4 sm:p-5 flex flex-col justify-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-accent">
                <TrendingUp className="h-3.5 w-3.5" />
                Highest credit-weighted leverage
              </div>
              {highestLeverage ? (
                <>
                  <div className="mt-1.5 text-base font-semibold text-ink">
                    {highestLeverage.name}
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary leading-relaxed tabular-nums">
                    {formatCredits(highestLeverage.credits)} credits ({formatScore(highestLeverage.creditSharePct, 0)}% of term) · currently{' '}
                    <span className="font-mono font-medium text-ink">
                      {highestLeverage.currentLetter}
                    </span>
                    . Raising to {policy.maxGradePoint}.0 adds up to{' '}
                    <span className="font-mono font-medium text-positive">
                      +{formatScore(highestLeverage.maxPotentialSgpaGain, precision)}
                    </span>{' '}
                    SGPA
                    {selectedSemester && (
                      <>
                        {' '}
                        (
                        <span className="font-mono font-medium text-positive">
                          +{formatScore(highestLeverage.maxPotentialCgpaGain, precision)}
                        </span>{' '}
                        CGPA)
                      </>
                    )}
                    .
                  </p>
                </>
              ) : (
                <p className="mt-1.5 text-xs text-ink-secondary">
                  All applicable subjects are already at the maximum grade point ({policy.maxGradePoint}).
                </p>
              )}
            </div>
          </section>

          {/* Subject Comparison Table */}
          <section className="rounded-lg border border-line bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">
                Subject grade simulation
              </h2>
              <span className="text-xs text-ink-muted tabular-nums">
                {modifiedCount} modified
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-line bg-subtle/60 text-left text-xs font-medium text-ink-muted">
                    <th className="py-2.5 pl-4 pr-2 w-[26%]">Subject</th>
                    <th className="py-2.5 px-2 w-[12%] text-right">Weight</th>
                    <th className="py-2.5 px-2 w-[11%] text-center">Current</th>
                    <th className="py-2.5 px-2 w-[17%]">Hypothetical</th>
                    <th className="py-2.5 px-2 w-[11%] text-right">SGPA Δ</th>
                    <th className="py-2.5 px-2 w-[11%] text-right">CGPA Δ</th>
                    <th className="py-2.5 pl-2 pr-4 w-[12%] text-right">Max gain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {analysis.impacts.map((row) => {
                    const isTop = row.subjectId === analysis.highestLeverageSubjectId;
                    const simSub = simulatedSubjects.find((s) => s.id === row.subjectId);
                    const currentSimLetter =
                      simSub?.gradeMode === 'letter'
                        ? simSub.letterGrade ?? ''
                        : policy.scale.find((g) => g.points === row.simulatedPoint)?.letter ??
                          policy.scale[0]?.letter ??
                          '';

                    return (
                      <tr
                        key={row.subjectId}
                        className={row.isModified ? 'bg-accent-soft/45' : isTop ? 'bg-subtle/40' : ''}
                      >
                        <td className="py-2.5 pl-4 pr-2">
                          <div className="font-medium text-ink">{row.name}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted mt-0.5">
                            {row.code && <span className="font-mono">{row.code}</span>}
                            {row.isHighCredit && (
                              <span className="rounded-xs bg-subtle border border-line px-1 py-px text-ink-secondary">
                                High credit
                              </span>
                            )}
                            {isTop && (
                              <span className="text-accent font-medium">Top leverage</span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums text-ink-secondary">
                          <div>{formatCredits(row.credits)} cr</div>
                          {row.creditSharePct > 0 && (
                            <div className="text-[10.5px] text-ink-muted">
                              {formatScore(row.creditSharePct, 0)}%
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono text-xs text-ink-secondary tabular-nums">
                          {row.currentLetter}
                          {row.currentPoint !== null ? ` (${row.currentPoint})` : ''}
                        </td>
                        <td className="py-2.5 px-2">
                          <Select
                            aria-label={`Simulated grade for ${row.name}`}
                            value={currentSimLetter}
                            onChange={(e) =>
                              handleSimulatedGradeChange(row.subjectId, e.target.value)
                            }
                            className="h-8 font-mono text-xs"
                          >
                            {policy.scale.map((entry) => (
                              <option key={entry.id} value={entry.letter}>
                                {entry.letter} ({entry.points})
                              </option>
                            ))}
                          </Select>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums">
                          {Math.abs(row.sgpaDelta) > 1e-9 ? (
                            <span className={row.sgpaDelta > 0 ? 'text-positive font-medium' : 'text-danger font-medium'}>
                              {formatDelta(row.sgpaDelta, precision)}
                            </span>
                          ) : (
                            <span className="text-ink-muted">0.00</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums">
                          {selectedSemester && Math.abs(row.cgpaDelta) > 1e-9 ? (
                            <span className={row.cgpaDelta > 0 ? 'text-positive font-medium' : 'text-danger font-medium'}>
                              {formatDelta(row.cgpaDelta, Math.max(precision, 3))}
                            </span>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right font-mono text-xs text-ink-secondary tabular-nums">
                          {row.maxPotentialSgpaGain > 1e-9
                            ? `+${formatScore(row.maxPotentialSgpaGain, precision)}`
                            : 'Maxed'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Before / After Comparison Chart */}
          <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-ink mb-4">
              Current vs simulated comparison
            </h2>
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-line)" vertical={false} />
                  <XAxis
                    dataKey="metric"
                    tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
                    axisLine={{ stroke: 'var(--border-line)' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, policy.maxGradePoint]}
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
                    formatter={(value) =>
                      typeof value === 'number' ? formatScore(value, precision) : '—'
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Current" fill="var(--border-strong)" radius={[4, 4, 0, 0]} maxBarSize={56} />
                  <Bar dataKey="Simulated" fill="var(--accent-primary)" radius={[4, 4, 0, 0]} maxBarSize={56} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </>
      )}

      <ConfirmDialog
        open={confirmApply}
        title="Apply simulated grades?"
        description={
          selectedSemester
            ? `This will overwrite the actual grades saved for ${selectedSemester.label} with your simulated values.`
            : 'This will overwrite the grades in your current SGPA calculator draft.'
        }
        confirmLabel="Apply changes"
        onCancel={() => setConfirmApply(false)}
        onConfirm={handleApplyToActual}
      />
    </div>
  );
}
