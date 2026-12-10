import type { Metadata } from 'next';

import { LoginForm } from '@/components/auth/LoginForm';
import { sanitizeNextPath } from '@/lib/auth-session';

export const metadata: Metadata = {
  title: 'Masuk — MIKE 2.0 PoC Pra-SAKTI',
  description: 'Autentikasi akses demo MIKE 2.0 Agentic Pra-SAKTI & Treasury Copilot.',
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | Array<string> }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const resolvedParams = await searchParams;
  const rawNext = Array.isArray(resolvedParams.next)
    ? resolvedParams.next[0]
    : resolvedParams.next;
  const safeNext = sanitizeNextPath(rawNext);

  return (
    <div className="flex min-h-screen flex-col justify-center bg-bg bg-[radial-gradient(ellipse_60%_40%_at_50%_0%,rgba(43,92,230,0.06),transparent)] px-4 py-12">
      <div className="mx-auto w-full max-w-[400px] animate-fade-up rounded-card border border-line bg-surface p-6 shadow-card sm:p-7">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-ink text-sm font-semibold tracking-tight text-white"
            >
              M
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-[-0.02em] text-ink">
                MIKE 2.0
              </h1>
              <p className="text-xs text-ink-2">Agentic Pra-SAKTI & Treasury Copilot</p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-chip bg-brand-tint px-2 py-0.5 text-[11px] font-medium text-brand">
            <span className="h-[5px] w-[5px] rounded-full bg-brand" aria-hidden="true" />
            PoC
          </span>
        </div>

        <div className="mb-5 rounded-control border border-line bg-well/60 px-3 py-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-warn">
            <span className="h-[5px] w-[5px] rounded-full bg-warn" aria-hidden="true" />
            <span>Data Demo Sintetis • Pra-SAKTI</span>
          </div>
          <p className="mt-0.5 text-[11px] text-ink-2">
            Masuk dengan kredensial demo untuk membuka dashboard unit SUB-PWK.
          </p>
        </div>

        <LoginForm nextPath={safeNext} />
      </div>

      <p className="mt-6 text-center text-xs text-ink-3">
        Semua data demo fiktif. Proyek ini tidak berafiliasi dengan sistem resmi mana pun.
      </p>
    </div>
  );
}
