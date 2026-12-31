import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Badge } from '@/src/components/ui/controls';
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
      className="no-print fixed bottom-3 left-3 right-3 sm:left-auto sm:right-5 sm:bottom-5 z-40 sm:w-[344px] rounded-lg border border-line-strong bg-surface shadow-[0_12px_32px_rgba(0,0,0,0.22)]"
    >
      <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-2.5 border-b border-line">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Badge tone="accent">
              <Compass className="h-3 w-3 shrink-0" />
              {clampedIndex + 1} / {total}
            </Badge>
            <h2 className="text-[13.5px] font-semibold text-ink truncate">{step.title}</h2>
          </div>
        </div>
        <button
          type="button"
          onClick={closeWalkthrough}
          aria-label="Dismiss guided tour"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-ink-muted hover:text-ink hover:bg-subtle cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="px-4 py-3 space-y-2.5">
        <p className="text-xs text-ink-secondary leading-relaxed">
          {step.description}
        </p>
        <p className="rounded-md border border-line bg-elevated px-2.5 py-2 text-[11.5px] text-ink-secondary leading-snug">
          <strong className="font-medium text-ink">Tip:</strong> {step.tip}
        </p>

        <div className="flex items-center justify-center gap-1.5 pt-0.5" role="tablist" aria-label="Tour steps">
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

      <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-line bg-elevated/60 rounded-b-lg">
        <Button
          variant="ghost"
          size="sm"
          onClick={prevWalkthroughStep}
          disabled={isFirst}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Back
        </Button>
        <div className="flex items-center gap-1.5">
          {!isLast && (
            <Button variant="ghost" size="sm" onClick={closeWalkthrough}>
              Skip
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={isLast ? closeWalkthrough : nextWalkthroughStep}
          >
            {isLast ? 'Finish' : 'Next'}
            {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>
    </aside>
  );
}
