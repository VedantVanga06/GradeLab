import * as React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Badge } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { formatCredits, formatDelta, formatScore } from '@/src/lib/calculations';
import { generateAcademicAnalysis } from '@/src/lib/intelligence';

export function AcademicAnalysisPanel() {
  const { state, navigate, setResultsTab } = useGradeLab();
  const policy = state.settings.policy;
  const precision = state.settings.decimalPrecision;

  const report = React.useMemo(
    () => generateAcademicAnalysis(state.semesters, policy),
    [state.semesters, policy]
  );

  if (report.cgpa === null) {
    return (
      <div className="surface-card p-8 text-center space-y-3">
        <h2 className="text-base font-semibold text-ink">No results to analyze yet</h2>
        <p className="text-xs text-ink-muted max-w-md mx-auto">
          Upload a marksheet or save a semester in Calculate to see grade distributions, leverage analysis, and performance trends.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <Button variant="primary" size="sm" onClick={() => setResultsTab('import')}>
            Upload result
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate('calculate', 'sgpa')}>
            Calculate SGPA
          </Button>
        </div>
      </div>
    );
  }

  const maxBucketCount = Math.max(1, ...report.gradeDistribution.map((b) => b.count));

  return (
    <div className="space-y-5">
      {/* Top Analysis Summary */}
      <div className="surface-card grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-line overflow-hidden">
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">CGPA</span>
            <Badge tone={report.hasApproximateSemesters ? 'warning' : 'positive'}>
              {report.hasApproximateSemesters ? 'Est.' : 'Exact'}
            </Badge>
          </div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
            {formatScore(report.cgpa, precision)}
          </div>
          <div className="mt-1 text-[11.5px] text-ink-muted tabular-nums">
            {report.cgpaTrendDelta !== null ? (
              <span className={report.cgpaTrendDelta >= 0 ? 'text-positive' : 'text-danger'}>
                {formatDelta(report.cgpaTrendDelta, precision)} vs prior cumulative
              </span>
            ) : (
              <span>Out of {policy.maxGradePoint}.00</span>
            )}
          </div>
        </div>

        <div className="p-4 border-l lg:border-l-0 border-line">
          <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">Latest Term</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
            {formatScore(report.latestSgpa, precision)}
          </div>
          <div className="mt-1 text-[11.5px] text-ink-muted tabular-nums">
            {report.latestLabel ?? '—'}
            {report.sgpaTrendDelta !== null && (
              <>
                {' · '}
                <span className={report.sgpaTrendDelta >= 0 ? 'text-positive' : 'text-danger'}>
                  {formatDelta(report.sgpaTrendDelta, precision)}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">Earned / Attempted</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
            {formatCredits(report.totalEarnedCredits)}
            <span className="text-sm font-normal text-ink-muted"> / {formatCredits(report.totalAttemptedCredits)} cr</span>
          </div>
          <div className="mt-1 text-[11.5px] text-ink-muted">
            {report.failedSubjects.length > 0
              ? `${report.failedSubjects.length} failed course(s)`
              : 'No failed regular courses'}
          </div>
        </div>

        <div className="p-4 border-l lg:border-l-0 border-line">
          <div className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">Subjects Analyzed</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums text-ink">
            {report.gradeDistribution.reduce((s, b) => s + b.count, 0)}
          </div>
          <div className="mt-1 text-[11.5px] text-ink-muted">
            Detailed GPA-bearing courses
          </div>
        </div>
      </div>

      {/* Deterministic Data-Grounded Insights */}
      {report.insights.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            What your result means
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {report.insights.map((ins) => (
              <div key={ins.id} className="surface-card p-4 flex items-start gap-3">
                <span className="mt-0.5 shrink-0">
                  {ins.tone === 'positive' ? (
                    <TrendingUp className="h-4 w-4 text-positive" />
                  ) : ins.tone === 'danger' ? (
                    <AlertTriangle className="h-4 w-4 text-danger" />
                  ) : ins.tone === 'warning' ? (
                    <TrendingDown className="h-4 w-4 text-warning" />
                  ) : (
                    <Award className="h-4 w-4 text-accent" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-ink">{ins.title}</div>
                  <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed">{ins.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Grade Distribution + Subject Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 surface-card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink">Grade distribution</h3>
          {report.gradeDistribution.length === 0 ? (
            <p className="text-xs text-ink-muted">
              Add subject-level marksheets to see your grade breakdown.
            </p>
          ) : (
            <div className="space-y-2.5">
              {report.gradeDistribution.map((bucket) => {
                const pct = (bucket.count / maxBucketCount) * 100;
                return (
                  <div key={bucket.letter} className="grid grid-cols-[44px_1fr_76px] items-center gap-2.5 text-xs">
                    <span className="font-mono font-semibold text-ink">{bucket.letter}</span>
                    <div className="h-2 rounded-full bg-subtle overflow-hidden">
                      <div
                        className="h-full rounded-full bg-accent transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-right text-ink-muted tabular-nums">
                      {bucket.count} ({formatCredits(bucket.credits)} cr)
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 surface-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Highest-leverage courses</h3>
            <button
              type="button"
              onClick={() => setResultsTab('what-if')}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline cursor-pointer"
            >
              Open What-if
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
          {report.highLeverageSubjects.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No room for grade-point gain found, or only summary SGPAs are recorded.
            </p>
          ) : (
            <div className="divide-y divide-line">
              {report.highLeverageSubjects.map((s, idx) => (
                <div key={`${s.semesterNumber}-${s.code ?? s.name}-${idx}`} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-ink truncate">{s.name}</div>
                    <div className="text-[11px] text-ink-muted">
                      {s.semesterLabel} · {formatCredits(s.credits)} cr · Grade {s.gradeLetter} ({s.gradePoint})
                    </div>
                  </div>
                  <Badge tone="accent" className="shrink-0 tabular-nums">
                    +{formatScore(s.semesterMaxGain, precision)} SGPA max
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
