import * as React from 'react';
import {
  ArrowRight,
  Calculator,
  Compass,
  FileBarChart2,
  Play,
  ShieldCheck,
  TrendingUp,
  Upload,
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
import { generateAcademicAnalysis } from '@/src/lib/intelligence';

const DashboardPerformanceChart = React.lazy(() =>
  import('@/src/components/DashboardPerformanceChart').then((m) => ({
    default: m.DashboardPerformanceChart,
  }))
);

export function OverviewPage() {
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
    latestSem?.sgpa != null && prevSem?.sgpa != null
      ? latestSem.sgpa - prevSem.sgpa
      : null;

  const remainingCredits = Math.max(0, totalProgramCredits - cgpaSummary.totalApplicableCredits);
  const creditProgressPct =
    totalProgramCredits > 0
      ? Math.min(100, (cgpaSummary.totalEarnedCredits / totalProgramCredits) * 100)
      : 0;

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

  const analysis = React.useMemo(
    () => generateAcademicAnalysis(state.semesters, state.settings.policy),
    [state.semesters, state.settings.policy]
  );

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

  if (!hasData) {
    /* Welcoming 5-second first-time experience */
    return (
      <div className="py-4 sm:py-8 lg:py-12 max-w-4xl mx-auto space-y-8">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-secondary">
            <ShieldCheck className="h-3.5 w-3.5 text-positive" />
            Private · Runs entirely in your browser
          </div>
          <h1 className="font-display text-3xl sm:text-[42px] font-bold tracking-[-0.035em] leading-[1.1] text-ink">
            Your academic journey,{' '}
            <span className="text-accent">clearly mapped.</span>
          </h1>
          <p className="text-[15px] sm:text-base text-ink-secondary leading-relaxed max-w-2xl">
            Upload your result to understand what it means, simulate what-if grades, and see exactly what it takes to reach your graduation goal.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() => navigate('results', 'import')}
            >
              <Upload className="h-4 w-4" />
              Upload my result
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => navigate('calculate', 'sgpa')}
            >
              <Calculator className="h-4 w-4" />
              Calculate my GPA
            </Button>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => startDemoMode(true)}
            >
              <Play className="h-4 w-4" />
              Explore interactive demo
            </Button>
          </div>
        </div>

        {/* Clean open editorial 3-column capability strip (not heavy identical boxes) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-line">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              01 · Understand
            </div>
            <h2 className="text-sm font-semibold text-ink">Import &amp; verify results</h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              PDFs, photos, spreadsheets, DOCX, or pasted portal text — independently checked against credit-weighted math.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              02 · Explore
            </div>
            <h2 className="text-sm font-semibold text-ink">Test what-if grades</h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              See which courses shifted your SGPA most and what your CGPA could have been with better grades.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              03 · Plan
            </div>
            <h2 className="text-sm font-semibold text-ink">Plan your next semester</h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Calculate exact SGPAs for maintaining, improving, or reaching your graduation CGPA milestone.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-ink-muted">
          <button
            type="button"
            onClick={() => setQuickBaselineOpen(true)}
            className="text-ink-secondary hover:text-accent underline underline-offset-4 cursor-pointer"
          >
            Already know your CGPA? Start with a quick baseline
          </button>
          <span>No sign-up or API keys required.</span>
        </div>

        <QuickBaselineDialog
          open={quickBaselineOpen}
          onClose={() => setQuickBaselineOpen(false)}
        />
      </div>
    );
  }

  const nextAction =
    analysis.failedSubjects.length > 0
      ? {
          title: 'Review failed course policy',
          detail: 'Confirm repeat and backlog weighting in Settings so your CGPA matches your transcript.',
          label: 'Open Settings',
          action: () => navigate('settings'),
        }
      : targetOverview?.isValid && targetOverview.feasibility === 'impossible'
      ? {
          title: 'Adjust your graduation target',
          detail: `At ${formatCredits(remainingCredits)} remaining credits, max achievable CGPA is ${formatScore(targetOverview.maxAchievableCgpa, precision)}.`,
          label: 'Open roadmap',
          action: () => navigate('plan', 'roadmap'),
        }
      : {
          title: 'Plan your next semester',
          detail:
            targetOverview?.isValid && targetOverview.requiredAverageSgpa !== null
              ? `Averaging ${formatScore(targetOverview.requiredAverageSgpa, precision)} SGPA over remaining credits reaches ${formatScore(targetCgpa, precision)}.`
              : 'Check what you need next term to maintain or lift your CGPA.',
          label: 'Plan ahead',
          action: () => navigate('plan', 'next'),
        };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-line">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink">
            Your academic journey
          </h1>
          <p className="mt-1 text-xs text-ink-muted">
            {termSemesters.length > 0
              ? `${termSemesters.length} semester${termSemesters.length === 1 ? '' : 's'} · ${formatCredits(cgpaSummary.totalApplicableCredits)} credits completed · ${maxGp}-pt scale`
              : `Cumulative baseline · ${formatCredits(cgpaSummary.totalApplicableCredits)} credits`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="primary" size="sm" onClick={() => navigate('results', 'import')}>
            <Upload className="h-3.5 w-3.5" />
            Upload result
          </Button>
          {isDemoMode && !walkthroughOpen && (
            <Button variant="outline" size="sm" onClick={() => openWalkthrough(0)}>
              <Compass className="h-3.5 w-3.5" />
              Guide
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => navigate('report')}>
            <FileBarChart2 className="h-3.5 w-3.5" />
            Report
          </Button>
        </div>
      </div>

      {/* Hero Metrics Row — open typographic hairline layout */}
      <section aria-label="Academic summary" className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-5 py-1">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-ink-muted">Current CGPA</span>
            <Badge tone={cgpaSummary.hasApproximateSemesters ? 'warning' : 'positive'}>
              {cgpaSummary.hasApproximateSemesters ? 'Est.' : 'Exact'}
            </Badge>
          </div>
          <div className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-ink tabular-nums">
            {formatScore(cgpaSummary.cgpa, precision)}
          </div>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            Out of {maxGp}.00 scale
          </p>
        </div>

        <div>
          <div className="text-xs font-medium text-ink-muted">
            {latestSem?.isCumulativeBaseline ? 'Baseline CGPA' : 'Latest result'}
          </div>
          <div className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-ink tabular-nums">
            {formatScore(latestSem?.sgpa, precision)}
          </div>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {latestSem?.isCumulativeBaseline ? 'Prior summary' : latestSem?.label}
            {sgpaChange !== null && (
              <>
                {' · '}
                <span className={sgpaChange >= 0 ? 'text-positive font-medium' : 'text-danger font-medium'}>
                  {formatDelta(sgpaChange, precision)}
                </span>
              </>
            )}
          </p>
        </div>

        <div>
          <div className="text-xs font-medium text-ink-muted">Credits completed</div>
          <div className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-ink tabular-nums">
            {formatCredits(cgpaSummary.totalEarnedCredits)}
          </div>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {formatCredits(remainingCredits)} remaining · {formatScore(creditProgressPct, 0)}%
          </p>
        </div>

        <div>
          <div className="text-xs font-medium text-ink-muted">Graduation target</div>
          <div className="mt-1.5 font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-accent tabular-nums">
            {formatScore(targetCgpa, precision)}
          </div>
          <p className="mt-1 text-xs text-ink-muted tabular-nums">
            {targetOverview?.isValid && targetOverview.feasibility === 'impossible' ? (
              <span className="text-danger font-medium">
                Max {formatScore(targetOverview.maxAchievableCgpa, precision)}
              </span>
            ) : targetOverview?.isValid && targetOverview.requiredAverageSgpa !== null && targetOverview.remainingCredits > 0 ? (
              <span>Need {formatScore(targetOverview.requiredAverageSgpa, precision)} avg SGPA</span>
            ) : (
              <span>On track</span>
            )}
          </p>
        </div>
      </section>

      {/* Main Chart + Next Recommended Action */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <section className="lg:col-span-8 surface-card p-5 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Performance trend</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Term SGPA alongside cumulative credit-weighted CGPA
              </p>
            </div>
            <div className="flex items-center gap-3.5 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-3.5 rounded-xs bg-accent" aria-hidden="true" />
                SGPA
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-3.5 rounded-xs bg-positive" aria-hidden="true" />
                CGPA
              </span>
            </div>
          </div>

          <div className="h-[250px] w-full min-w-0">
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

        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Next Recommended Action */}
          <section className="surface-card p-5 flex-1 flex flex-col justify-between gap-4 bg-elevated/45">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-accent">
                <TrendingUp className="h-3.5 w-3.5" />
                Recommended next step
              </div>
              <h2 className="text-base font-semibold text-ink">{nextAction.title}</h2>
              <p className="text-xs text-ink-secondary leading-relaxed">{nextAction.detail}</p>
            </div>
            <Button variant="primary" size="sm" className="w-full" onClick={nextAction.action}>
              {nextAction.label}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </section>

          {/* Compact Degree Progress */}
          <section className="surface-card p-5 space-y-3">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-semibold text-ink">Degree progress</span>
              <span className="text-ink-muted tabular-nums">
                {formatCredits(cgpaSummary.totalEarnedCredits)} / {formatCredits(totalProgramCredits)} cr
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-300"
                style={{ width: `${creditProgressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-ink-muted pt-1">
              <button
                type="button"
                onClick={() => navigate('results', 'analysis')}
                className="hover:text-ink cursor-pointer"
              >
                Read full analysis →
              </button>
              <button
                type="button"
                onClick={() => navigate('results', 'what-if')}
                className="hover:text-ink cursor-pointer"
              >
                Test what-if →
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Latest Insight Row (concise, progressive) */}
      {analysis.insights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-line">
          {analysis.insights.slice(0, 2).map((ins) => (
            <div key={ins.id} className="space-y-0.5">
              <div className="text-[13px] font-semibold text-ink">{ins.title}</div>
              <p className="text-xs text-ink-secondary leading-relaxed">{ins.detail}</p>
            </div>
          ))}
        </div>
      )}

      <QuickBaselineDialog
        open={quickBaselineOpen}
        onClose={() => setQuickBaselineOpen(false)}
      />
    </div>
  );
}
