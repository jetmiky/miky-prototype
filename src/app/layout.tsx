import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';

import '@copilotkit/react-ui/styles.css';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'MIKE 2.0 — PoC Agentic Pra-SAKTI & Treasury Copilot',
  description:
    'Dashboard PoC Pra-SAKTI dengan data sintetis dari SQLite. Semua data demo fiktif.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-bg font-sans text-ink antialiased">
        {children}
        <Toaster
          position="bottom-left"
          toastOptions={{
            classNames: {
              toast: 'rounded-card border border-line bg-surface text-ink shadow-float text-sm',
              description: 'text-ink-2',
            },
          }}
        />
      </body>
    </html>
  );
}
