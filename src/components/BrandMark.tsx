import { cn } from '@/src/lib/utils';

interface BrandMarkProps {
  compact?: boolean;
  className?: string;
}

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
        <rect width="32" height="32" rx="7" className="fill-accent" />
        <path d="M8 22.5V16.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M13.3 22.5V12.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M18.6 22.5V15" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M24 22.5V9.5" stroke="#93C5FD" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M7.5 24.5H24.5" stroke="#C7D2FE" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-ink">
          GradeLab
        </span>
      )}
    </span>
  );
}
