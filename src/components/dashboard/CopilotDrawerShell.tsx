'use client';

import { Maximize2, MessageSquareText, Minimize2, PanelRight, X } from 'lucide-react';
import { useEffect } from 'react';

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
  isFullscreen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggleSplitMode: () => void;
  onToggleFullscreen: () => void;
  onExitFullscreen: () => void;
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
  isFullscreen,
  onOpen,
  onClose,
  onToggleSplitMode,
  onToggleFullscreen,
  onExitFullscreen,
  onBookingConfirmed,
}: CopilotDrawerShellProps) {
  useEffect(() => {
    if (!isOpen || !isFullscreen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        event.preventDefault();
        onExitFullscreen();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isFullscreen, isOpen, onExitFullscreen]);

  useEffect(() => {
    if (!isOpen || !isFullscreen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isFullscreen, isOpen]);

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={onOpen}
        aria-label="Buka MIKE Copilot"
        aria-expanded="false"
        className="press fixed bottom-6 right-6 z-40 inline-flex origin-bottom-right animate-pop-in items-center gap-2 rounded-control border border-ink bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-float hover:bg-ink/90"
      >
        <span className="h-2 w-2 rounded-full bg-brand" aria-hidden="true" />
        <MessageSquareText
          className="h-4 w-4 text-white/80"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <span>MIKE Copilot</span>
      </button>
    );
  }

  let asidePositionClasses =
    'fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-line shadow-float';
  if (isFullscreen) {
    asidePositionClasses =
      'mike-copilot-fullscreen fixed inset-0 z-50 h-dvh w-full max-w-none border-l-0 shadow-float';
  } else if (isSplitMode) {
    asidePositionClasses =
      'fixed inset-y-0 right-0 z-40 w-full max-w-md border-l border-line shadow-float lg:sticky lg:top-[61px] lg:z-20 lg:h-[calc(100vh-61px)] lg:max-w-none lg:shadow-none';
  }

  return (
    <aside
      aria-label="Panel MIKE Copilot"
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      className={cn(
        'flex origin-right animate-drawer-in flex-col bg-surface transition-[width,max-width,box-shadow,border-color] duration-[260ms] ease-drawer',
        asidePositionClasses,
      )}
    >
      <div className="shrink-0 border-b border-line px-4 py-3">
        <div
          className={cn(
            'flex w-full items-center justify-between',
            isFullscreen && 'mx-auto max-w-4xl',
          )}
        >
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
              aria-pressed={!isFullscreen && isSplitMode}
              title={isFullscreen ? 'Keluar layar penuh ke Mode Split' : 'Alihkan mode Split layar'}
              className={cn(
                'press inline-flex items-center gap-1 rounded-control border px-2.5 py-1 text-xs font-medium',
                !isFullscreen && isSplitMode
                  ? 'border-line-strong bg-well text-ink'
                  : 'border-line bg-surface text-ink-2 hover:bg-well/60 hover:text-ink',
              )}
            >
              <PanelRight className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
              <span>{isSplitMode && !isFullscreen ? 'Mode Split' : 'Split'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              data-testid="copilot-fullscreen-toggle"
              aria-pressed={isFullscreen}
              aria-label={isFullscreen ? 'Keluar layar penuh' : 'Perluas panel chat ke layar penuh'}
              title={isFullscreen ? 'Keluar layar penuh (Esc)' : 'Layar penuh'}
              className={cn(
                'press inline-flex items-center gap-1 rounded-control border px-2.5 py-1 text-xs font-medium',
                isFullscreen
                  ? 'border-line-strong bg-well text-ink'
                  : 'border-line bg-surface text-ink-2 hover:bg-well/60 hover:text-ink',
              )}
            >
              {isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5 text-ink-2" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isFullscreen ? 'Kecilkan' : 'Penuh'}</span>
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
      </div>

      <CopilotSessionBridge
        role={role}
        fiscalYear={fiscalYear}
        unitCode={unitCode}
        accounts={accounts}
        revisionPreview={revisionPreview}
        isFullscreen={isFullscreen}
        onBookingConfirmed={onBookingConfirmed}
      />
    </aside>
  );
}
