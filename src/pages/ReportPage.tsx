import * as React from 'react';
import { Printer } from 'lucide-react';
import { BrandMark } from '@/src/components/BrandMark';
import { Button } from '@/src/components/ui/button';
import { Badge } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { formatCredits, formatScore } from '@/src/lib/calculations';
import {
  calculateNextSemesterTargets,
  generateAcademicAnalysis,
} from '@/src/lib/intelligence';

export function ReportPage() {
  const { state, cgpaSummary } = useGradeLab();
  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;
  const [includeIdentifiers, setIncludeIdentifiers] = React.useState(false);

  const analysis = React.useMemo(
    () => generateAcademicAnalysis(state.semesters, state.settings.policy),
    [state.semesters, state.settings.policy]
  );

  const nextTargets = React.useMemo(
    () =>
      cgpaSummary.cgpa !== null && cgpaSummary.totalApplicableCredits > 0
        ? calculateNextSemesterTargets({
            currentCgpa: cgpaSummary.cgpa,
            completedCredits: cgpaSummary.totalApplicableCredits,
            exactExistingWeightedPoints: cgpaSummary.hasApproximateSemesters
              ? undefined
              : cgpaSummary.totalWeightedPoints,
            nextSemesterCredits: state.settings.upcomingSemesterCredits ?? 20,
            maxGradePoint: maxGp,
            placementThreshold: state.settings.placementThreshold,
            customTargetCgpa: state.settings.targetCgpa,
          })
        : null,
    [cgpaSummary, state.settings, maxGp]
  );

  const validSemesters = cgpaSummary.semesterSummaries.filter((s) => !s.skippedDuplicate);

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Screen Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink">Academic report</h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Print or save as PDF directly from your browser.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={includeIdentifiers}
              onChange={(e) => setIncludeIdentifiers(e.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Include personal details
          </label>
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Download PDF / Print
          </Button>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <article className="surface-card p-6 sm:p-8 space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
          <div className="space-y-2">
            <BrandMark />
            <p className="text-xs text-ink-muted">
              Academic Performance Summary · Generated {new Date().toLocaleDateString()}
            </p>
            {includeIdentifiers && (state.settings.studentName || state.settings.universityName) && (
              <div className="text-xs text-ink-secondary">
                {state.settings.studentName && <div className="font-semibold text-ink">{state.settings.studentName}</div>}
                {state.settings.universityName && <div>{state.settings.universityName}</div>}
                {state.settings.programName && <div>{state.settings.programName}</div>}
              </div>
            )}
          </div>
          <Badge tone="neutral">Unofficial planning report</Badge>
        </header>

        {/* Summary Metrics */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4 print-avoid-break">
          <div>
            <div className="text-[11px] text-ink-muted uppercase tracking-wider">CGPA</div>
            <div className="text-2xl font-bold text-ink tabular-nums mt-0.5">
              {formatScore(cgpaSummary.cgpa, precision)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted uppercase tracking-wider">Completed credits</div>
            <div className="text-2xl font-bold text-ink tabular-nums mt-0.5">
              {formatCredits(cgpaSummary.totalApplicableCredits)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted uppercase tracking-wider">Target CGPA</div>
            <div className="text-2xl font-bold text-accent tabular-nums mt-0.5">
              {formatScore(state.settings.targetCgpa, precision)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-ink-muted uppercase tracking-wider">Precision</div>
            <div className="text-sm font-semibold text-ink mt-1.5">
              {cgpaSummary.hasApproximateSemesters ? 'Estimated (mixed)' : 'Exact subject-level'}
            </div>
          </div>
        </section>

        {/* Semester Breakdown */}
        {validSemesters.length > 0 && (
          <section className="space-y-2.5 print-avoid-break">
            <h2 className="text-sm font-semibold text-ink border-b border-line pb-1.5">
              Semester performance
            </h2>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-ink-muted border-b border-line">
                  <th className="py-1.5 pr-2">Semester</th>
                  <th className="py-1.5 px-2">Source</th>
                  <th className="py-1.5 px-2 text-right">Credits</th>
                  <th className="py-1.5 px-2 text-right">SGPA</th>
                  <th className="py-1.5 pl-2 text-right">Cumulative</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {validSemesters.map((s) => (
                  <tr key={s.semesterId}>
                    <td className="py-2 pr-2 font-medium text-ink">{s.label}</td>
                    <td className="py-2 px-2 text-ink-secondary">
                      {s.isCumulativeBaseline ? 'Baseline (est.)' : s.isApproximate ? 'Manual (est.)' : 'Subject-level (exact)'}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">{formatCredits(s.applicableCredits)}</td>
                    <td className="py-2 px-2 text-right tabular-nums font-medium">{formatScore(s.sgpa, precision)}</td>
                    <td className="py-2 pl-2 text-right tabular-nums">{formatScore(s.cumulativeCgpa, precision)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* Next Semester Targets */}
        {nextTargets?.isValid && (
          <section className="space-y-2.5 print-avoid-break">
            <h2 className="text-sm font-semibold text-ink border-b border-line pb-1.5">
              Next semester targets ({formatCredits(nextTargets.nextCredits)} upcoming credits)
            </h2>
            <div className="divide-y divide-line text-xs">
              {nextTargets.targets.map((t) => (
                <div key={t.id} className="py-1.5 flex items-center justify-between gap-2">
                  <span className="text-ink-secondary">{t.label}</span>
                  <span className="font-mono font-medium text-ink tabular-nums">
                    {t.status === 'impossible'
                      ? `Unreachable (>${maxGp}.00)`
                      : t.status === 'already_met'
                      ? 'Already met (0.00 min)'
                      : `${formatScore(t.requiredSgpa, precision)} SGPA`}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Key Insights */}
        {analysis.insights.length > 0 && (
          <section className="space-y-2 print-avoid-break">
            <h2 className="text-sm font-semibold text-ink border-b border-line pb-1.5">
              Key observations
            </h2>
            <ul className="space-y-1.5 text-xs text-ink-secondary list-disc list-inside">
              {analysis.insights.map((ins) => (
                <li key={ins.id}>
                  <strong className="text-ink">{ins.title}:</strong> {ins.detail}
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="border-t border-line pt-4 text-[11px] text-ink-muted leading-relaxed">
          This report is generated locally by GradeLab for personal academic planning only. It is not an official university transcript or grade verification document. Built-in grading templates are editable generic starting points.
        </footer>
      </article>
    </div>
  );
}
