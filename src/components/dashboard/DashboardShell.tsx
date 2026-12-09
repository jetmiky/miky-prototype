'use client';

import { CopilotKit } from '@copilotkit/react-core';
import { Download, Maximize2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import { PrototypeToastButton } from '@/components/prototype/PrototypeToastButton';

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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [chatSessionKey, setChatSessionKey] = useState(0);
  const [revisionPreview, setRevisionPreview] = useState<RevisionPreviewResult | null>(null);

  const handleExitFullscreen = useCallback(() => {
    setIsFullscreen(false);
  }, []);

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
      <div className="min-h-screen bg-bg">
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
          <main
            key={role}
            className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6"
          >
            <div className="animate-fade-up flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[22px]">
                  Ringkasan Pagu &amp; RPD Satker Demo
                </h1>
                <p className="text-sm text-ink-2">
                  Pemantauan ketersediaan pagu Pra-SAKTI dan konsistensi penarikan dana ({dashboard.unitCode}).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <PrototypeToastButton
                  label="Ekspor PDF"
                  description="Ekspor laporan dashboard ke PDF belum tersedia di versi PoC."
                  icon={
                    <Download
                      className="h-3.5 w-3.5 text-ink-3"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  }
                />
                <PrototypeToastButton
                  label="Fullscreen"
                  description="Mode layar penuh belum tersedia di versi PoC."
                  icon={
                    <Maximize2
                      className="h-3.5 w-3.5 text-ink-3"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  }
                />
                <span className="font-mono text-xs text-ink-3">
                  KRO 4821.EBA.994 • SQLite Live Read
                </span>
              </div>
            </div>

            <div className="animate-fade-up" style={{ animationDelay: '40ms' }}>
              <KpiGrid kpiTotals={dashboard.kpiTotals} accountCount={dashboard.accounts.length} />
            </div>

            {role === 'KEU-SATKER' ? (
              <div className="animate-fade-up" style={{ animationDelay: '60ms' }}>
                <RevisionDropzonePanel
                  preview={revisionPreview}
                  onPreviewChange={setRevisionPreview}
                  onRevisionApproved={refreshDashboard}
                />
              </div>
            ) : null}

            <div className="animate-fade-up" style={{ animationDelay: '80ms' }}>
              <RpdChart rpdSeries={dashboard.rpdSeries} />
            </div>

            <div className="animate-fade-up" style={{ animationDelay: '120ms' }}>
              <BudgetTable accounts={dashboard.accounts} kpiTotals={dashboard.kpiTotals} />
            </div>

            <footer className="border-t border-line pt-4 pb-8 text-xs text-ink-3">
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
            isFullscreen={isFullscreen}
            onOpen={() => setIsChatOpen(true)}
            onClose={() => {
              setIsChatOpen(false);
              setIsFullscreen(false);
            }}
            onToggleSplitMode={() => {
              if (isFullscreen) {
                setIsFullscreen(false);
                setIsSplitMode(true);
                return;
              }
              setIsSplitMode((prev) => !prev);
            }}
            onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
            onExitFullscreen={handleExitFullscreen}
            onBookingConfirmed={refreshDashboard}
          />
        </div>
      </div>
    </CopilotKit>
  );
}
