'use client';

import { useCopilotAction, useCopilotChatInternal, useCopilotReadable } from '@copilotkit/react-core';
import { CopilotChat } from '@copilotkit/react-ui';
import { Send } from 'lucide-react';
import { useMemo } from 'react';

import {
  buildSyntheticCopilotSummary,
  buildSystemInstructions,
  ROLE_PROMPTS,
} from '@/lib/copilot-context';
import type { DemoRole } from '@/lib/roles';
import type { BudgetAccountView } from '@/lib/treasury-service';

import { BookingConfirmationCard } from './BookingConfirmationCard';

interface CopilotSessionBridgeProps {
  role: DemoRole;
  fiscalYear: number;
  unitCode: string;
  accounts: ReadonlyArray<BudgetAccountView>;
  onBookingConfirmed: () => Promise<void> | void;
}

export function CopilotSessionBridge({
  role,
  fiscalYear,
  unitCode,
  accounts,
  onBookingConfirmed,
}: CopilotSessionBridgeProps) {
  const { sendMessage, isLoading } = useCopilotChatInternal();

  const syntheticReadable = useMemo(
    () => buildSyntheticCopilotSummary(role, fiscalYear, unitCode, accounts),
    [accounts, fiscalYear, role, unitCode],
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
            initial:
              role === 'SUB-PWK'
                ? 'Halo! Gunakan quick prompt di atas atau tulis rencana rapat paket fullboard di Jakarta untuk simulasi pagu akun 524114.'
                : 'Halo Keuangan Satker (KEU-SATKER)! Anda dapat memeriksa ringkasan saldo pagu dan meninjau usulan revisi anggaran.',
            placeholder:
              role === 'SUB-PWK'
                ? 'Ketik simulasi fullboard Jakarta...'
                : 'Tanyakan ringkasan pagu Keuangan...',
          }}
        />
      </div>
    </div>
  );
}
