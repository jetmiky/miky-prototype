import { AlertTriangle, Blocks, ShieldCheck } from 'lucide-react';

import { PrototypePageShell } from '@/components/prototype/PrototypePageShell';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MCP_CONTRACT_EXAMPLES, MCP_PITCH_MESSAGE } from '@/lib/prototype-data';

export default function KonsepMcpPage() {
  return (
    <PrototypePageShell
      activePath="/konsep-mcp"
      title="Konsep Integrasi MCP"
      subtitle="Ilustrasi arsitektur dan contoh kontrak alat (tool contract) — tidak menjalankan server MCP aktif."
      badgeLabel="Konsep / Non-Aktif"
    >
      <Card className="border-accent/25 bg-accent-tint/40">
        <CardContent className="flex items-start gap-3 p-4 text-xs text-ink">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-accent"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="space-y-1">
            <p className="font-semibold text-ink">Posisi MIKE terhadap Chatbot Informasi Internal</p>
            <p className="leading-relaxed text-ink-2">{MCP_PITCH_MESSAGE}</p>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-start gap-2.5 rounded-card border border-warn/30 bg-warn-tint p-4 text-xs text-ink">
        <AlertTriangle
          className="mt-0.5 h-4 w-4 shrink-0 text-warn"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div>
          <p className="font-semibold">Bukan Konektor Aktif</p>
          <p className="mt-0.5 text-ink-2">
            Halaman ini hanya dokumentasi konsep kontrak MCP. Tidak ada server MCP yang dijalankan
            dan tidak ada endpoint konektor aktif yang siap disambungkan ke chatbot eksternal.
          </p>
        </div>
      </div>

      <section aria-label="Contoh Kontrak MCP Ilustratif" className="grid gap-4 md:grid-cols-2">
        {MCP_CONTRACT_EXAMPLES.map((contract) => (
          <Card key={contract.name}>
            <CardHeader className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Blocks className="h-4 w-4 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
                  <CardTitle className="font-mono text-sm">{contract.name}</CardTitle>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={contract.isFutureProposal ? 'amber' : 'default'}>
                    {contract.isFutureProposal ? 'Usulan Masa Depan' : 'Contoh Read-Only'}
                  </Badge>
                  {contract.requiresHumanConfirmation ? (
                    <Badge variant="emerald">Wajib Konfirmasi Pegawai di MIKE</Badge>
                  ) : null}
                </div>
              </div>
              <p className="text-xs text-ink-2">{contract.summary}</p>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[11px]">
              <div className="rounded-control border border-line bg-well/60 p-2.5">
                <p className="font-medium text-ink-2">Contoh Input (Ilustratif)</p>
                <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-ink">
                  {contract.inputExample}
                </pre>
              </div>
              <div className="rounded-control border border-line bg-well/60 p-2.5">
                <p className="font-medium text-ink-2">Contoh Output (Ilustratif)</p>
                <pre className="mt-1 overflow-x-auto font-mono text-[11px] text-ink">
                  {contract.outputExample}
                </pre>
              </div>
              <p className="text-ink-3">{contract.guardrailNote}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Ilustrasi Batas Arsitektur (Non-Konektabel)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs text-ink-2">
          <pre className="overflow-x-auto rounded-control border border-line bg-well/60 p-3 font-mono text-[11px] text-ink">
{`[Chatbot Informasi Internal]  --(hanya Q&A / info kebijakan)-->  Pegawai
[MIKE 2.0 App]               --(eksekusi proses Pra-SAKTI di dalam app + konfirmasi pegawai)--> SQLite
[Contoh Kontrak MCP]         --(ilustrasi konsep; TIDAK aktif / TIDAK terpasang)--> [Tidak ada server MCP]`}
          </pre>
          <p className="text-[11px] text-ink-3">
            Catatan: Apabila di masa depan `create_budget_booking` diadopsi, klien hanya dapat
            menyiapkan draf usulan dan tetap memerlukan konfirmasi eksplisit pegawai di antarmuka
            MIKE sebelum mengunci pagu.
          </p>
        </CardContent>
      </Card>
    </PrototypePageShell>
  );
}
