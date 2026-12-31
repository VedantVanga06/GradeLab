import * as React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Sparkles,
  Target,
  TrendingUp,
  Unlock,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Badge, Input } from '@/src/components/ui/controls';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { formatCredits, formatDelta, formatScore } from '@/src/lib/calculations';
import {
  calculateNextSemesterTargets,
  optimizeSubjectGrades,
} from '@/src/lib/intelligence';
import { PlanTab } from '@/src/lib/types';
import { TargetSimulatorPage } from './TargetSimulatorPage';

const TABS: { id: PlanTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'next', label: 'Next semester', shortLabel: 'Next term', icon: TrendingUp },
  { id: 'roadmap', label: 'Graduation roadmap', shortLabel: 'Roadmap', icon: Target },
  { id: 'grades', label: 'Grade planner', shortLabel: 'Grades', icon: Sparkles },
];

export function PlanAheadPage() {
  const { planTab, setPlanTab, state, cgpaSummary, updateSettings } = useGradeLab();
  const precision = state.settings.decimalPrecision;
  const maxGp = state.settings.policy.maxGradePoint;

  const hasSaved = cgpaSummary.cgpa !== null && cgpaSummary.totalApplicableCredits > 0;
  const currentCgpa = hasSaved ? cgpaSummary.cgpa! : 8.5;
  const completedCredits = hasSaved ? cgpaSummary.totalApplicableCredits : 80;
  const exactPts =
    hasSaved && !cgpaSummary.hasApproximateSemesters ? cgpaSummary.totalWeightedPoints : undefined;

  const [nextCredits, setNextCredits] = React.useState(
    state.settings.upcomingSemesterCredits ?? 20
  );
  const [placementThreshold, setPlacementThreshold] = React.useState(
    state.settings.placementThreshold ?? 7.5
  );
  const [customTarget, setCustomTarget] = React.useState(state.settings.targetCgpa);
  const [simNextSgpa, setSimNextSgpa] = React.useState(
    Math.min(maxGp, Number(currentCgpa.toFixed(2)))
  );

  // Subject Grade Planner state
  const [plannerTarget, setPlannerTarget] = React.useState(
    Math.min(maxGp, Number((currentCgpa + 0.3).toFixed(2)))
  );
  const [lockedIds, setLockedIds] = React.useState<string[]>([]);

  const nextTargets = React.useMemo(
    () =>
      calculateNextSemesterTargets({
        currentCgpa,
        completedCredits,
        exactExistingWeightedPoints: exactPts,
        nextSemesterCredits: nextCredits,
        maxGradePoint: maxGp,
        placementThreshold,
        customTargetCgpa: customTarget,
      }),
    [currentCgpa, completedCredits, exactPts, nextCredits, maxGp, placementThreshold, customTarget]
  );

  const projectedNextCgpa = React.useMemo(() => {
    if (!nextTargets.isValid) return currentCgpa;
    const basePts = exactPts ?? completedCredits * currentCgpa;
    return (basePts + nextCredits * simNextSgpa) / (completedCredits + nextCredits);
  }, [nextTargets.isValid, exactPts, completedCredits, currentCgpa, nextCredits, simNextSgpa]);

  const gradePlan = React.useMemo(
    () =>
      optimizeSubjectGrades(
        state.draftSgpa.subjects,
        plannerTarget,
        state.settings.policy,
        lockedIds
      ),
    [state.draftSgpa.subjects, plannerTarget, state.settings.policy, lockedIds]
  );

  const toggleLock = (id: string) => {
    setLockedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-line pb-3.5">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink">Plan ahead</h1>
          <p className="mt-0.5 text-xs text-ink-muted">
            Next-semester targets, interactive projections, graduation roadmap, and grade combinations.
          </p>
        </div>

        <div className="grid grid-cols-3 sm:inline-flex rounded-lg border border-line bg-elevated p-0.5 text-xs">
          {TABS.map(({ id, label, shortLabel, icon: Icon }) => {
            const active = planTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setPlanTab(id)}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Next Semester Intelligence & Outcome Simulator */}
      {planTab === 'next' && (
        <div className="space-y-5">
          {!hasSaved && (
            <div className="rounded-lg border border-line bg-elevated px-4 py-2.5 text-xs text-ink-secondary">
              Showing illustrative baseline ({formatScore(currentCgpa, 2)} CGPA across {completedCredits} credits). Save or import your own results for personalized numbers.
            </div>
          )}

          {/* Controls */}
          <div className="surface-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="next-cr" className="block text-[11px] font-medium text-ink-muted mb-1">
                Upcoming semester credits
              </label>
              <Input
                id="next-cr"
                type="number"
                min={1}
                max={40}
                step={0.5}
                value={nextCredits}
                onChange={(e) => {
                  const n = Math.max(1, Number(e.target.value) || 1);
                  setNextCredits(n);
                  updateSettings({ upcomingSemesterCredits: n });
                }}
                className="tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="placement-cutoff" className="block text-[11px] font-medium text-ink-muted mb-1">
                Placement threshold
              </label>
              <Input
                id="placement-cutoff"
                type="number"
                min={0}
                max={maxGp}
                step={0.1}
                value={placementThreshold}
                onChange={(e) => {
                  const n = Math.min(maxGp, Math.max(0, Number(e.target.value) || 0));
                  setPlacementThreshold(n);
                  updateSettings({ placementThreshold: n });
                }}
                className="tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="custom-next-target" className="block text-[11px] font-medium text-ink-muted mb-1">
                Custom CGPA target
              </label>
              <Input
                id="custom-next-target"
                type="number"
                min={0}
                max={maxGp}
                step={0.05}
                value={customTarget}
                onChange={(e) => {
                  const n = Math.min(maxGp, Math.max(0, Number(e.target.value) || 0));
                  setCustomTarget(n);
                }}
                className="tabular-nums"
              />
            </div>
          </div>

          {/* Interactive Outcome Simulator */}
          <section className="surface-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-ink">Next-semester outcome simulator</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Mathematical projection across {formatCredits(nextCredits)} upcoming credits — not a prediction.
                </p>
              </div>
              <div className="flex items-baseline gap-3 tabular-nums">
                <div className="text-right">
                  <div className="text-[11px] text-ink-muted">Projected CGPA</div>
                  <div className="text-3xl font-bold tracking-tight text-ink">
                    {formatScore(projectedNextCgpa, precision)}
                  </div>
                </div>
                <Badge tone={projectedNextCgpa - currentCgpa >= 0 ? 'positive' : 'danger'}>
                  {formatDelta(projectedNextCgpa - currentCgpa, precision)}
                </Badge>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-ink-muted">If you score next semester SGPA:</span>
                <span className="font-mono font-semibold text-accent tabular-nums">
                  {formatScore(simNextSgpa, 2)} / {maxGp}.00
                </span>
              </div>
              <input
                type="range"
                aria-label="Simulated next semester SGPA"
                className="gradelab-slider"
                min={0}
                max={maxGp}
                step={0.05}
                value={simNextSgpa}
                onChange={(e) => setSimNextSgpa(Number(e.target.value))}
              />
              <div className="flex items-center justify-between text-[11px] text-ink-muted tabular-nums">
                <span>Min possible: {formatScore(nextTargets.minAchievableCgpa, precision)} CGPA</span>
                <span>Max achievable: {formatScore(nextTargets.maxAchievableCgpa, precision)} CGPA</span>
              </div>
            </div>
          </section>

          {/* Target Matrix */}
          <section className="surface-card overflow-hidden">
            <div className="px-4 py-2.5 border-b border-line flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-ink">Required next-semester SGPA</h2>
              <span className="text-[11px] text-ink-muted">Click a row to simulate it</span>
            </div>
            <div className="divide-y divide-line">
              {nextTargets.targets.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => {
                    if (row.status !== 'impossible' && row.status !== 'already_met') {
                      setSimNextSgpa(Math.min(maxGp, Math.max(0, Number(row.requiredSgpa.toFixed(2)))));
                    }
                  }}
                  className="w-full px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-elevated/60 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-[13px] font-medium text-ink">{row.label}</div>
                    <div className="text-[11px] text-ink-muted tabular-nums">
                      Target CGPA: {formatScore(row.targetCgpa, precision)}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {row.status === 'impossible'
                        ? `>${maxGp}.00`
                        : row.status === 'already_met'
                        ? '0.00'
                        : formatScore(row.requiredSgpa, precision)}
                    </span>
                    <Badge
                      tone={
                        row.status === 'impossible'
                          ? 'danger'
                          : row.status === 'demanding'
                          ? 'warning'
                          : 'positive'
                      }
                    >
                      {row.status === 'impossible' ? (
                        <><AlertCircle className="h-3 w-3" /> Impossible</>
                      ) : row.status === 'demanding' ? (
                        'Demanding'
                      ) : row.status === 'already_met' ? (
                        <><CheckCircle2 className="h-3 w-3" /> Met</>
                      ) : (
                        'Achievable'
                      )}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Full Graduation Roadmap */}
      {planTab === 'roadmap' && <TargetSimulatorPage />}

      {/* TAB 3: Subject-wise Grade Combination Planner */}
      {planTab === 'grades' && (
        <div className="space-y-4">
          <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                Subject-wise grade planner ({state.draftSgpa.label})
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Finds exact attainable grade combinations for your draft subjects. Lock any grade you want to preserve.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="planner-target-sgpa" className="text-xs text-ink-muted whitespace-nowrap">
                Target SGPA
              </label>
              <Input
                id="planner-target-sgpa"
                type="number"
                min={0}
                max={maxGp}
                step={0.05}
                value={plannerTarget}
                onChange={(e) => setPlannerTarget(Math.min(maxGp, Math.max(0, Number(e.target.value) || 0)))}
                className="w-24 tabular-nums"
              />
            </div>
          </div>

          {/* Lockable Current Subjects Strip */}
          <div className="surface-card overflow-hidden">
            <div className="px-4 py-2.5 border-b border-line flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">Lock subjects (optional)</span>
              <span className="text-ink-muted">{lockedIds.length} locked</span>
            </div>
            <div className="divide-y divide-line">
              {state.draftSgpa.subjects.filter((s) => s.type === 'regular' && s.credits > 0).map((s) => {
                const locked = lockedIds.includes(s.id);
                return (
                  <div key={s.id} className="px-4 py-2 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-medium text-ink">{s.name || s.code || 'Course'}</span>
                      <span className="text-ink-muted ml-2">
                        {formatCredits(s.credits)} cr · Current {s.letterGrade ?? s.numericGrade ?? '—'}
                      </span>
                    </div>
                    <Button
                      variant={locked ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => toggleLock(s.id)}
                    >
                      {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      {locked ? 'Locked' : 'Lock'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Result Combinations */}
          {!gradePlan.feasible ? (
            <div className="rounded-lg border border-danger/30 bg-danger-soft px-4 py-3 text-xs text-danger">
              {gradePlan.message}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gradePlan.options.map((opt) => (
                <section key={opt.id} className="surface-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{opt.label}</h3>
                      <p className="text-[11.5px] text-ink-muted mt-0.5">{opt.strategy}</p>
                    </div>
                    <Badge tone="positive" className="tabular-nums shrink-0">
                      {formatScore(opt.sgpa, precision)} SGPA
                    </Badge>
                  </div>
                  <div className="divide-y divide-line border-t border-line">
                    {opt.assignments.map((a) => (
                      <div key={a.subjectId} className="py-1.5 flex items-center justify-between gap-2 text-xs">
                        <span className="text-ink truncate">
                          {a.name}{' '}
                          <span className="text-ink-muted">({formatCredits(a.credits)} cr)</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-ink shrink-0">
                          {a.locked && <Lock className="h-3 w-3 text-ink-muted" />}
                          {a.letter} ({a.points})
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          <p className="text-[11.5px] text-ink-muted">
            Note: Mathematical grade leverage reflects credit weight, not subject difficulty or personal study priority.
          </p>
        </div>
      )}
    </div>
  );
}
