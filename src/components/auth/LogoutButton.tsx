'use client';

import { LogOut } from 'lucide-react';
import { useState } from 'react';

export function LogoutButton() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout(): Promise<void> {
    if (isLoggingOut) {
      return;
    }
    setIsLoggingOut(true);
    try {
      await fetch('/api/logout', { method: 'POST' });
    } finally {
      window.location.assign('/login');
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleLogout()}
      disabled={isLoggingOut}
      title="Keluar dari sesi demo"
      aria-label="Keluar dari sesi demo"
      className="press inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink disabled:opacity-60"
    >
      <LogOut className="h-3.5 w-3.5 text-ink-3" strokeWidth={1.75} aria-hidden="true" />
      <span>{isLoggingOut ? 'Keluar...' : 'Keluar'}</span>
    </button>
  );
}
