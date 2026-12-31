import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { WALKTHROUGH_STEPS } from '@/src/lib/constants';

export function DemoWalkthrough() {
  const {
    isDemoMode,
    walkthroughOpen,
    walkthroughStep,
    closeWalkthrough,
    nextWalkthroughStep,
    prevWalkthroughStep,
    setWalkthroughStep,
  } = useGradeLab();

  if (!isDemoMode || !walkthroughOpen) return null;

  const total = WALKTHROUGH_STEPS.length;
  const clampedIndex = Math.min(total - 1, Math.max(0, walkthroughStep));
  const step = WALKTHROUGH_STEPS[clampedIndex];
  const isFirst = clampedIndex === 0;
  const isLast = clampedIndex === total - 1;

  return (
    <aside
      aria-label="Interactive demo walkthrough"
      className="no-print fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-40 sm:w-[360px] rounded-lg border border-line-strong bg-surface shadow-xl"
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-3.5 pb-2 border-b border-line">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-accent">
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>
              Guided Tour · Step {clampedIndex + 1} of {total}
            </span>
          </div>
          <h2 className="mt-0.5 text-sm font-semibold text-ink">{step.title}</h2>
        </div>
        <button
          type="button"
          onClick={closeWalkthrough}
          aria-label="Dismiss guided tour"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="px-4 py-3 space-y-2.5">
        <p className="text-xs text-ink-secondary leading-relaxed">
          {step.description}
        </p>
        <p className="rounded-md bg-subtle px-2.5 py-2 text-[11.5px] text-ink-secondary leading-snug">
          <strong className="font-medium text-ink">Tip:</strong> {step.tip}
        </p>

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 pt-1" role="tablist" aria-label="Tour steps">
          {WALKTHROUGH_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={idx === clampedIndex}
              aria-label={`Go to step ${idx + 1}: ${s.title}`}
              onClick={() => setWalkthroughStep(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === clampedIndex
                  ? 'w-5 bg-accent'
                  : 'w-1.5 bg-line-strong hover:bg-ink-muted'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-line bg-canvas/60 rounded-b-lg">
        <Button
          variant="ghost"
          size="sm"
          onClick={prevWalkthroughStep}
          disabled={isFirst}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back
        </Button>
        <div className="flex items-center gap-2">
          {!isLast && (
            <button
              type="button"
              onClick={closeWalkthrough}
              className="text-xs text-ink-muted hover:text-ink px-2 py-1 cursor-pointer"
            >
              Skip
            </button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={isLast ? closeWalkthrough : nextWalkthroughStep}
          >
            {isLast ? 'Finish tour' : 'Next'}
            {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>
    </aside>
  );
}
