import { cva } from 'class-variance-authority';
import type { VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-chip border px-2 py-0.5 text-[11px] font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-line bg-well text-ink-2',
        brand: 'border-brand/20 bg-brand-tint text-brand',
        amber: 'border-warn/20 bg-warn-tint text-warn',
        emerald: 'border-accent/20 bg-accent-tint text-accent',
        danger: 'border-danger/20 bg-danger-tint text-danger',
        dark: 'border-ink bg-ink text-white',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
