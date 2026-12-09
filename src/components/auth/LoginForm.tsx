'use client';

import { LockKeyhole, LogIn } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';

interface LoginFormProps {
  nextPath: string;
}

function readErrorMessage(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const errorValue = 'error' in raw ? raw.error : undefined;
  return typeof errorValue === 'string' && errorValue.trim() ? errorValue : null;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (!response.ok) {
        let message = 'Username atau password tidak valid.';
        try {
          const payload: unknown = await response.json();
          const serverMessage = readErrorMessage(payload);
          if (serverMessage) {
            message = serverMessage;
          }
        } catch {
          // Keep default localized error message if body is not JSON
        }
        setError(message);
        setIsSubmitting(false);
        return;
      }

      window.location.assign(nextPath);
    } catch {
      setError('Gagal menghubungi server autentikasi. Silakan coba lagi.');
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-control border border-danger/20 bg-danger-tint px-3 py-2 text-xs font-medium text-danger"
        >
          {error}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor="login-username" className="block text-xs font-medium text-ink">
          Username
        </label>
        <input
          id="login-username"
          name="username"
          type="text"
          autoComplete="username"
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          disabled={isSubmitting}
          placeholder="Masukkan username demo"
          className="w-full rounded-control border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:opacity-60"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="login-password" className="block text-xs font-medium text-ink">
          Password
        </label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={isSubmitting}
          placeholder="Masukkan password demo"
          className="w-full rounded-control border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:opacity-60"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="press flex w-full items-center justify-center gap-2 rounded-control bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink/90 disabled:cursor-wait disabled:opacity-70"
      >
        <LogIn className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk ke Dashboard'}</span>
      </button>

      <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-ink-3">
        <LockKeyhole className="h-3 w-3 text-accent" strokeWidth={1.75} aria-hidden="true" />
        <span>Sesi terenkripsi HMAC • Cookie HttpOnly</span>
      </div>
    </form>
  );
}
