import { cn } from '@/src/lib/utils';

interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

/**
 * Original GradeLab ascending step-curve mark:
 * represents steady credit-weighted progression toward a target milestone.
 */
export function BrandMark({ compact = false, className }: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 whitespace-nowrap shrink-0', className)}>
      <svg
        width="24"
        height="24"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" className="fill-accent" />
        <path
          d="M9 21.5H15.5L22.5 10.5"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-accent-ink"
        />
        <circle cx="9" cy="21.5" r="2" fill="currentColor" className="text-accent-ink" />
        <circle cx="15.5" cy="21.5" r="1.6" fill="currentColor" className="text-accent-ink/60" />
        <circle cx="22.5" cy="10.5" r="2.4" fill="#34D399" />
        <path
          d="M8.5 13H14.5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          className="text-accent-ink/45"
        />
      </svg>
      {!compact && (
        <span className="font-display text-[15.5px] font-bold tracking-[-0.025em] text-ink">
          GradeLab
        </span>
      )}
    </span>
  );
}
