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
import { Badge, Input } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  calculateTargetSimulation,
  formatCredits,
  formatDelta,
  formatScore,
} from '@/src/lib/calculations';
import {
  DEMO_REMAINING_SEMESTERS,
  WORKED_TARGET_EXAMPLE,
} from '@/src/lib/constants';
import { FutureSemesterPlan } from '@/src/lib/types';

function parseFinite(raw: string, fallback: number): number {
  if (raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function TargetSimulatorPage() {
  const { state, cgpaSummary, isDemoMode, pushToast } = useGradeLab();
  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;

  const hasSavedRecords =
    cgpaSummary.cgpa !== null && cgpaSummary.totalApplicableCredits > 0;

  const buildDefaultFutureSemesters = React.useCallback((): FutureSemesterPlan[] => {
    if (isDemoMode) {
      return structuredClone(DEMO_REMAINING_SEMESTERS);
    }
    const maxTermNum = state.semesters.reduce(
      (max, s) => (s.isCumulativeBaseline ? max : Math.max(max, s.semesterNumber)),
      0
    );
    const startSem = hasSavedRecords ? maxTermNum + 1 : 5;
    const count = Math.max(
      1,
      Math.min(8, state.settings.defaultSemesterCount - startSem + 1 || 3)
    );
    const defaultSgpa = Math.min(maxGp, hasSavedRecords ? Number(cgpaSummary.cgpa!.toFixed(2)) : 9.0);
    return Array.from({ length: count }, (_, i) => ({
      semesterNumber: startSem + i,
      credits: 20,
      plannedSgpa: defaultSgpa,
    }));
  }, [isDemoMode, state.semesters, state.settings.defaultSemesterCount, hasSavedRecords, maxGp, cgpaSummary.cgpa]);

  const [useSavedRecords, setUseSavedRecords] = React.useState(hasSavedRecords);
  const [customCgpa, setCustomCgpa] = React.useState(
    hasSavedRecords ? Number(cgpaSummary.cgpa!.toFixed(4)) : 8.2
  );
  const [customCredits, setCustomCredits] = React.useState(
    hasSavedRecords ? cgpaSummary.totalApplicableCredits : 80
  );
  const [targetCgpa, setTargetCgpa] = React.useState(state.settings.targetCgpa);
  const [remainingSemesters, setRemainingSemesters] = React.useState<FutureSemesterPlan[]>(
    buildDefaultFutureSemesters
  );
  const [scenarioOffset, setScenarioOffset] = React.useState(0);

  // Re-sync cleanly when toggling into/out of Demo Mode
  React.useEffect(() => {
    setUseSavedRecords(hasSavedRecords);
    setTargetCgpa(state.settings.targetCgpa);
    setScenarioOffset(0);
    setRemainingSemesters(buildDefaultFutureSemesters());
    if (hasSavedRecords) {
      setCustomCgpa(Number(cgpaSummary.cgpa!.toFixed(4)));
      setCustomCredits(cgpaSummary.totalApplicableCredits);
    }
    // Only re-initialize when demo mode flips or saved record availability changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDemoMode]);

  const effectiveCgpa = useSavedRecords && hasSavedRecords ? cgpaSummary.cgpa! : customCgpa;
  const effectiveCredits =
    useSavedRecords && hasSavedRecords ? cgpaSummary.totalApplicableCredits : customCredits;
  const effectiveExactPoints =
    useSavedRecords && hasSavedRecords && !cgpaSummary.hasApproximateSemesters
      ? cgpaSummary.totalWeightedPoints
      : undefined;

  const isEstimatedBaseline =
    !useSavedRecords || !hasSavedRecords || cgpaSummary.hasApproximateSemesters;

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

  // Adjusted scenarios let students shift all 3 mathematical presets together
  const adjustedScenarios = React.useMemo(() => {
    const project = (sgpa: number) => {
      if (!sim.isValid || sim.remainingCredits <= 0 || sim.totalProjectedCredits <= 0) {
        return null;
      }
      return (sim.existingWeightedPoints + sim.remainingCredits * sgpa) / sim.totalProjectedCredits;
    };
    const clamp = (v: number) => Math.min(maxGp, Math.max(0, v));
    return [
      {
        key: 'conservative' as const,
        ...sim.scenarios.conservative,
        averageSgpa: clamp(sim.scenarios.conservative.averageSgpa + scenarioOffset),
        finalCgpa: project(clamp(sim.scenarios.conservative.averageSgpa + scenarioOffset)),
      },
      {
        key: 'balanced' as const,
        ...sim.scenarios.balanced,
        averageSgpa: clamp(sim.scenarios.balanced.averageSgpa + scenarioOffset),
        finalCgpa: project(clamp(sim.scenarios.balanced.averageSgpa + scenarioOffset)),
      },
      {
        key: 'ambitious' as const,
        ...sim.scenarios.ambitious,
        averageSgpa: clamp(sim.scenarios.ambitious.averageSgpa + scenarioOffset),
        finalCgpa: project(clamp(sim.scenarios.ambitious.averageSgpa + scenarioOffset)),
      },
    ];
  }, [sim, scenarioOffset, maxGp]);

  const loadWorkedExample = () => {
    setUseSavedRecords(false);
    setCustomCgpa(WORKED_TARGET_EXAMPLE.currentCgpa);
    setCustomCredits(WORKED_TARGET_EXAMPLE.completedCredits);
    setTargetCgpa(WORKED_TARGET_EXAMPLE.targetCgpa);
    setScenarioOffset(0);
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
    pushToast({
      text: `Applied ${label} scenario (${formatScore(clamped, 2)} SGPA).`,
      tone: 'neutral',
    });
  };

  const updateFutureSemCount = (count: number) => {
    if (!Number.isFinite(count)) return;
    const clamped = Math.min(10, Math.max(0, Math.round(count)));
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

  const chartData = React.useMemo(() => {
    const points: {
      name: string;
      actualCgpa: number | null;
      projectedCgpa: number | null;
    }[] = [];

    if (useSavedRecords && hasSavedRecords) {
      const validActuals = cgpaSummary.semesterSummaries.filter(
        (s) => !s.skippedDuplicate && s.cumulativeCgpa !== null && !s.hasErrors && s.applicableCredits > 0
      );
      validActuals.forEach((s, idx) => {
        const isLastActual = idx === validActuals.length - 1;
        points.push({
          name: s.isCumulativeBaseline ? 'Prior' : `Sem ${s.semesterNumber}`,
          actualCgpa: Number(s.cumulativeCgpa!.toFixed(4)),
          projectedCgpa: isLastActual ? Number(s.cumulativeCgpa!.toFixed(4)) : null,
        });
      });
    } else if (Number.isFinite(effectiveCgpa) && effectiveCredits >= 0) {
      points.push({
        name: 'Current',
        actualCgpa: Number(effectiveCgpa.toFixed(4)),
        projectedCgpa: Number(effectiveCgpa.toFixed(4)),
      });
    }

    sim.projectedSeries.forEach((p) => {
      points.push({
        name: `Sem ${p.semesterNumber} (P)`,
        actualCgpa: null,
        projectedCgpa: Number(p.projectedCgpa.toFixed(4)),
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
    <div className="space-y-4">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
            Target CGPA Simulator
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            Mathematical projections for upcoming terms — clearly separated from actual records.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadWorkedExample}>
          Load worked example (9.12 → 9.30)
        </Button>
      </div>

      {/* Input Grid + Key Result */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Baseline Inputs */}
        <section className="lg:col-span-5 surface-card p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">Baseline parameters</h2>
            {hasSavedRecords && (
              <div className="inline-flex rounded-md border border-line bg-subtle p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setUseSavedRecords(true)}
                  className={`px-2.5 py-1 rounded-sm font-medium transition-colors cursor-pointer ${useSavedRecords ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                    }`}
                >
                  Saved
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUseSavedRecords(false);
                    setCustomCgpa(Number(cgpaSummary.cgpa!.toFixed(4)));
                    setCustomCredits(cgpaSummary.totalApplicableCredits);
                  }}
                  className={`px-2.5 py-1 rounded-sm font-medium transition-colors cursor-pointer ${!useSavedRecords ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                    }`}
                >
                  Custom
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3.5">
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
                value={
                  useSavedRecords && hasSavedRecords
                    ? Number(cgpaSummary.cgpa!.toFixed(precision))
                    : customCgpa
                }
                onChange={(e) => setCustomCgpa(parseFinite(e.target.value, 0))}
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
                max={400}
                step={0.5}
                disabled={useSavedRecords && hasSavedRecords}
                value={
                  useSavedRecords && hasSavedRecords
                    ? cgpaSummary.totalApplicableCredits
                    : customCredits
                }
                onChange={(e) => setCustomCredits(Math.max(0, parseFinite(e.target.value, 0)))}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="sim-target-cgpa" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Desired CGPA
              </label>
              <Input
                id="sim-target-cgpa"
                type="number"
                min={0}
                max={maxGp}
                step={0.01}
                value={targetCgpa}
                onChange={(e) => setTargetCgpa(parseFinite(e.target.value, 0))}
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
                min={0}
                max={10}
                step={1}
                value={remainingSemesters.length}
                onChange={(e) => updateFutureSemCount(Number(e.target.value))}
                className="font-mono tabular-nums"
              />
            </div>
          </div>

          {isEstimatedBaseline && (
            <p className="text-[11.5px] text-warning leading-snug">
              Note: Baseline uses a rounded CGPA/summary value. Exact subject-level points may shift required SGPA slightly.
            </p>
          )}

          {/* Adjustable Mathematical Scenarios */}
          <div className="pt-3 border-t border-line space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-secondary">
                Mathematical scenarios
              </span>
              <span className="font-mono text-[11px] text-ink-muted tabular-nums">
                Offset: {formatDelta(scenarioOffset, 2)}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <input
                type="range"
                aria-label="Adjust scenario SGPA offset"
                className="gradelab-slider"
                min={-1}
                max={1}
                step={0.05}
                value={scenarioOffset}
                onChange={(e) => setScenarioOffset(Number(e.target.value))}
              />
              {Math.abs(scenarioOffset) > 1e-6 && (
                <button
                  type="button"
                  onClick={() => setScenarioOffset(0)}
                  className="text-[11px] text-accent hover:underline shrink-0 cursor-pointer"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {adjustedScenarios.map((sc) => (
                <button
                  key={sc.key}
                  type="button"
                  disabled={!sim.isValid || sim.remainingCredits <= 0}
                  onClick={() => applyUniformSgpa(sc.averageSgpa, sc.label)}
                  title={sc.description}
                  className="rounded-md border border-line bg-canvas px-2.5 py-2 text-left hover:border-accent hover:bg-accent-soft/40 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <div className="text-xs font-medium text-ink">{sc.label}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
                    {formatScore(sc.averageSgpa, 2)} → {formatScore(sc.finalCgpa, precision)}
                  </div>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-ink-muted">
              Click a preset to fill upcoming semesters. These are illustrative math scenarios, not predictions.
            </p>
          </div>
        </section>

        {/* Right: Feasibility & Required SGPA */}
        <section className="lg:col-span-7 surface-card p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[13.5px] font-semibold text-ink">Required performance</h2>
              {sim.feasibility === 'impossible' && (
                <Badge tone="danger">
                  <AlertCircle className="h-3 w-3" />
                  Mathematically impossible
                </Badge>
              )}
              {sim.feasibility === 'achievable' &&
                sim.requiredAverageSgpa !== null &&
                sim.requiredAverageSgpa >= maxGp * 0.9 && (
                  <Badge tone="warning">
                    <Sparkles className="h-3 w-3" />
                    Achievable · demanding ({formatScore((sim.requiredAverageSgpa / maxGp) * 100, 0)}% of scale)
                  </Badge>
                )}
              {sim.feasibility === 'achievable' &&
                sim.requiredAverageSgpa !== null &&
                sim.requiredAverageSgpa < maxGp * 0.9 && (
                  <Badge tone="positive">
                    <CheckCircle2 className="h-3 w-3" />
                    Achievable target
                  </Badge>
                )}
              {sim.feasibility === 'exact_maximum' && (
                <Badge tone="warning">
                  <Sparkles className="h-3 w-3" />
                  Requires perfect score
                </Badge>
              )}
              {sim.feasibility === 'already_achieved' && (
                <Badge tone="positive">
                  <CheckCircle2 className="h-3 w-3" />
                  Target already met
                </Badge>
              )}
              {sim.feasibility === 'completed' && (
                <Badge tone="neutral">
                  <Info className="h-3 w-3" />
                  Degree completed (0 remaining)
                </Badge>
              )}
            </div>

            {!sim.isValid ? (
              <div className="mt-4 rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger">
                {sim.errorMessage}
              </div>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-line">
                  <div>
                    <div className="text-xs text-ink-muted">Req. avg. SGPA</div>
                    <div
                      className={`mt-1 font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${sim.feasibility === 'impossible' ? 'text-danger' : 'text-ink'
                        }`}
                    >
                      {formatScore(sim.requiredAverageSgpa, precision)}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-muted tabular-nums">
                      {sim.remainingCredits > 0
                        ? `over ${formatCredits(sim.remainingCredits)} cr`
                        : 'no terms left'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Max achievable</div>
                    <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-ink tabular-nums">
                      {formatScore(sim.maxAchievableCgpa, precision)}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-muted tabular-nums">
                      {sim.remainingCredits > 0 ? `if all = ${maxGp}.00` : 'final CGPA'}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">Final projected</div>
                    <div className="mt-1 font-mono text-2xl sm:text-3xl font-semibold tracking-tight text-accent tabular-nums">
                      {formatScore(sim.plannedFinalCgpa, precision)}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-muted tabular-nums">
                      from sliders below
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-ink-muted">vs. target</div>
                    <div
                      className={`mt-1 font-mono text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ${sim.differenceFromTarget !== null && sim.differenceFromTarget >= -1e-9
                        ? 'text-positive'
                        : 'text-warning'
                        }`}
                    >
                      {formatDelta(sim.differenceFromTarget, precision)}
                    </div>
                    <div className="mt-1 text-[11px] text-ink-muted tabular-nums">
                      goal {formatScore(targetCgpa, precision)}
                    </div>
                  </div>
                </div>

                {sim.feasibility === 'completed' ? (
                  <p className="mt-4 text-xs text-ink-secondary leading-relaxed">
                    With zero remaining credits, your final cumulative CGPA is locked at{' '}
                    <span className="font-mono font-semibold text-ink tabular-nums">
                      {formatScore(sim.plannedFinalCgpa, precision)}
                    </span>{' '}
                    ({sim.differenceFromTarget !== null && sim.differenceFromTarget >= -1e-9 ? 'target met' : `${formatScore(sim.shortfallFromTarget, precision)} below target`}).
                  </p>
                ) : sim.feasibility === 'impossible' && sim.shortfallFromTarget !== null ? (
                  <p className="mt-4 text-xs text-danger leading-relaxed">
                    Even scoring {maxGp}.00 in all {formatCredits(sim.remainingCredits)} remaining credits yields a maximum CGPA of{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatScore(sim.maxAchievableCgpa, precision)}
                    </span>{' '}
                    ({formatScore(sim.shortfallFromTarget, precision)} below your target of{' '}
                    {formatScore(targetCgpa, precision)}).
                  </p>
                ) : sim.feasibility === 'already_achieved' ? (
                  <p className="mt-4 text-xs text-positive leading-relaxed">
                    Your accumulated credit points already meet your target even with 0.00 in remaining credits (minimum possible final CGPA:{' '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatScore(sim.minAchievableCgpa, precision)}
                    </span>
                    ).
                  </p>
                ) : null}

                {sim.remainingCredits > 0 && (
                  <div className="mt-4 rounded-md bg-subtle px-3.5 py-2.5 text-xs text-ink-secondary font-mono tabular-nums leading-relaxed break-words">
                    <div className="flex items-center gap-1.5 font-sans font-medium text-ink mb-1">
                      <Info className="h-3.5 w-3.5 text-ink-muted shrink-0" />
                      Exact formula breakdown
                    </div>
                    Required SGPA = ({formatScore(targetCgpa, 2)} × {formatCredits(sim.totalProjectedCredits)} − {formatScore(sim.existingWeightedPoints, 2)}) / {formatCredits(sim.remainingCredits)} = {formatScore(sim.requiredAverageSgpa, 4)}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* Trajectory Chart (Actual vs Projected) */}
      {sim.isValid && chartData.length > 0 && (
        <section className="surface-card p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[13.5px] font-semibold text-ink">
                CGPA Trajectory: Actual vs Projected
              </h2>
              <p className="text-[11.5px] text-ink-muted mt-0.5">
                Solid line represents recorded terms; dashed line represents simulated future terms.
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
                    position: 'insideBottomRight',
                    dy: -3,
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
      {remainingSemesters.length > 0 && (
        <section className="surface-card overflow-hidden">
          <div className="px-4 py-2.5 border-b border-line flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-ink">
              Future semester projections
            </h2>
            <Button
              variant="ghost"
              size="sm"
              disabled={
                !sim.isValid ||
                sim.feasibility === 'impossible' ||
                sim.feasibility === 'completed' ||
                sim.requiredAverageSgpa === null
              }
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
                  <th className="py-2.5 pl-4 pr-2 w-[18%]">Projected term</th>
                  <th className="py-2.5 px-2 w-[16%] text-right">Expected credits</th>
                  <th className="py-2.5 px-4 w-[34%]">Planned SGPA</th>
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
                        <span className="ml-1.5 text-xs font-normal text-ink-muted">(P)</span>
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
                            updateFutureSem(idx, {
                              credits: Math.max(0, parseFinite(e.target.value, 0)),
                            })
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
                                plannedSgpa: Math.min(
                                  maxGp,
                                  Math.max(0, parseFinite(e.target.value, 0))
                                ),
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
      )}
    </div>
  );
}
