import * as React from 'react';
import { BarChart3, FileSpreadsheet, GitCompareArrows, Upload } from 'lucide-react';
import { AcademicAnalysisPanel } from '@/src/components/AcademicAnalysisPanel';
import { ResultImporter } from '@/src/components/ResultImporter';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { formatCredits, formatDelta, formatScore } from '@/src/lib/calculations';
import { ResultsTab } from '@/src/lib/types';
import { RecordsPage } from './RecordsPage';
import { WhatIfPage } from './WhatIfPage';

const TABS: { id: ResultsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'import', label: 'Import result', icon: Upload },
  { id: 'semesters', label: 'Semesters', icon: FileSpreadsheet },
  { id: 'analysis', label: 'Analysis', icon: BarChart3 },
  { id: 'what-if', label: 'What-if', icon: GitCompareArrows },
];

export function ResultsPage() {
  const { resultsTab, setResultsTab, state, cgpaSummary } = useGradeLab();
  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;

  // Historical SGPA slider: "What would my CGPA have been if latest term was X?"
  const latestTerm = React.useMemo(() => {
    const terms = cgpaSummary.semesterSummaries.filter(
      (s) => !s.skippedDuplicate && !s.isCumulativeBaseline && s.sgpa !== null && s.applicableCredits > 0
    );
    return terms.length > 0 ? terms[terms.length - 1] : null;
  }, [cgpaSummary.semesterSummaries]);

  const [hypoLatestSgpa, setHypoLatestSgpa] = React.useState<number>(
    latestTerm?.sgpa ?? 9.0
  );

  React.useEffect(() => {
    if (latestTerm?.sgpa != null) {
      setHypoLatestSgpa(Number(latestTerm.sgpa.toFixed(2)));
    }
  }, [latestTerm?.semesterId, latestTerm?.sgpa]);

  const hypoCgpa = React.useMemo(() => {
    if (!latestTerm || cgpaSummary.totalApplicableCredits <= 0) return null;
    const basePts = cgpaSummary.totalWeightedPoints - latestTerm.weightedPoints;
    return (basePts + hypoLatestSgpa * latestTerm.applicableCredits) / cgpaSummary.totalApplicableCredits;
  }, [latestTerm, cgpaSummary, hypoLatestSgpa]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink">Results</h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            Import marksheets, review saved semesters, understand performance, and explore what-if changes.
          </p>
        </div>

        <div className="inline-flex overflow-x-auto max-w-full rounded-lg border border-line bg-elevated p-0.5 text-xs">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = resultsTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setResultsTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {resultsTab === 'import' && <ResultImporter />}
      {resultsTab === 'semesters' && <RecordsPage />}
      {resultsTab === 'analysis' && <AcademicAnalysisPanel />}
      {resultsTab === 'what-if' && (
        <div className="space-y-6">
          {latestTerm && hypoCgpa !== null && cgpaSummary.cgpa !== null && (
            <section className="surface-card p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Historical SGPA slider — {latestTerm.label}
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    What would your CGPA have been if {latestTerm.label} ({formatCredits(latestTerm.applicableCredits)} cr) scored differently?
                  </p>
                </div>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-xs text-ink-muted">Simulated CGPA:</span>
                  <span className="text-xl font-bold text-ink">{formatScore(hypoCgpa, precision)}</span>
                  <span
                    className={`text-xs font-medium ${
                      hypoCgpa - cgpaSummary.cgpa >= 0 ? 'text-positive' : 'text-danger'
                    }`}
                  >
                    ({formatDelta(hypoCgpa - cgpaSummary.cgpa, precision)})
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <input
                  type="range"
                  aria-label={`Hypothetical SGPA for ${latestTerm.label}`}
                  className="gradelab-slider"
                  min={0}
                  max={maxGp}
                  step={0.05}
                  value={hypoLatestSgpa}
                  onChange={(e) => setHypoLatestSgpa(Number(e.target.value))}
                />
                <span className="w-14 text-right font-mono text-sm font-semibold text-accent tabular-nums shrink-0">
                  {formatScore(hypoLatestSgpa, 2)}
                </span>
                {Math.abs(hypoLatestSgpa - (latestTerm.sgpa ?? 0)) > 0.01 && (
                  <button
                    type="button"
                    onClick={() => setHypoLatestSgpa(Number((latestTerm.sgpa ?? 0).toFixed(2)))}
                    className="text-xs text-ink-muted hover:text-ink cursor-pointer shrink-0"
                  >
                    Reset
                  </button>
                )}
              </div>
              <p className="text-[11px] text-ink-muted">
                Hypothetical scenario only — does not alter official or saved records.
              </p>
            </section>
          )}
          <WhatIfPage />
        </div>
      )}
    </div>
  );
}
