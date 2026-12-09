import { Download, FilePlus2, Info } from 'lucide-react';
import Link from 'next/link';

import { PrototypePageShell } from '@/components/prototype/PrototypePageShell';
import { PrototypeToastButton } from '@/components/prototype/PrototypeToastButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRupiah } from '@/lib/format';
import { PROTOTYPE_TAGIHAN_ROWS } from '@/lib/prototype-data';

export default function TagihanPrototypePage() {
  return (
    <PrototypePageShell
      activePath="/tagihan"
      title="Daftar Tagihan Satker (Prototype)"
      subtitle="Pratinjau tabel pengajuan tagihan lintas unit menggunakan data statis demo."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
        <div className="flex items-start gap-2.5 text-xs text-ink-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
          <p>
            Halaman ini bersifat <strong className="text-ink">Prototype</strong> (data statis).
            Untuk membuat Booking baru atau melacak posisi Tagihan secara live dari SQLite,
            gunakan panel <strong className="text-ink">MIKE Copilot</strong> di{' '}
            <Link href="/" className="font-medium text-accent underline hover:text-accent-hover">
              Dashboard
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrototypeToastButton
            label="Ajukan SPBy"
            description="Penerbitan SPBy langsung dari halaman Tagihan belum tersedia di PoC ini."
            icon={<FilePlus2 className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />}
          />
          <PrototypeToastButton
            label="Ekspor PDF"
            description="Ekspor daftar Tagihan ke PDF belum tersedia di versi PoC."
            icon={<Download className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />}
          />
        </div>
      </div>

      <Card className="overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b border-line">
          <CardTitle>Arsip Statis Tagihan Demo</CardTitle>
          <Badge>Data Statis</Badge>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-sm">
              <thead className="bg-well/60">
                <tr>
                  <th className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                    No. Tagihan
                  </th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                    Unit / Akun
                  </th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                    Kegiatan
                  </th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                    PIC / ST / SPBy
                  </th>
                  <th className="px-4 py-2.5 text-right text-[11px] font-medium text-ink-2">
                    Nominal
                  </th>
                  <th className="px-4 py-2.5 text-left text-[11px] font-medium text-ink-2">
                    Tahap
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60 bg-surface">
                {PROTOTYPE_TAGIHAN_ROWS.map((row) => (
                  <tr key={row.tagihanNo} className="hover:bg-well/40">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-ink">
                      {row.tagihanNo}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-2">
                      <span className="font-medium text-ink">{row.unitCode}</span> •{' '}
                      <span className="font-mono">{row.accountCode}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink">{row.activityName}</td>
                    <td className="px-4 py-3 text-xs text-ink-2">
                      <div className="font-medium text-ink">{row.picName}</div>
                      <div className="font-mono text-[11px] text-ink-3">
                        {row.stNo} • {row.spbyNo}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs font-medium text-ink tabular-nums">
                      {formatRupiah(row.amount)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge>{row.stageLabel}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PrototypePageShell>
  );
}
