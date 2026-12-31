import * as React from 'react';
import {
  ArrowRight,
  Calculator,
  Compass,
  GitCompareArrows,
  Play,
  ShieldCheck,
  Sigma,
  Target,
} from 'lucide-react';
import { QuickBaselineDialog } from '@/src/components/QuickBaselineDialog';
import { Button } from '@/src/components/ui/button';
import { Badge } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  calculateTargetSimulation,
  formatCredits,
  formatDelta,
  formatScore,
} from '@/src/lib/calculations';
import { DEMO_REMAINING_SEMESTERS } from '@/src/lib/constants';

const DashboardPerformanceChart = React.lazy(() =>
  import('@/src/components/DashboardPerformanceChart').then((m) => ({
    default: m.DashboardPerformanceChart,
  }))
);

export function DashboardPage() {
  const {
    state,
    cgpaSummary,
    navigate,
    isDemoMode,
    startDemoMode,
    openWalkthrough,
    walkthroughOpen,
  } = useGradeLab();
  const [quickBaselineOpen, setQuickBaselineOpen] = React.useState(false);

  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;
  const targetCgpa = state.settings.targetCgpa;
  const totalProgramCredits = state.settings.totalProgramCredits;

  const validSemesters = cgpaSummary.semesterSummaries.filter(
    (s) => !s.skippedDuplicate && s.sgpa !== null && !s.hasErrors && s.applicableCredits > 0
  );
  const termSemesters = validSemesters.filter((s) => !s.isCumulativeBaseline);
  const latestSem =
    termSemesters.length > 0
      ? termSemesters[termSemesters.length - 1]
      : validSemesters.length > 0
        ? validSemesters[validSemesters.length - 1]
        : null;
  const prevSem =
    termSemesters.length > 1 ? termSemesters[termSemesters.length - 2] : null;
  const sgpaChange =
    latestSem?.sgpa !== null &&
      latestSem?.sgpa !== undefined &&
      prevSem?.sgpa !== null &&
      prevSem?.sgpa !== undefined
      ? latestSem.sgpa - prevSem.sgpa
      : null;

  const gapToTarget =
    cgpaSummary.cgpa !== null ? cgpaSummary.cgpa - targetCgpa : null;

  const remainingCredits = Math.max(0, totalProgramCredits - cgpaSummary.totalApplicableCredits);

  const creditProgressPct =
    totalProgramCredits > 0
      ? Math.min(100, (cgpaSummary.totalEarnedCredits / totalProgramCredits) * 100)
      : 0;

  // Dynamically compute target feasibility from underlying data (never hardcoded)
  const targetOverview = React.useMemo(() => {
    if (cgpaSummary.cgpa === null || cgpaSummary.totalApplicableCredits <= 0) return null;
    const remPlan = isDemoMode
      ? DEMO_REMAINING_SEMESTERS
      : remainingCredits > 0
        ? [{ semesterNumber: 99, credits: remainingCredits, plannedSgpa: maxGp }]
        : [];
    return calculateTargetSimulation({
      currentCgpa: cgpaSummary.cgpa,
      completedCredits: cgpaSummary.totalApplicableCredits,
      exactExistingWeightedPoints: cgpaSummary.hasApproximateSemesters
        ? undefined
        : cgpaSummary.totalWeightedPoints,
      remainingSemesters: remPlan,
      targetCgpa,
      maxGradePoint: maxGp,
    });
  }, [cgpaSummary, isDemoMode, remainingCredits, targetCgpa, maxGp]);

  const chartData = validSemesters.map((s) => ({
    name: s.isCumulativeBaseline ? 'Prior' : `Sem ${s.semesterNumber}`,
    sgpa: Number(s.sgpa!.toFixed(4)),
    cgpa: s.cumulativeCgpa !== null ? Number(s.cumulativeCgpa.toFixed(4)) : null,
    credits: s.applicableCredits,
    isApproximate: s.isApproximate,
  }));

  const hasData = validSemesters.length > 0;

  const yMin = (() => {
    if (!hasData) return 0;
    const values = chartData
      .flatMap((d) => [d.sgpa, d.cgpa ?? d.sgpa])
      .concat(targetCgpa > 0 && targetCgpa <= maxGp ? [targetCgpa] : []);
    const lowest = Math.min(...values);
    return Math.max(0, Math.floor((lowest - 0.6) * 2) / 2);
  })();

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink">
            Academic Overview
          </h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            {hasData
              ? `${termSemesters.length > 0 ? `${termSemesters.length} semester${termSemesters.length === 1 ? '' : 's'} recorded` : 'Cumulative baseline saved'} · ${formatCredits(cgpaSummary.totalApplicableCredits)} credits completed · ${maxGp}-pt scale`
              : `Private SGPA & CGPA planner on a configurable ${maxGp}-point scale`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasData ? (
            <>
              <Button variant="primary" size="sm" onClick={() => navigate('sgpa')}>
                <Calculator className="h-3.5 w-3.5" />
                Calculate SGPA
              </Button>
              {isDemoMode && !walkthroughOpen && (
                <Button variant="outline" size="sm" onClick={() => openWalkthrough(0)}>
                  <Compass className="h-3.5 w-3.5" />
                  Replay Tour
                </Button>
              )}
              {!isDemoMode && (
                <Button variant="outline" size="sm" onClick={() => startDemoMode(true)}>
                  <Play className="h-3.5 w-3.5" />
                  Try Demo
                </Button>
              )}
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => startDemoMode(true)}>
              <Play className="h-3.5 w-3.5" />
              Try Interactive Demo
            </Button>
          )}
        </div>
      </div>

      {hasData ? (
        <>
          {/* Primary KPI Strip */}
          <section aria-label="Academic summary metrics">
            <div className="surface-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-line overflow-hidden">
              <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                    Current CGPA
                  </span>
                  <Badge tone={cgpaSummary.hasApproximateSemesters ? 'warning' : 'positive'}>
                    {cgpaSummary.hasApproximateSemesters ? 'Est.' : 'Exact'}
                  </Badge>
                </div>
                <div className="mt-1.5 font-mono text-[28px] leading-none font-semibold tracking-tight text-ink tabular-nums">
                  {formatScore(cgpaSummary.cgpa, precision)}
                </div>
                <div className="mt-1.5 text-[11.5px] text-ink-muted tabular-nums">
                  {cgpaSummary.hasApproximateSemesters
                    ? 'Includes rounded GPA input'
                    : `Out of ${maxGp}.00 scale`}
                </div>
              </div>

              <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-l lg:border-l-0 border-line flex flex-col justify-between">
                <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  {latestSem?.isCumulativeBaseline ? 'Baseline CGPA' : 'Latest SGPA'}
                </div>
                <div className="mt-1.5 font-mono text-[28px] leading-none font-semibold tracking-tight text-ink tabular-nums">
                  {formatScore(latestSem?.sgpa, precision)}
                </div>
                <div className="mt-1.5 text-[11.5px] text-ink-muted tabular-nums">
                  {latestSem ? (
                    <>
                      <span>{latestSem.isCumulativeBaseline ? 'Prior summary' : latestSem.label}</span>
                      {sgpaChange !== null && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={
                              sgpaChange > 0
                                ? 'text-positive font-medium'
                                : sgpaChange < 0
                                ? 'text-danger font-medium'
                                : 'text-ink-muted'
                            }
                          >
                            {formatDelta(sgpaChange, precision)}
                          </span>
                        </>
                      )}
                    </>
                  ) : (
                    <span>Add a semester</span>
                  )}
                </div>
              </div>

              <div className="px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col justify-between">
                <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Completed Credits
                </div>
                <div className="mt-1.5 font-mono text-[28px] leading-none font-semibold tracking-tight text-ink tabular-nums">
                  {formatCredits(cgpaSummary.totalEarnedCredits)}
                </div>
                <div className="mt-1.5 text-[11.5px] text-ink-muted tabular-nums">
                  {formatCredits(remainingCredits)} remaining · {formatScore(creditProgressPct, 0)}%
                </div>
              </div>

              <div className="px-4 py-3.5 sm:px-5 sm:py-4 border-l lg:border-l-0 border-line flex flex-col justify-between">
                <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Target CGPA
                </div>
                <div className="mt-1.5 font-mono text-[28px] leading-none font-semibold tracking-tight text-ink tabular-nums">
                  {formatScore(targetCgpa, precision)}
                </div>
                <div className="mt-1.5 text-[11.5px] text-ink-muted tabular-nums">
                  {targetOverview?.isValid && targetOverview.feasibility === 'impossible' ? (
                    <span className="text-danger font-medium">
                      Max {formatScore(targetOverview.maxAchievableCgpa, precision)}
                    </span>
                  ) : targetOverview?.isValid && targetOverview.feasibility === 'achievable' ? (
                    <span>
                      Need{' '}
                      <span className="font-mono font-medium text-ink">
                        {formatScore(targetOverview.requiredAverageSgpa, precision)}
                      </span>{' '}
                      avg
                    </span>
                  ) : gapToTarget !== null && gapToTarget >= 0 ? (
                    <span className="text-positive font-medium">
                      {formatDelta(gapToTarget, precision)} ahead
                    </span>
                  ) : (
                    <span>{formatScore(Math.abs(gapToTarget ?? 0), precision)} below target</span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Performance Chart + Progress Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <section className="lg:col-span-8 surface-card p-4 sm:p-5 flex flex-col">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-[13.5px] font-semibold text-ink">
                    Semester-wise Performance
                  </h2>
                  <p className="text-[11.5px] text-ink-muted mt-0.5">
                    Term SGPA alongside cumulative credit-weighted CGPA
                  </p>
                </div>
                <div className="flex items-center gap-3.5 text-[11.5px] text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-3.5 rounded-xs bg-accent" aria-hidden="true" />
                    SGPA
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-3.5 rounded-xs bg-positive" aria-hidden="true" />
                    Cumulative CGPA
                  </span>
                </div>
              </div>

              <div className="h-[248px] w-full min-w-0">
                <React.Suspense
                  fallback={
                    <div className="h-full w-full flex items-center justify-center text-xs text-ink-muted">
                      Loading chart…
                    </div>
                  }
                >
                  <DashboardPerformanceChart
                    data={chartData}
                    yMin={yMin}
                    maxGp={maxGp}
                    targetCgpa={targetCgpa}
                    precision={precision}
                  />
                </React.Suspense>
              </div>
            </section>

            {/* Academic Progress & Target Snapshot */}
            <section className="lg:col-span-4 surface-card p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-[13.5px] font-semibold text-ink">
                  Degree Progress
                </h2>
                <p className="text-[11.5px] text-ink-muted mt-0.5">
                  Earned credits toward your planned total
                </p>

                <div className="mt-3.5">
                  <div className="flex items-baseline justify-between text-[13px] mb-1.5">
                    <span className="font-mono font-semibold text-ink tabular-nums">
                      {formatCredits(cgpaSummary.totalEarnedCredits)} / {formatCredits(totalProgramCredits)} cr
                    </span>
                    <span className="font-mono text-xs text-ink-secondary tabular-nums">
                      {formatScore(creditProgressPct, 1)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full transition-all duration-300"
                      style={{ width: `${creditProgressPct}%` }}
                    />
                  </div>
                </div>

                <dl className="mt-4 space-y-2 border-t border-line pt-3 text-[13px]">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Remaining credits</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {formatCredits(remainingCredits)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Weighted grade points</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {formatScore(cgpaSummary.totalWeightedPoints, 2)}
                    </dd>
                  </div>
                  {targetOverview?.isValid && targetOverview.remainingCredits > 0 && (
                    <div className="flex items-center justify-between">
                      <dt className="text-ink-secondary">Req. avg. SGPA</dt>
                      <dd
                        className={`font-mono font-semibold tabular-nums ${targetOverview.feasibility === 'impossible' ? 'text-danger' : 'text-accent'
                          }`}
                      >
                        {formatScore(targetOverview.requiredAverageSgpa, precision)}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Semesters completed</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {termSemesters.length} / {state.settings.defaultSemesterCount}
                    </dd>
                  </div>
                  {cgpaSummary.hasUnequalCredits && cgpaSummary.naiveAverageSgpa !== null && (
                    <div className="flex items-center justify-between border-t border-line pt-2.5">
                      <dt className="text-ink-muted text-xs">Simple SGPA avg (unweighted)</dt>
                      <dd className="font-mono text-xs text-ink-muted tabular-nums">
                        {formatScore(cgpaSummary.naiveAverageSgpa, precision)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <Button variant="outline" size="sm" className="w-full" onClick={() => navigate('target')}>
                Open Target Simulator
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </section>
          </div>

          {/* Calculation Notes */}
          {cgpaSummary.warnings.length > 0 && (
            <div className="rounded-lg border border-line bg-elevated px-4 py-2.5 text-[11.5px] text-ink-secondary space-y-0.5">
              {cgpaSummary.warnings.map((w, idx) => (
                <p key={idx}>{w}</p>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Crisp 10-Second Onboarding Empty State */
        <section className="surface-card p-5 sm:p-7">
          <div className="max-w-2xl">
            <h2 className="text-lg sm:text-xl font-semibold tracking-[-0.02em] text-ink">
              Plan your semester grades and graduation CGPA with precision.
            </h2>
            <p className="mt-1.5 text-[13px] text-ink-secondary leading-relaxed">
              GradeLab computes exact credit-weighted SGPA/CGPA, shows what you need across remaining terms to reach your target, and lets you test grade improvements safely — entirely in your browser.
            </p>
          </div>

          <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div className="rounded-lg border border-line bg-elevated p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-accent-soft text-accent border border-accent/20">
                  <Calculator className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-[13.5px] font-semibold text-ink">Calculate my SGPA</h3>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                  Add subjects, credits, and grades for an exact credit-weighted semester result.
                </p>
              </div>
              <Button variant="primary" size="sm" className="w-full" onClick={() => navigate('sgpa')}>
                Open SGPA Calculator
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="rounded-lg border border-line bg-elevated p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-positive-soft text-positive border border-positive/20">
                  <Sigma className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-[13.5px] font-semibold text-ink">Track my CGPA</h3>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                  Start with your current CGPA and completed credits, or{' '}
                  <button
                    type="button"
                    onClick={() => navigate('cgpa')}
                    className="font-medium text-accent hover:underline cursor-pointer"
                  >
                    enter semester SGPAs
                  </button>
                  .
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setQuickBaselineOpen(true)}
              >
                Enter current CGPA
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="rounded-lg border border-accent/30 bg-accent-soft/50 p-4 flex flex-col justify-between gap-4">
              <div>
                <div className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-ink">
                  <Play className="h-4 w-4" />
                </div>
                <h3 className="mt-3 text-[13.5px] font-semibold text-ink">Explore interactive demo</h3>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                  Load a fictional B.Tech student (5 completed, 3 upcoming terms) with an optional guided tour.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="w-full border-accent/40 bg-surface hover:bg-subtle"
                onClick={() => startDemoMode(true)}
              >
                Try Interactive Demo
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11.5px] text-ink-muted border-t border-line pt-3">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-positive" />
              No sign-up required · Stored only in your browser
            </span>
            <span>Exact subject-level math kept separate from rounded GPA estimates.</span>
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section aria-label="Planning tools">
        <h2 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-2.5">
          Planning tools
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              route: 'sgpa' as const,
              title: 'SGPA Calculator',
              desc: 'Weighted grade points from subjects and credits.',
              icon: Calculator,
            },
            {
              route: 'cgpa' as const,
              title: 'CGPA Calculator',
              desc: 'Cumulative credit-weighted tracking across semesters.',
              icon: Sigma,
            },
            {
              route: 'target' as const,
              title: 'Target Simulator',
              desc: 'Required SGPA to reach your graduation goal.',
              icon: Target,
            },
            {
              route: 'what-if' as const,
              title: 'What-if Analysis',
              desc: 'Test grade changes without altering records.',
              icon: GitCompareArrows,
            },
          ].map((tool) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.route}
                type="button"
                onClick={() => navigate(tool.route)}
                className="group surface-card text-left p-3.5 hover:border-line-strong transition-colors duration-150 cursor-pointer flex flex-col gap-1"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-accent" />
                  <ArrowRight className="h-3.5 w-3.5 text-ink-muted group-hover:text-ink group-hover:translate-x-0.5 transition-all" />
                </div>
                <div className="text-[13px] font-semibold text-ink mt-1">{tool.title}</div>
                <p className="text-[11.5px] text-ink-secondary leading-relaxed">{tool.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      <QuickBaselineDialog
        open={quickBaselineOpen}
        onClose={() => setQuickBaselineOpen(false)}
      />
    </div>
  );
}
