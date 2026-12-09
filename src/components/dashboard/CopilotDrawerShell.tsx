'use client';

import { MessageSquareText, PanelRight, Sparkles, X } from 'lucide-react';

import type { DemoRole } from '@/lib/roles';
import { cn } from '@/lib/utils';

interface CopilotDrawerShellProps {
  role: DemoRole;
  isOpen: boolean;
  isSplitMode: boolean;
  onOpen: () => void;
  onClose: () => void;
  onToggleSplitMode: () => void;
}

const ROLE_PROMPTS: Record<DemoRole, ReadonlyArray<string>> = {
  'SUB-PWK': [
    'Rapat paket fullboard 25 orang 2 hari di Jakarta.',
    'Lacak tagihan TAG-2026-0001.',
  ],
  'KEU-SATKER': [
    'Periksa usulan revisi 524114 ke 524111.',
    'Lacak tagihan TAG-2026-0002.',
  ],
};

export function CopilotDrawerShell({
  role,
  isOpen,
  isSplitMode,
  onOpen,
  onClose,
  onToggleSplitMode,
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

  const prompts = ROLE_PROMPTS[role];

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
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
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

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
          <p className="font-semibold text-slate-900">
            Shell Copilot siap untuk integrasi CopilotKit (#3)
          </p>
          <p className="mt-1 text-slate-600">
            Role aktif saat ini <span className="font-mono font-semibold">{role}</span>. Simulasi
            fullboard, kartu konfirmasi Booking, dan runtime agen aktif disiapkan pada tahap #3.
          </p>
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Pratinjau Quick Prompt ({role})
          </p>
          <div className="mt-2 space-y-2">
            {prompts.map((prompt) => (
              <div
                key={prompt}
                className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2 text-xs text-slate-600"
              >
                &ldquo;{prompt}&rdquo;
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="border-t border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-400">
          <span>Input copilot aktif setelah CopilotKit terpasang (#3)...</span>
        </div>
      </div>
    </aside>
  );
}
