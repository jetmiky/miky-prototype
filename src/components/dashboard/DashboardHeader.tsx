'use client';

import { CalendarDays, Landmark, ShieldAlert, UserCheck } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { DEMO_ROLES, getDemoRoleLabel } from '@/lib/roles';
import type { DemoRole } from '@/lib/roles';
import { cn } from '@/lib/utils';

interface DashboardHeaderProps {
  demoDateLabel: string;
  fiscalYear: number;
  unitCode: string;
  role: DemoRole;
  isSwitchingRole: boolean;
  onRoleChange: (nextRole: DemoRole) => void;
}

const UPCOMING_NAV_ITEMS = [
  { label: 'Tagihan', issueHint: 'Tracking Tagihan disiapkan pada tahap berikutnya.' },
  { label: 'Dokumen Revisi', issueHint: 'Halaman Dokumen Revisi bersifat Prototype.' },
  { label: 'Integrasi MCP', issueHint: 'Halaman Konsep Integrasi MCP disiapkan di tahap akhir.' },
] as const;

export function DashboardHeader({
  demoDateLabel,
  fiscalYear,
  unitCode,
  role,
  isSwitchingRole,
  onRoleChange,
}: DashboardHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm">
              <Landmark className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-slate-900">
                  MIKE 2.0
                </span>
                <Badge variant="amber" className="px-2 text-[11px]">
                  <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                  Data Demo Sintetis • Pra-SAKTI
                </Badge>
              </div>
              <p className="text-xs text-slate-500">
                Unit Demo {unitCode} • Tahun Anggaran {fiscalYear}
              </p>
            </div>
          </div>

          <nav aria-label="Navigasi utama" className="hidden items-center gap-1 pl-2 md:flex">
            <span className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
              Dashboard
            </span>
            {UPCOMING_NAV_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => toast.info('Tersedia di versi berikutnya', { description: item.issueHint })}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                <span>{item.label}</span>
                <Badge className="rounded px-1.5 py-0 text-[10px] text-slate-500">
                  Prototype
                </Badge>
              </button>
            ))}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700"
            title="Tanggal referensi demo tetap"
          >
            <CalendarDays className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span>Tanggal Demo:</span>
            <strong className="font-semibold text-slate-900">{demoDateLabel}</strong>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
            role="group"
            aria-label="Simulasi Role Demo (bukan login produksi)"
            title="Simulasi Role Demo (bukan login produksi)"
          >
            <span className="hidden items-center gap-1 px-2 text-[11px] font-medium text-slate-500 sm:inline-flex">
              <UserCheck className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Simulasi Role:
            </span>
            {DEMO_ROLES.map((candidate) => {
              const active = role === candidate;
              return (
                <button
                  key={candidate}
                  type="button"
                  disabled={isSwitchingRole}
                  onClick={() => onRoleChange(candidate)}
                  title={getDemoRoleLabel(candidate)}
                  aria-pressed={active}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition-colors',
                    active
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900',
                    isSwitchingRole && 'cursor-wait opacity-70',
                  )}
                >
                  {candidate}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
}
