'use client';

import { MessageSquareText, PanelRight, Sparkles, X } from 'lucide-react';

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
        className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2.5 rounded-full bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition-all hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
      >
        <MessageSquareText className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        <span>MIKE Copilot</span>
      </button>
    );
  }

  return (
    <aside
      aria-label="Panel MIKE Copilot"
      className={cn(
        'flex flex-col border-l border-slate-200 bg-white shadow-xl',
        isSplitMode
          ? 'fixed inset-y-0 right-0 z-40 w-full max-w-md lg:sticky lg:top-[65px] lg:z-20 lg:h-[calc(100vh-65px)] lg:max-w-none lg:shadow-none'
          : 'fixed inset-y-0 right-0 z-40 w-full max-w-md',
      )}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">MIKE Copilot</h2>
            <p className="font-mono text-[11px] text-slate-500">Sesi {role}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSplitMode}
            aria-pressed={isSplitMode}
            title="Alihkan mode Split layar"
            className={cn(
              'inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
              isSplitMode
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
            )}
          >
            <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSplitMode ? 'Mode Split' : 'Split'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel chat"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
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
