# MIKE 2.0 — PoC Agentic Pra-SAKTI & Treasury Copilot

Semua data demo fiktif. Proyek ini tidak berafiliasi dengan sistem resmi mana pun.

## Stack

- Next.js 15 (App Router, TypeScript)
- Tailwind CSS
- Recharts
- SQLite (`better-sqlite3` + Drizzle ORM) dengan auto-seed sintetis

## Pengembangan Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Pada first run, database SQLite demo (`data/mike.db`) dibuat otomatis dan diisi fixture sintetis (tanggal demo: 10 Desember 2026, role awal: `SUB-PWK`).

## Build & Verifikasi

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```

## Reset Database Demo

Hentikan proses aplikasi terlebih dahulu sebelum menghapus berkas SQLite (`-wal` dan `-shm`), atau jalankan:

```bash
./scripts/reset-demo-db.sh
```

Script akan menghentikan instance PM2 `mike-demo` (jika berjalan), menghapus `data/mike.db`, `data/mike.db-wal`, dan `data/mike.db-shm`, lalu menyalakan ulang PM2 jika sebelumnya aktif. Pada akses berikutnya, auto-seed akan mengisi ulang database bersih.
