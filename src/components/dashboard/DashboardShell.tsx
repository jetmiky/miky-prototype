'use client';

import { CopilotKit } from '@copilotkit/react-core';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import { isDemoRole } from '@/lib/roles';
import type { DemoRole } from '@/lib/roles';
import type { DashboardData, RevisionPreviewResult } from '@/lib/treasury-service';
import { cn } from '@/lib/utils';

import { BudgetTable } from './BudgetTable';
import { CopilotDrawerShell } from './CopilotDrawerShell';
import { DashboardHeader } from './DashboardHeader';
import { KpiGrid } from './KpiGrid';
import { RevisionDropzonePanel } from './RevisionDropzonePanel';
import { RpdChart } from './RpdChart';

interface DashboardShellProps {
  initialData: DashboardData;
  initialRole: DemoRole;
}

interface DashboardApiPayload extends DashboardData {
  role: DemoRole;
}

function isDashboardApiPayload(value: unknown): value is DashboardApiPayload {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (!('role' in value) || !isDemoRole(value.role)) {
    return false;
  }
  return 'accounts' in value && Array.isArray(value.accounts) && 'kpiTotals' in value && 'rpdSeries' in value;
}

export function DashboardShell({ initialData, initialRole }: DashboardShellProps) {
  const [dashboard, setDashboard] = useState<DashboardData>(initialData);
  const [role, setRole] = useState<DemoRole>(initialRole);
  const [isSwitchingRole, setIsSwitchingRole] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isSplitMode, setIsSplitMode] = useState(true);
  const [chatSessionKey, setChatSessionKey] = useState(0);
  const [revisionPreview, setRevisionPreview] = useState<RevisionPreviewResult | null>(null);

  const refreshDashboard = useCallback(async () => {
    const dashRes = await fetch('/api/dashboard', { cache: 'no-store' });
    if (!dashRes.ok) {
      return;
    }
    const raw: unknown = await dashRes.json();
    if (isDashboardApiPayload(raw)) {
      setDashboard(raw);
      setRole(raw.role);
    }
  }, []);

  async function handleRoleChange(nextRole: DemoRole) {
    if (nextRole === role || isSwitchingRole) {
      return;
    }

    setIsSwitchingRole(true);
    try {
      const roleRes = await fetch('/api/session/role', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });

      if (!roleRes.ok) {
        toast.error('Gagal mengganti role demo.');
        return;
      }

      setRole(nextRole);
      setRevisionPreview(null);
      await refreshDashboard();

      toast.success(`Role beralih ke ${nextRole}`, {
        description: 'Simulasi identitas demo diperbarui.',
      });
      setChatSessionKey((prev) => prev + 1);
    } catch {
      toast.error('Koneksi gagal saat mengganti role.');
    } finally {
      setIsSwitchingRole(false);
    }
  }

  return (
    <CopilotKit key={chatSessionKey} runtimeUrl="/api/copilotkit" showDevConsole={false}>
      <div className="min-h-screen bg-slate-50">
        <DashboardHeader
          demoDateLabel={dashboard.demoDateLabel}
          fiscalYear={dashboard.fiscalYear}
          unitCode={dashboard.unitCode}
          role={role}
          isSwitchingRole={isSwitchingRole}
          onRoleChange={(nextRole) => {
            void handleRoleChange(nextRole);
          }}
        />

        <div
          className={cn(
            'w-full',
            isChatOpen && isSplitMode && 'lg:grid lg:grid-cols-[minmax(0,1fr)_420px]',
          )}
        >
          <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                  Ringkasan Pagu &amp; RPD Satker Demo
                </h1>
                <p className="text-sm text-slate-600">
                  Pemantauan ketersediaan pagu Pra-SAKTI dan konsistensi penarikan dana ({dashboard.unitCode}).
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-600 shadow-sm">
                KRO 4821.EBA.994 • SQLite Live Read
              </div>
            </div>

            <KpiGrid kpiTotals={dashboard.kpiTotals} accountCount={dashboard.accounts.length} />

            {role === 'KEU-SATKER' ? (
              <RevisionDropzonePanel
                preview={revisionPreview}
                onPreviewChange={setRevisionPreview}
                onRevisionApproved={refreshDashboard}
              />
            ) : null}

            <RpdChart rpdSeries={dashboard.rpdSeries} />

            <BudgetTable accounts={dashboard.accounts} kpiTotals={dashboard.kpiTotals} />

            <footer className="border-t border-slate-200 pt-4 pb-8 text-xs text-slate-500">
              <p>
                Semua data demo fiktif. Proyek ini tidak berafiliasi dengan sistem resmi mana pun.
              </p>
            </footer>
          </main>

          <CopilotDrawerShell
            role={role}
            fiscalYear={dashboard.fiscalYear}
            unitCode={dashboard.unitCode}
            accounts={dashboard.accounts}
            revisionPreview={role === 'KEU-SATKER' ? revisionPreview : null}
            isOpen={isChatOpen}
            isSplitMode={isSplitMode}
            onOpen={() => setIsChatOpen(true)}
            onClose={() => setIsChatOpen(false)}
            onToggleSplitMode={() => setIsSplitMode((prev) => !prev)}
            onBookingConfirmed={refreshDashboard}
          />
        </div>
      </div>
    </CopilotKit>
  );
}
