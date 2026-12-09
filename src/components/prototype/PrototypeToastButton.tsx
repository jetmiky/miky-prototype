'use client';

import type { ReactNode } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { PROTOTYPE_TOAST_TITLE } from '@/lib/prototype-data';
import { cn } from '@/lib/utils';

interface PrototypeToastButtonProps {
  label: string;
  description: string;
  icon?: ReactNode;
  className?: string;
  showBadge?: boolean;
}

/**
 * Placeholder button for prototype capabilities that triggers a standard informational toast.
 */
export function PrototypeToastButton({
  label,
  description,
  icon,
  className,
  showBadge = true,
}: PrototypeToastButtonProps) {
  return (
    <button
      type="button"
      onClick={() => toast.info(PROTOTYPE_TOAST_TITLE, { description })}
      className={cn(
        'press inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink',
        className,
      )}
    >
      {icon}
      <span>{label}</span>
      {showBadge ? (
        <Badge className="px-1.5 py-0 text-[10px] font-normal text-ink-3">Prototype</Badge>
      ) : null}
    </button>
  );
}
