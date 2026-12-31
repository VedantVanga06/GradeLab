import * as React from 'react';
import { cn } from '@/src/lib/utils';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-accent text-accent-ink hover:bg-accent-hover border border-transparent shadow-[0_1px_2px_rgba(0,0,0,0.12)] focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
  secondary:
    'bg-subtle text-ink hover:bg-line border border-line focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
  outline:
    'bg-surface text-ink hover:bg-subtle hover:border-line-strong border border-line focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1',
  ghost:
    'bg-transparent text-ink-secondary hover:text-ink hover:bg-subtle border border-transparent focus-visible:ring-2 focus-visible:ring-accent',
  danger:
    'bg-danger text-white hover:opacity-90 border border-transparent focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-7 px-2.5 text-xs gap-1.5 rounded-md',
  md: 'h-8 px-3.5 text-[13px] gap-1.5 rounded-md',
  lg: 'h-9 px-4 text-sm gap-2 rounded-md',
  icon: 'h-7 w-7 rounded-md justify-center',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'outline', size = 'md', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none select-none',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
