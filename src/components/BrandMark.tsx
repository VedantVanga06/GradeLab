import { cn } from '@/src/lib/utils';

interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

export function BrandMark({ compact = false, className }: BrandMarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 whitespace-nowrap shrink-0', className)}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="7" className="fill-accent" />
        <path d="M8.5 22.5V17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-accent-ink" />
        <path d="M13.5 22.5V13" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-accent-ink" />
        <path d="M18.5 22.5V15.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-accent-ink" />
        <path d="M23.5 22.5V9.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-accent-ink/60" />
        <path d="M7.5 24.5H24.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-accent-ink/45" />
      </svg>
      {!compact && (
        <span className="text-[14.5px] font-semibold tracking-[-0.015em] text-ink">
          GradeLab
        </span>
      )}
    </span>
  );
}
