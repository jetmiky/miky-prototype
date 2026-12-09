'use client';

import { useCopilotAction, useCopilotChatInternal, useCopilotReadable } from '@copilotkit/react-core';
import { CopilotChat } from '@copilotkit/react-ui';
import { Send } from 'lucide-react';
import { useMemo } from 'react';

import {
  buildSyntheticCopilotSummary,
  buildSystemInstructions,
  ROLE_CHAT_LABELS,
  ROLE_PROMPTS,
} from '@/lib/copilot-context';
import { formatRupiah } from '@/lib/format';
import type { DemoRole } from '@/lib/roles';
import type { BudgetAccountView, RevisionPreviewResult } from '@/lib/treasury-service';

import { BookingConfirmationCard } from './BookingConfirmationCard';
import { TagihanTrackingCard, parseTrackResult } from './TagihanTrackingCard';

interface CopilotSessionBridgeProps {
  role: DemoRole;
  fiscalYear: number;
  unitCode: string;
  accounts: ReadonlyArray<BudgetAccountView>;
  revisionPreview: RevisionPreviewResult | null;
  onBookingConfirmed: () => Promise<void> | void;
}

export function CopilotSessionBridge({
  role,
  fiscalYear,
  unitCode,
  accounts,
  revisionPreview,
  onBookingConfirmed,
}: CopilotSessionBridgeProps) {
  const { sendMessage, isLoading } = useCopilotChatInternal();

  const syntheticReadable = useMemo(
    () => buildSyntheticCopilotSummary(role, fiscalYear, unitCode, accounts, revisionPreview),
    [accounts, fiscalYear, revisionPreview, role, unitCode],
  );

  useCopilotReadable({
    description:
      'Ringkasan sintetis sesi role demo dan saldo pagu akun 524114 serta 524111 (data demo fiktif).',
    value: syntheticReadable,
  });

  useCopilotAction({
    name: 'simulateFullboardBooking',
    available: role === 'SUB-PWK' ? 'enabled' : 'disabled',
    description:
      'Menampilkan kartu simulasi dan konfirmasi Booking rapat paket fullboard di Jakarta pada akun 524114. Panggil hanya jika role aktif SUB-PWK, kegiatan adalah rapat paket fullboard di Jakarta, dan jumlah peserta serta jumlah hari merupakan bilangan bulat positif yang jelas.',
    parameters: [
      {
        name: 'participants',
        type: 'number',
        description: 'Jumlah peserta rapat fullboard (bilangan bulat positif).',
        required: true,
      },
      {
        name: 'days',
        type: 'number',
        description: 'Jumlah hari rapat fullboard (bilangan bulat positif).',
        required: true,
      },
    ],
    renderAndWaitForResponse: ({ args, status, respond }) => (
      <BookingConfirmationCard
        participants={args.participants}
        days={args.days}
        role={role}
        status={status}
        onBookingConfirmed={onBookingConfirmed}
        respond={respond}
      />
    ),
  });

  useCopilotAction({
    name: 'ringkasPreviewRevisi',
    available: role === 'KEU-SATKER' ? 'enabled' : 'disabled',
    description:
      'Menampilkan ringkasan hasil cek server untuk preview revisi PDF yang sedang terbuka di dashboard KEU-SATKER (tanpa menulis DB dan tanpa catatan RPD).',
    parameters: [],
    handler: async () => {
      if (role !== 'KEU-SATKER') {
        return { error: 'Hanya tersedia untuk role KEU-SATKER.' };
      }
      if (!revisionPreview) {
        return { status: 'NO_PREVIEW', message: 'Belum ada PDF revisi yang diunggah di dropzone.' };
      }
      return {
        requestCode: revisionPreview.requestCode,
        status: revisionPreview.status,
        canApprove: revisionPreview.canApprove,
        conflictReason: revisionPreview.conflictReason,
        source: {
          code: revisionPreview.sourceRow.code,
          semula: revisionPreview.sourceRow.semula,
          menjadi: revisionPreview.sourceRow.menjadi,
          projectedSisa: revisionPreview.sourceRow.projectedSisaPaguEfektif,
        },
        target: {
          code: revisionPreview.targetRow.code,
          semula: revisionPreview.targetRow.semula,
          menjadi: revisionPreview.targetRow.menjadi,
          projectedSisa: revisionPreview.targetRow.projectedSisaPaguEfektif,
        },
      };
    },
    render: () => {
      if (role !== 'KEU-SATKER' || !revisionPreview) {
        return (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            Unggah PDF revisi di dropzone dashboard KEU-SATKER untuk melihat hasil cek server.
          </div>
        );
      }
      return (
        <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-sm">
          <p className="font-mono font-semibold text-slate-900">
            {revisionPreview.requestCode} • {revisionPreview.status}
          </p>
          <p className="mt-1 text-slate-600">
            524114: {formatRupiah(revisionPreview.sourceRow.semula)} →{' '}
            {formatRupiah(revisionPreview.sourceRow.menjadi)} (Proyeksi sisa:{' '}
            {formatRupiah(revisionPreview.sourceRow.projectedSisaPaguEfektif)})
          </p>
          <p className="text-slate-600">
            524111: {formatRupiah(revisionPreview.targetRow.semula)} →{' '}
            {formatRupiah(revisionPreview.targetRow.menjadi)} (Proyeksi sisa:{' '}
            {formatRupiah(revisionPreview.targetRow.projectedSisaPaguEfektif)})
          </p>
          {revisionPreview.conflictReason ? (
            <p className="mt-1.5 font-medium text-amber-800">{revisionPreview.conflictReason}</p>
          ) : (
            <p className="mt-1.5 font-medium text-emerald-700">
              Valid — silakan klik Setujui pada kartu matriks di dashboard.
            </p>
          )}
        </div>
      );
    },
  });

  useCopilotAction({
    name: 'trackTagihan',
    description:
      'Melacak status Tagihan secara read-only berdasarkan nomor Tagihan persis, nomor ST persis, atau nama PIC lengkap (tanpa membedakan kapitalisasi). Tidak menulis ke DB atau memajukan tahap.',
    parameters: [
      {
        name: 'query',
        type: 'string',
        description: 'Nomor Tagihan, nomor ST, atau nama lengkap PIC yang dicari.',
        required: true,
      },
    ],
    handler: async ({ query }) => {
      const response = await fetch(`/api/tagihan/track?q=${encodeURIComponent(query)}`, {
        cache: 'no-store',
      });
      const raw: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof raw === 'object' && raw !== null && 'error' in raw && typeof raw.error === 'string'
            ? raw.error
            : 'Gagal melacak Tagihan.';
        return { query, matches: [], error: message };
      }
      return raw;
    },
    render: ({ args, status, result }) => {
      const safeResult: unknown = result;
      return (
        <TagihanTrackingCard
          query={args.query}
          status={status}
          parsed={parseTrackResult(safeResult)}
        />
      );
    },
  });

  const prompts = ROLE_PROMPTS[role];

  async function handleQuickPrompt(prompt: string) {
    if (isLoading) {
      return;
    }
    await sendMessage({
      id: crypto.randomUUID(),
      role: 'user',
      content: prompt,
    });
  }

  return (
    <div className="mike-copilot-theme flex min-h-0 flex-1 flex-col">
      <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          Quick Prompt ({role})
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isLoading}
              onClick={() => {
                void handleQuickPrompt(prompt);
              }}
              data-testid="quick-prompt-chip"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-emerald-900 shadow-sm transition-colors hover:border-emerald-400 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-3 w-3 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{prompt}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1">
        <CopilotChat
          className="h-full"
          instructions={buildSystemInstructions(role)}
          suggestions={[]}
          labels={{
            title: 'MIKE Copilot',
            initial: ROLE_CHAT_LABELS[role].initial,
            placeholder: ROLE_CHAT_LABELS[role].placeholder,
          }}
        />
      </div>
    </div>
  );
}
