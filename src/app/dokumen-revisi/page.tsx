import { Download, FileUp, Info } from 'lucide-react';
import Link from 'next/link';

import { PrototypePageShell } from '@/components/prototype/PrototypePageShell';
import { PrototypeToastButton } from '@/components/prototype/PrototypeToastButton';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatRupiah } from '@/lib/format';
import { PROTOTYPE_REVISION_ROWS } from '@/lib/prototype-data';

export default function DokumenRevisiPrototypePage() {
  return (
    <PrototypePageShell
      activePath="/dokumen-revisi"
      title="Dokumen Revisi POK (Prototype)"
      subtitle="Pratinjau arsip dokumen revisi anggaran menggunakan data statis."
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface p-4 shadow-card">
        <div className="flex items-start gap-2.5 text-xs text-ink-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
          <p>
            Halaman ini tetap berstatus <strong className="text-ink">Prototype</strong> dan bukan
            dependensi alur fungsional. Untuk menguji unggah PDF revisi, deteksi konflik, dan
            persetujuan atomik secara live, alihkan role ke{' '}
            <span className="font-mono font-semibold text-ink">KEU-SATKER</span> di{' '}
            <Link href="/" className="font-medium text-accent underline hover:text-accent-hover">
              Dashboard Fungsional
            </Link>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <PrototypeToastButton
            label="Buat Usulan Baru"
            description="Pembuatan draf usulan revisi multi-satker tersedia di versi berikutnya."
            icon={<FileUp className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />}
          />
          <PrototypeToastButton
            label="Unduh Matriks PDF"
            description="Ekspor dokumen matriks Semula–Menjadi ke PDF belum tersedia di PoC."
            icon={<Download className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />}
          />
        </div>
      </div>

      <div className="space-y-4">
        {PROTOTYPE_REVISION_ROWS.map((doc) => (
          <Card key={doc.requestCode}>
            <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle className="font-mono">{doc.requestCode}</CardTitle>
                  <Badge variant="amber">Prototype</Badge>
                </div>
                <p className="mt-0.5 text-xs text-ink-2">
                  TA {doc.fiscalYear} • Unit {doc.unitCode} • Pergeseran{' '}
                  <span className="font-mono">{doc.shiftLabel}</span>
                </p>
              </div>
              <Badge>{doc.statusLabel}</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-control border border-line bg-well/50 p-3">
                  <p className="font-mono font-semibold text-ink">524114 (Akun Asal)</p>
                  <p className="mt-1 text-ink-2 tabular-nums">
                    Semula {formatRupiah(doc.sourceSemula)} → Menjadi{' '}
                    <strong className="text-ink">{formatRupiah(doc.sourceMenjadi)}</strong>
                  </p>
                </div>
                <div className="rounded-control border border-line bg-well/50 p-3">
                  <p className="font-mono font-semibold text-ink">524111 (Akun Tujuan)</p>
                  <p className="mt-1 text-ink-2 tabular-nums">
                    Semula {formatRupiah(doc.targetSemula)} → Menjadi{' '}
                    <strong className="text-ink">{formatRupiah(doc.targetMenjadi)}</strong>
                  </p>
                </div>
              </div>
              <p className="text-ink-2">{doc.note}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </PrototypePageShell>
  );
}
