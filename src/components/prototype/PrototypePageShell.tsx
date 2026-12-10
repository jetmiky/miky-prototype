import Link from 'next/link';
import type { ReactNode } from 'react';

import { LogoutButton } from '@/components/auth/LogoutButton';
import { Badge } from '@/components/ui/badge';
import { APP_NAV_LINKS } from '@/lib/prototype-data';
import { cn } from '@/lib/utils';

interface PrototypePageShellProps {
  activePath: '/tagihan' | '/dokumen-revisi' | '/konsep-mcp';
  title: string;
  subtitle: string;
  badgeLabel?: string;
  children: ReactNode;
}

export function PrototypePageShell({
  activePath,
  title,
  subtitle,
  badgeLabel = 'Prototype',
  children,
}: PrototypePageShellProps) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-control bg-ink text-sm font-semibold tracking-tight text-white"
              >
                M
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">
                    MIKE 2.0
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-chip bg-warn-tint px-1.5 py-px text-[11px] font-medium text-warn">
                    <span className="h-[5px] w-[5px] rounded-full bg-warn" aria-hidden="true" />
                    Data Demo Sintetis • Pra-SAKTI
                  </span>
                </div>
                <p className="text-xs text-ink-2">Unit Demo SUB-PWK • Tahun Anggaran 2026</p>
              </div>
            </Link>

            <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-1 pl-1">
              {APP_NAV_LINKS.map((item) => {
                const isActive = item.href === activePath;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'press relative inline-flex items-center gap-1.5 rounded-control px-2.5 py-1.5 text-xs font-medium',
                      isActive ? 'text-ink' : 'text-ink-2 hover:bg-well/70 hover:text-ink',
                    )}
                  >
                    <span>{item.label}</span>
                    {item.isPrototype ? (
                      <span className="text-[10px] font-normal text-ink-3">Prototype</span>
                    ) : null}
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-2.5 -bottom-[13px] hidden h-[2px] rounded-full bg-brand lg:block"
                      />
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="press w-fit rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink"
            >
              ← Kembali ke Dashboard Fungsional
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-[-0.02em] text-ink sm:text-[22px]">
                {title}
              </h1>
              <Badge variant="amber">
                <span className="h-[5px] w-[5px] rounded-full bg-warn" aria-hidden="true" />
                {badgeLabel}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-ink-2">{subtitle}</p>
          </div>
          <span className="font-mono text-xs text-ink-3">Data Statis • Non-Transaksional</span>
        </div>

        {children}

        <footer className="border-t border-line pt-4 pb-8 text-xs text-ink-3">
          <p>Semua data demo fiktif. Proyek ini tidak berafiliasi dengan sistem resmi mana pun.</p>
        </footer>
      </main>
    </div>
  );
}
