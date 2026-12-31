import { ExternalLink, ShieldCheck } from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Dialog } from '@/src/components/ui/dialog';
import { APP_VERSION, GITHUB_URL } from '@/src/lib/constants';

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
}

export function AboutDialog({ open, onClose }: AboutDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`About GradeLab v${APP_VERSION}`}
      description="Local-first academic performance planner for college students."
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs text-ink-secondary leading-relaxed">
        <p>
          GradeLab helps students compute credit-weighted SGPA and CGPA, plan future semester targets, and explore hypothetical grade improvements without accounts, ads, or servers.
        </p>

        <div className="rounded-md bg-subtle p-3 space-y-1.5">
          <div className="font-semibold text-ink">Calculation methodology</div>
          <p className="font-mono text-[11px] text-ink-secondary">
            SGPA = Σ(credits × grade point) / Σ(applicable credits)
          </p>
          <p className="font-mono text-[11px] text-ink-secondary">
            CGPA = Σ(weighted grade points) / Σ(applicable credits)
          </p>
          <p className="font-mono text-[11px] text-ink-secondary">
            Required SGPA = (Target × Total credits − Current points) / Remaining credits
          </p>
          <p className="text-[11px] text-ink-muted pt-0.5">
            Full floating-point precision is retained internally; rounding applies strictly to display formatting.
          </p>
        </div>

        <div className="rounded-md border border-line p-3 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-ink">
            <ShieldCheck className="h-3.5 w-3.5 text-positive" />
            Privacy & browser storage
          </div>
          <p>
            All academic records are stored exclusively in this browser’s localStorage. No academic data is transmitted to external servers, and there is no cross-device sync. Clearing browser data will remove stored records, so export JSON backups regularly.
          </p>
        </div>

        <div className="space-y-1">
          <div className="font-semibold text-ink">Limitations</div>
          <p>
            Built-in grading scales are editable generic templates and are not officially certified for any specific university. Confirm official grade points, repeat/backlog rules, and rounding policies against your institution’s academic handbook.
          </p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-line">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
          >
            Source on GitHub
            <ExternalLink className="h-3 w-3" />
          </a>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
