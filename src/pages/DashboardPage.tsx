import {
  ArrowRight,
  Calculator,
  GitCompareArrows,
  Sigma,
  Target,
} from 'lucide-react';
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
import { useGradeLab } from '@/src/context/GradeLabContext';
import {
  formatCredits,
  formatDelta,
  formatScore,
} from '@/src/lib/calculations';

export function DashboardPage() {
  const { state, cgpaSummary, navigate, loadSampleData } = useGradeLab();
  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;
  const targetCgpa = state.settings.targetCgpa;
  const totalProgramCredits = state.settings.totalProgramCredits;

  const validSemesters = cgpaSummary.semesterSummaries.filter(
    (s) => s.sgpa !== null && !s.hasErrors && s.applicableCredits > 0
  );
  const latestSem =
    validSemesters.length > 0 ? validSemesters[validSemesters.length - 1] : null;
  const prevSem =
    validSemesters.length > 1 ? validSemesters[validSemesters.length - 2] : null;
  const sgpaChange =
    latestSem?.sgpa !== null &&
    latestSem?.sgpa !== undefined &&
    prevSem?.sgpa !== null &&
    prevSem?.sgpa !== undefined
      ? latestSem.sgpa - prevSem.sgpa
      : null;

  const gapToTarget =
    cgpaSummary.cgpa !== null ? cgpaSummary.cgpa - targetCgpa : null;

  const creditProgressPct =
    totalProgramCredits > 0
      ? Math.min(100, (cgpaSummary.totalEarnedCredits / totalProgramCredits) * 100)
      : 0;

  const chartData = validSemesters.map((s) => ({
    name: `Sem ${s.semesterNumber}`,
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
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Academic Overview
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {hasData
              ? `${validSemesters.length} semester${validSemesters.length === 1 ? '' : 's'} recorded · ${formatCredits(cgpaSummary.totalApplicableCredits)} applicable credits · ${maxGp}-point scale`
              : `Credit-based ${maxGp}-point academic tracker and planner`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="primary" onClick={() => navigate('sgpa')}>
            <Calculator className="h-4 w-4" />
            Calculate SGPA
          </Button>
          {!hasData && (
            <Button variant="outline" onClick={loadSampleData}>
              Explore sample data
            </Button>
          )}
        </div>
      </div>

      {/* Primary KPI Strip — Single-level hairline dividers */}
      <section aria-label="Academic summary metrics">
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-line rounded-lg bg-surface divide-y lg:divide-y-0 lg:divide-x divide-line">
          <div className="p-5 sm:p-6">
            <div className="text-xs font-medium text-ink-muted">Current CGPA</div>
            <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-ink tabular-nums">
              {formatScore(cgpaSummary.cgpa, precision)}
            </div>
            <div className="mt-1.5 text-xs text-ink-secondary tabular-nums">
              {cgpaSummary.hasApproximateSemesters ? (
                <span className="text-warning">Approx. (rounded SGPA input)</span>
              ) : cgpaSummary.cgpa !== null ? (
                <span>Out of {maxGp}.00 · Exact</span>
              ) : (
                <span>No semesters saved</span>
              )}
            </div>
          </div>

          <div className="p-5 sm:p-6 border-l lg:border-l-0 border-line">
            <div className="text-xs font-medium text-ink-muted">Latest SGPA</div>
            <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-ink tabular-nums">
              {formatScore(latestSem?.sgpa, precision)}
            </div>
            <div className="mt-1.5 text-xs text-ink-secondary tabular-nums">
              {latestSem ? (
                <>
                  <span>{latestSem.label}</span>
                  {sgpaChange !== null && (
                    <>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          sgpaChange > 0
                            ? 'text-positive'
                            : sgpaChange < 0
                            ? 'text-danger'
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

          <div className="p-5 sm:p-6">
            <div className="text-xs font-medium text-ink-muted">Completed Credits</div>
            <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-ink tabular-nums">
              {formatCredits(cgpaSummary.totalEarnedCredits)}
            </div>
            <div className="mt-1.5 text-xs text-ink-secondary tabular-nums">
              {formatScore(creditProgressPct, 0)}% of {formatCredits(totalProgramCredits)} planned
            </div>
          </div>

          <div className="p-5 sm:p-6 border-l lg:border-l-0 border-line">
            <div className="text-xs font-medium text-ink-muted">Target CGPA</div>
            <div className="mt-2 font-mono text-3xl font-semibold tracking-tight text-ink tabular-nums">
              {formatScore(targetCgpa, precision)}
            </div>
            <div className="mt-1.5 text-xs text-ink-secondary tabular-nums">
              {gapToTarget !== null ? (
                gapToTarget >= 0 ? (
                  <span className="text-positive">
                    {formatDelta(gapToTarget, precision)} ahead of target
                  </span>
                ) : (
                  <span>{formatScore(Math.abs(gapToTarget), precision)} below target</span>
                )
              ) : (
                <span>Configurable in Settings</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {hasData ? (
        <>
          {/* Performance Chart + Progress Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-8 rounded-lg border border-line bg-surface p-5 sm:p-6 flex flex-col">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    Semester-wise Performance
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    SGPA by term alongside cumulative credit-weighted CGPA
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-ink-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-4 rounded-xs bg-accent" aria-hidden="true" />
                    SGPA
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-4 rounded-xs bg-positive" aria-hidden="true" />
                    Cumulative CGPA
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
                      domain={[yMin, maxGp]}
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
                        boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                      }}
                      formatter={(value, name) => [
                        typeof value === 'number' ? formatScore(value, precision) : '—',
                        name === 'sgpa' ? 'SGPA' : 'Cumulative CGPA',
                      ]}
                    />
                    <ReferenceLine
                      y={targetCgpa}
                      stroke="var(--text-muted)"
                      strokeDasharray="4 4"
                      label={{
                        value: `Target ${formatScore(targetCgpa, 2)}`,
                        position: 'insideTopRight',
                        fill: 'var(--text-muted)',
                        fontSize: 11,
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="sgpa"
                      stroke="var(--accent-primary)"
                      strokeWidth={2.2}
                      dot={{ r: 3.5, fill: 'var(--accent-primary)' }}
                      activeDot={{ r: 5 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="cgpa"
                      stroke="var(--status-positive)"
                      strokeWidth={2}
                      dot={{ r: 3, fill: 'var(--status-positive)' }}
                      activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Academic Progress Overview */}
            <section className="lg:col-span-4 rounded-lg border border-line bg-surface p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Degree Progress
                </h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Earned credits toward your planned total
                </p>

                <div className="mt-5">
                  <div className="flex items-baseline justify-between text-sm mb-2">
                    <span className="font-mono font-semibold text-ink tabular-nums">
                      {formatCredits(cgpaSummary.totalEarnedCredits)} / {formatCredits(totalProgramCredits)} credits
                    </span>
                    <span className="font-mono text-xs text-ink-secondary tabular-nums">
                      {formatScore(creditProgressPct, 1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-subtle overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full transition-all duration-300"
                      style={{ width: `${creditProgressPct}%` }}
                    />
                  </div>
                </div>

                <dl className="mt-6 space-y-3 border-t border-line pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Remaining credits</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {formatCredits(Math.max(0, totalProgramCredits - cgpaSummary.totalEarnedCredits))}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Weighted grade points</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {formatScore(cgpaSummary.totalWeightedPoints, 2)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-ink-secondary">Semesters recorded</dt>
                    <dd className="font-mono font-medium text-ink tabular-nums">
                      {validSemesters.length} / {state.settings.defaultSemesterCount}
                    </dd>
                  </div>
                  {cgpaSummary.hasUnequalCredits && cgpaSummary.naiveAverageSgpa !== null && (
                    <div className="flex items-center justify-between border-t border-line pt-3">
                      <dt className="text-ink-muted text-xs">Simple SGPA avg (unweighted)</dt>
                      <dd className="font-mono text-xs text-ink-muted tabular-nums">
                        {formatScore(cgpaSummary.naiveAverageSgpa, precision)}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              <Button variant="outline" className="w-full" onClick={() => navigate('target')}>
                Open Target Simulator
                <ArrowRight className="h-4 w-4" />
              </Button>
            </section>
          </div>

          {/* Calculation notes (if any) */}
          {cgpaSummary.warnings.length > 0 && (
            <div className="rounded-lg border border-line bg-subtle px-4 py-3 text-xs text-ink-secondary space-y-1">
              {cgpaSummary.warnings.map((w, idx) => (
                <p key={idx}>{w}</p>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Honest Empty State for New Users */
        <section className="rounded-lg border border-line bg-surface p-8 sm:p-10 text-center">
          <div className="mx-auto max-w-lg">
            <h2 className="text-lg font-semibold text-ink">
              Start with your first semester
            </h2>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
              GradeLab keeps your academic records exclusively in your browser. Enter subject-wise grades for exact credit-weighted calculations, or enter semester SGPAs directly for a quick cumulative view.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Button variant="primary" onClick={() => navigate('sgpa')}>
                Add First Semester
              </Button>
              <Button variant="outline" onClick={() => navigate('cgpa')}>
                Enter Semester SGPAs
              </Button>
              <Button variant="ghost" onClick={loadSampleData}>
                Load Sample Data
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section aria-label="Quick actions">
        <h2 className="text-sm font-semibold text-ink mb-3">Planning tools</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                className="group text-left rounded-lg border border-line bg-surface p-4 hover:border-line-strong transition-colors duration-150 cursor-pointer flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-accent" />
                  <ArrowRight className="h-3.5 w-3.5 text-ink-muted group-hover:text-ink transition-colors" />
                </div>
                <div className="text-sm font-semibold text-ink">{tool.title}</div>
                <p className="text-xs text-ink-secondary leading-relaxed">{tool.desc}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
