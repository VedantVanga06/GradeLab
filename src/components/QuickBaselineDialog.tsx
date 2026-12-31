import * as React from 'react';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/controls';
import { Dialog } from '@/src/components/ui/dialog';
import { useGradeLab } from '@/src/context/GradeLabContext';
import { formatCredits, formatScore } from '@/src/lib/calculations';

interface QuickBaselineDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

export function QuickBaselineDialog({ open, onClose, onSaved }: QuickBaselineDialogProps) {
  const { state, saveCumulativeBaseline, pushToast } = useGradeLab();
  const maxGp = state.settings.policy.maxGradePoint;
  const precision = state.settings.decimalPrecision;

  const existingBaseline = state.semesters.find((s) => s.isCumulativeBaseline);
  const hasOtherSemesters = state.semesters.some((s) => !s.isCumulativeBaseline);

  const [cgpaInput, setCgpaInput] = React.useState(
    existingBaseline?.manualSgpa !== undefined ? String(existingBaseline.manualSgpa) : ''
  );
  const [creditsInput, setCreditsInput] = React.useState(
    existingBaseline?.manualCredits !== undefined ? String(existingBaseline.manualCredits) : ''
  );
  const [labelInput, setLabelInput] = React.useState(
    existingBaseline?.label ?? 'Prior Semesters (Baseline)'
  );
  const [replaceExisting, setReplaceExisting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setCgpaInput(
      existingBaseline?.manualSgpa !== undefined ? String(existingBaseline.manualSgpa) : ''
    );
    setCreditsInput(
      existingBaseline?.manualCredits !== undefined ? String(existingBaseline.manualCredits) : ''
    );
    setLabelInput(existingBaseline?.label ?? 'Prior Semesters (Baseline)');
    setReplaceExisting(false);
    setError(null);
  }, [open, existingBaseline]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cgpa = Number(cgpaInput);
    const credits = Number(creditsInput);

    if (!cgpaInput.trim() || !Number.isFinite(cgpa) || cgpa < 0 || cgpa > maxGp) {
      setError(`Enter a valid CGPA between 0 and ${maxGp}.`);
      return;
    }
    if (!creditsInput.trim() || !Number.isFinite(credits) || credits <= 0 || credits > 400) {
      setError('Enter completed credits greater than 0 (max 400).');
      return;
    }

    saveCumulativeBaseline(cgpa, credits, labelInput.trim() || 'Prior Semesters (Baseline)', replaceExisting);
    pushToast({
      text: `Saved baseline: ${formatScore(cgpa, precision)} CGPA across ${formatCredits(credits)} credits (estimated).`,
      tone: 'positive',
    });
    onClose();
    onSaved?.();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Quick start with current CGPA"
      description="Skip entering older semesters individually. Results using a rounded CGPA are clearly labeled as estimates."
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="quick-cgpa" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Current CGPA
            </label>
            <Input
              id="quick-cgpa"
              type="number"
              step={0.01}
              min={0}
              max={maxGp}
              placeholder="e.g. 8.45"
              value={cgpaInput}
              onChange={(e) => {
                setCgpaInput(e.target.value);
                setError(null);
              }}
              className="font-mono tabular-nums"
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="quick-credits" className="block text-xs font-medium text-ink-secondary mb-1.5">
              Completed credits
            </label>
            <Input
              id="quick-credits"
              type="number"
              step={0.5}
              min={0.5}
              max={400}
              placeholder="e.g. 80"
              value={creditsInput}
              onChange={(e) => {
                setCreditsInput(e.target.value);
                setError(null);
              }}
              className="font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label htmlFor="quick-label" className="block text-xs font-medium text-ink-secondary mb-1.5">
            Label (optional)
          </label>
          <Input
            id="quick-label"
            value={labelInput}
            placeholder="Prior Semesters (Baseline)"
            onChange={(e) => setLabelInput(e.target.value)}
          />
        </div>

        {hasOtherSemesters && (
          <label className="flex items-start gap-2.5 rounded-md border border-line bg-subtle p-3 text-xs text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={replaceExisting}
              onChange={(e) => setReplaceExisting(e.target.checked)}
              className="mt-0.5 h-3.5 w-3.5 accent-accent"
            />
            <span>
              Replace existing semester records with this cumulative baseline (recommended if your current CGPA already includes those semesters, to prevent double-counting).
            </span>
          </label>
        )}

        {error && (
          <p className="text-xs text-danger font-medium">{error}</p>
        )}

        <div className="rounded-md bg-subtle px-3 py-2 text-[11.5px] text-ink-muted leading-relaxed">
          You can add upcoming semesters individually later in the SGPA Calculator and GradeLab will combine them with this baseline.
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save baseline
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
