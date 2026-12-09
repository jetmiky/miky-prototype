'use client';

import { MessageSquareText, PanelRight, X } from 'lucide-react';

import { CopilotSessionBridge } from '@/components/copilot/CopilotSessionBridge';
import type { DemoRole } from '@/lib/roles';
import type { BudgetAccountView, RevisionPreviewResult } from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

interface CopilotDrawerShellProps {
  role: DemoRole;
  fiscalYear: number;
  unitCode: string;
  accounts: ReadonlyArray<BudgetAccountView>;
  revisionPreview: RevisionPreviewResult | null;
  isOpen: boolean;
  isSplitMode: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggleSplitMode: () => void;
  onBookingConfirmed: () => Promise<void> | void;
}

export function CopilotDrawerShell({
  role,
  fiscalYear,
  unitCode,
  accounts,
  revisionPreview,
  isOpen,
  isSplitMode,
  onOpen,
  onClose,
  onToggleSplitMode,
  onBookingConfirmed,
}: CopilotDrawerShellProps) {
  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label="Buka MIKE Copilot"
        aria-expanded="false"
        className="press fixed bottom-6 right-6 z-40 inline-flex origin-bottom-right animate-pop-in items-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-float hover:bg-ink/90"
      >
        <MessageSquareText
          className="h-4 w-4 text-white/70"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>MIKE Copilot</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Panel MIKE Copilot"
      className={cn(
        'flex origin-right animate-drawer-in flex-col border-l border-line bg-surface',
        isSplitMode
          ? 'fixed inset-y-0 right-0 z-40 w-full max-w-md shadow-float lg:sticky lg:top-[61px] lg:z-20 lg:h-[calc(100vh-61px)] lg:max-w-none lg:shadow-none'
          : 'fixed inset-y-0 right-0 z-40 w-full max-w-md shadow-float',
      )}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-control bg-well text-xs font-semibold text-ink"
          >
            M
          </span>
          <div>
            <h2 className="text-sm font-semibold tracking-[-0.01em] text-ink">MIKE Copilot</h2>
            <p className="font-mono text-[11px] text-ink-3">Sesi {role}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSplitMode}
            aria-pressed={isSplitMode}
            title="Alihkan mode Split layar"
            className={cn(
              'press inline-flex items-center gap-1 rounded-control border px-2.5 py-1 text-xs font-medium',
              isSplitMode
                ? 'border-line-strong bg-well text-ink'
                : 'border-line bg-surface text-ink-2 hover:bg-well/60 hover:text-ink',
            )}
          >
            <PanelRight className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
            <span>{isSplitMode ? 'Mode Split' : 'Split'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel chat"
            className="press rounded-control p-1.5 text-ink-3 hover:bg-well hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      <CopilotSessionBridge
        role={role}
        fiscalYear={fiscalYear}
        unitCode={unitCode}
        accounts={accounts}
        revisionPreview={revisionPreview}
        onBookingConfirmed={onBookingConfirmed}
      />
    </aside>
  );
}
