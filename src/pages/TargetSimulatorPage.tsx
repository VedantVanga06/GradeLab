import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  calculateTargetSimulation,
  formatCredits,
  formatScore,
} from '@/src/lib/calculations';
import { WORKED_TARGET_EXAMPLE } from '@/src/lib/constants';
import { FutureSemesterPlan } from '@/src/lib/types';

export function TargetSimulatorPage() {
  const { state, cgpaSummary, pushToast } = useGradeLab();
  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;

  const hasSavedRecords =
    cgpaSummary.cgpa !== null && cgpaSummary.totalApplicableCredits > 0;

  const [useSavedRecords, setUseSavedRecords] = React.useState(hasSavedRecords);
  const [customCgpa, setCustomCgpa] = React.useState(
    hasSavedRecords ? Number(cgpaSummary.cgpa!.toFixed(4)) : 8.2
  );
  const [customCredits, setCustomCredits] = React.useState(
    hasSavedRecords ? cgpaSummary.totalApplicableCredits : 80
  );
  const [targetCgpa, setTargetCgpa] = React.useState(state.settings.targetCgpa);
  const [remainingSemesters, setRemainingSemesters] = React.useState<FutureSemesterPlan[]>(() => {
    const startSem = hasSavedRecords
      ? Math.max(...state.semesters.map((s) => s.semesterNumber), 0) + 1
      : 5;
    const count = Math.max(1, Math.min(8, state.settings.defaultSemesterCount - startSem + 1 || 3));
    return Array.from({ length: count }, (_, i) => ({
      semesterNumber: startSem + i,
      credits: 20,
      plannedSgpa: Math.min(maxGp, 9.0),
    }));
  });

  // Sync automatically if user flips back to "Use saved records"
  const effectiveCgpa = useSavedRecords && hasSavedRecords ? cgpaSummary.cgpa! : customCgpa;
  const effectiveCredits =
    useSavedRecords && hasSavedRecords ? cgpaSummary.totalApplicableCredits : customCredits;
  const effectiveExactPoints =
    useSavedRecords && hasSavedRecords && !cgpaSummary.hasApproximateSemesters
      ? cgpaSummary.totalWeightedPoints
      : undefined;

  const sim = React.useMemo(
    () =>
      calculateTargetSimulation({
        currentCgpa: effectiveCgpa,
        completedCredits: effectiveCredits,
        exactExistingWeightedPoints: effectiveExactPoints,
        remainingSemesters,
        targetCgpa,
        maxGradePoint: maxGp,
      }),
    [effectiveCgpa, effectiveCredits, effectiveExactPoints, remainingSemesters, targetCgpa, maxGp]
  );

  const loadWorkedExample = () => {
    setUseSavedRecords(false);
    setCustomCgpa(WORKED_TARGET_EXAMPLE.currentCgpa);
    setCustomCredits(WORKED_TARGET_EXAMPLE.completedCredits);
    setTargetCgpa(WORKED_TARGET_EXAMPLE.targetCgpa);
    setRemainingSemesters(structuredClone(WORKED_TARGET_EXAMPLE.remainingSemesters));
    pushToast({
      text: 'Loaded worked example: 100 credits @ 9.12 + 60 remaining → target 9.30.',
      tone: 'neutral',
    });
  };

  const applyUniformSgpa = (sgpa: number, label: string) => {
    const clamped = Math.min(maxGp, Math.max(0, Number(sgpa.toFixed(2))));
    setRemainingSemesters((prev) =>
      prev.map((sem) => ({ ...sem, plannedSgpa: clamped }))
    );
    pushToast({ text: `Applied ${label} scenario (${formatScore(clamped, 2)} SGPA).`, tone: 'neutral' });
  };

  const updateFutureSemCount = (count: number) => {
    const clamped = Math.min(10, Math.max(1, count));
    setRemainingSemesters((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) return prev.slice(0, clamped);
      const last = prev[prev.length - 1];
      const next: FutureSemesterPlan[] = [...prev];
      for (let i = prev.length; i < clamped; i++) {
        next.push({
          semesterNumber: (last?.semesterNumber ?? 4) + (i - prev.length + 1),
          credits: last?.credits ?? 20,
          plannedSgpa: last?.plannedSgpa ?? Math.min(maxGp, 8.5),
        });
      }
      return next;
    });
  };

  const updateFutureSem = (idx: number, patch: Partial<FutureSemesterPlan>) => {
    setRemainingSemesters((prev) =>
      prev.map((sem, i) => (i === idx ? { ...sem, ...patch } : sem))
    );
  };

  // Build trajectory chart combining Actual + Projected points distinctly
  const chartData = React.useMemo(() => {
    const points: {
      name: string;
      actualCgpa: number | null;
      projectedCgpa: number | null;
      kind: 'Actual' | 'Projected';
    }[] = [];

    if (useSavedRecords && hasSavedRecords) {
      const validActuals = cgpaSummary.semesterSummaries.filter(
        (s) => s.cumulativeCgpa !== null && !s.hasErrors && s.applicableCredits > 0
      );
      validActuals.forEach((s, idx) => {
        const isLastActual = idx === validActuals.length - 1;
        points.push({
          name: `Sem ${s.semesterNumber}`,
          actualCgpa: Number(s.cumulativeCgpa!.toFixed(4)),
          projectedCgpa: isLastActual ? Number(s.cumulativeCgpa!.toFixed(4)) : null,
          kind: 'Actual',
        });
      });
    } else if (Number.isFinite(effectiveCgpa) && effectiveCredits >= 0) {
      points.push({
        name: 'Current',
        actualCgpa: Number(effectiveCgpa.toFixed(4)),
        projectedCgpa: Number(effectiveCgpa.toFixed(4)),
        kind: 'Actual',
      });
    }

    sim.projectedSeries.forEach((p) => {
      points.push({
        name: `Sem ${p.semesterNumber} (P)`,
        actualCgpa: null,
        projectedCgpa: Number(p.projectedCgpa.toFixed(4)),
        kind: 'Projected',
      });
    });

    return points;
  }, [useSavedRecords, hasSavedRecords, cgpaSummary.semesterSummaries, effectiveCgpa, effectiveCredits, sim.projectedSeries]);

  const yDomainMin = React.useMemo(() => {
    const vals = chartData
      .flatMap((d) => [d.actualCgpa, d.projectedCgpa])
      .filter((v): v is number => v !== null);
    vals.push(targetCgpa);
    if (vals.length === 0) return 0;
    return Math.max(0, Math.floor((Math.min(...vals) - 0.5) * 2) / 2);
  }, [chartData, targetCgpa]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Target CGPA Simulator
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Projections are clearly separated from your actual academic records.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadWorkedExample}>
          Load worked example (9.12 → 9.30)
        </Button>
      </div>

      {/* Input Grid + Key Result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Simulation Inputs */}
        <section className="lg:col-span-5 rounded-lg border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">Baseline parameters</h2>
            {hasSavedRecords && (
              <div className="inline-flex rounded-md border border-line bg-subtle p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setUseSavedRecords(true)}
                  className={`px-2.5 py-1 rounded-sm font-medium transition-colors cursor-pointer ${
                    useSavedRecords ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Saved
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseSavedRecords(false);
                    setCustomCgpa(Number(cgpaSummary.cgpa!.toFixed(2)));
                    setCustomCredits(cgpaSummary.totalApplicableCredits);
                  }}
                  className={`px-2.5 py-1 rounded-sm font-medium transition-colors cursor-pointer ${
                    !useSavedRecords ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Custom
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="sim-current-cgpa" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Current CGPA
              </label>
              <Input
                id="sim-current-cgpa"
                type="number"
                min={0}
                max={maxGp}
                step={0.01}
                disabled={useSavedRecords && hasSavedRecords}
                value={useSavedRecords && hasSavedRecords ? Number(cgpaSummary.cgpa!.toFixed(precision)) : customCgpa}
                onChange={(e) => setCustomCgpa(Number(e.target.value))}
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="sim-completed-credits" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Completed credits
              </label>
              <Input
                id="sim-completed-credits"
                type="number"
                min={0}
                max={300}
                step={0.5}
                disabled={useSavedRecords && hasSavedRecords}
                value={useSavedRecords && hasSavedRecords ? cgpaSummary.totalApplicableCredits : customCredits}
                onChange={(e) => setCustomCredits(Number(e.target.value))}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="sim-target-cgpa" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Desired graduation CGPA
              </label>
              <Input
                id="sim-target-cgpa"
                type="number"
                min={0}
                max={maxGp}
                step={0.01}
                value={targetCgpa}
                onChange={(e) => setTargetCgpa(Number(e.target.value))}
                className="font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="sim-sem-count" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Remaining semesters
              </label>
              <Input
                id="sim-sem-count"
                type="number"
                min={1}
                max={10}
                step={1}
                value={remainingSemesters.length}
                onChange={(e) => updateFutureSemCount(Number(e.target.value))}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-line">
            <div className="text-xs font-medium text-ink-secondary mb-2.5">
              Apply scenario preset
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: 'realistic' as const, data: sim.scenarios.realistic },
                { key: 'optimistic' as const, data: sim.scenarios.optimistic },
                { key: 'maximum' as const, data: sim.scenarios.maximum },
              ].map(({ key, data }) => (
                <button
                  key={key}
                  type="button"
                  disabled={!sim.isValid}
                  onClick={() => applyUniformSgpa(data.averageSgpa, data.label)}
                  className="rounded-md border border-line bg-canvas px-3 py-2 text-left hover:border-accent hover:bg-accent-soft/40 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="text-xs font-medium text-ink">{data.label}</div>
                  <div className="mt-0.5 font-mono text-xs text-ink-secondary tabular-nums">
                    {formatScore(data.averageSgpa, 2)} → {formatScore(data.finalCgpa, precision)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Right: Feasibility & Required SGPA */}
        <section className="lg:col-span-7 rounded-lg border border-line bg-surface p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-ink">Required performance</h2>
              {sim.feasibility === 'impossible' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-danger">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Mathematically impossible
                </span>
              )}
              {sim.feasibility === 'achievable' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-positive">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Achievable target
                </span>
              )}
              {sim.feasibility === 'exact_maximum' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-warning">
                  <Sparkles className="h-3.5 w-3.5" />
                  Requires perfect score
                </span>
              )}
              {sim.feasibility === 'already_achieved' && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-positive">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Target already met
                </span>
              )}
            </div>

            {!sim.isValid ? (
              <div className="mt-4 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
                {sim.errorMessage}
              </div>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-5 pb-5 border-b border-line">
                  <div>
                    <div className="text-xs text-ink-muted">Required avg. SGPA</div>
                    <div
                      className={`mt-1 font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                        sim.feasibility === 'impossible' ? 'text-danger' : 'text-ink'
                      }`}
                    >
                      {formatScore(sim.requiredAverageSgpa, precision)}
                    </div>
                    <div className="mt-1 text-xs text-ink-muted tabular-nums">
                      across {formatCredits(sim.remainingCredits)} credits
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Max achievable CGPA</div>
                    <div className="mt-1 font-mono text-3xl font-semibold tracking-tight text-ink tabular-nums">
                      {formatScore(sim.maxAchievableCgpa, precision)}
                    </div>
                    <div className="mt-1 text-xs text-ink-muted tabular-nums">
                      if all future SGPAs = {maxGp}.00
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Your plan’s final CGPA</div>
                    <div className="mt-1 font-mono text-3xl font-semibold tracking-tight text-accent tabular-nums">
                      {formatScore(sim.plannedFinalCgpa, precision)}
                    </div>
                    <div className="mt-1 text-xs text-ink-muted tabular-nums">
                      from sliders below
                    </div>
                  </div>
                </div>

                {sim.feasibility === 'impossible' && sim.shortfallFromTarget !== null && (
                  <p className="mt-4 text-xs text-danger leading-relaxed">
                    Even scoring {maxGp}.00 in all {formatCredits(sim.remainingCredits)} remaining credits yields a maximum CGPA of{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatScore(sim.maxAchievableCgpa, precision)}
                    </span>{' '}
                    ({formatScore(sim.shortfallFromTarget, precision)} below your target of{' '}
                    {formatScore(targetCgpa, precision)}).
                  </p>
                )}

                <div className="mt-4 rounded-md bg-subtle px-3.5 py-2.5 text-xs text-ink-secondary font-mono tabular-nums leading-relaxed">
                  <div className="flex items-center gap-1.5 font-sans font-medium text-ink mb-1">
                    <Info className="h-3.5 w-3.5 text-ink-muted" />
                    Exact formula breakdown
                  </div>
                  Required SGPA = ({formatScore(targetCgpa, 2)} × {formatCredits(sim.totalProjectedCredits)} − {formatScore(sim.existingWeightedPoints, 2)}) / {formatCredits(sim.remainingCredits)} = {formatScore(sim.requiredAverageSgpa, 4)}
                </div>
              </>
            )}
          </div>
        </section>
      </div>

      {/* Trajectory Chart (Actual vs Projected) */}
      {sim.isValid && chartData.length > 0 && (
        <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-ink">
                CGPA Trajectory: Actual vs Projected
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Solid line represents recorded semesters; dashed line represents simulated future semesters.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-ink-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-ink" aria-hidden="true" />
                Actual
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-accent" aria-hidden="true" />
                Projected
              </span>
            </div>
          </div>

          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-line)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: 'var(--text-muted)' }}
                  axisLine={{ stroke: 'var(--border-line)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[yDomainMin, maxGp]}
                  tick={{ fontSize: 12, fill: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-line)',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                  formatter={(value, name) => [
                    typeof value === 'number' ? formatScore(value, precision) : '—',
                    name === 'actualCgpa' ? 'Actual CGPA' : 'Projected CGPA',
                  ]}
                />
                <ReferenceLine
                  y={targetCgpa}
                  stroke="var(--status-positive)"
                  strokeDasharray="4 4"
                  label={{
                    value: `Target ${formatScore(targetCgpa, 2)}`,
                    position: 'insideTopRight',
                    fill: 'var(--status-positive)',
                    fontSize: 11,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="actualCgpa"
                  stroke="var(--text-primary)"
                  strokeWidth={2.2}
                  dot={{ r: 3.5, fill: 'var(--text-primary)' }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="projectedCgpa"
                  stroke="var(--accent-primary)"
                  strokeWidth={2.2}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: 'var(--accent-primary)' }}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Individual Future Semester Adjustment Table */}
      <section className="rounded-lg border border-line bg-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">
            Future semester projections
          </h2>
          <Button
            variant="ghost"
            size="sm"
            disabled={!sim.isValid || sim.feasibility === 'impossible' || sim.requiredAverageSgpa === null}
            onClick={() => {
              if (sim.requiredAverageSgpa !== null) {
                applyUniformSgpa(
                  Math.max(0, Math.min(maxGp, sim.requiredAverageSgpa)),
                  'Exact target'
                );
              }
            }}
          >
            Fill required average SGPA
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle/60 text-left text-xs font-medium text-ink-muted">
                <th className="py-2.5 pl-4 pr-2 w-[16%]">Projected term</th>
                <th className="py-2.5 px-2 w-[16%] text-right">Expected credits</th>
                <th className="py-2.5 px-4 w-[36%]">Planned SGPA</th>
                <th className="py-2.5 px-2 w-[16%] text-right">Cum. credits</th>
                <th className="py-2.5 pl-2 pr-4 w-[16%] text-right">Projected CGPA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {remainingSemesters.map((sem, idx) => {
                const proj = sim.projectedSeries[idx];
                return (
                  <tr key={idx}>
                    <td className="py-3 pl-4 pr-2 font-medium text-ink">
                      Semester {sem.semesterNumber}
                      <span className="ml-1.5 text-xs font-normal text-ink-muted">(Projected)</span>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <Input
                        aria-label={`Semester ${sem.semesterNumber} expected credits`}
                        type="number"
                        min={0}
                        max={60}
                        step={0.5}
                        value={sem.credits}
                        onChange={(e) =>
                          updateFutureSem(idx, { credits: Math.max(0, Number(e.target.value)) })
                        }
                        className="h-8 w-20 ml-auto font-mono text-right tabular-nums text-sm"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <input
                          aria-label={`Semester ${sem.semesterNumber} planned SGPA slider`}
                          type="range"
                          className="gradelab-slider"
                          min={0}
                          max={maxGp}
                          step={0.05}
                          value={sem.plannedSgpa}
                          onChange={(e) =>
                            updateFutureSem(idx, { plannedSgpa: Number(e.target.value) })
                          }
                        />
                        <Input
                          aria-label={`Semester ${sem.semesterNumber} planned SGPA`}
                          type="number"
                          min={0}
                          max={maxGp}
                          step={0.01}
                          value={sem.plannedSgpa}
                          onChange={(e) =>
                            updateFutureSem(idx, {
                              plannedSgpa: Math.min(maxGp, Math.max(0, Number(e.target.value))),
                            })
                          }
                          className="h-8 w-20 shrink-0 font-mono text-right tabular-nums text-sm"
                        />
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-ink-secondary tabular-nums">
                      {proj ? formatCredits(proj.cumulativeCredits) : '—'}
                    </td>
                    <td className="py-3 pl-2 pr-4 text-right font-mono font-semibold text-accent tabular-nums">
                      {proj ? formatScore(proj.projectedCgpa, precision) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
