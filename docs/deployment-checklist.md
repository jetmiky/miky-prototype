# MIKE 2.0 Deployment & Funnel Smoke Test Checklist (PoC)

Operational runbook for deploying the MIKE 2.0 demo behind Tailscale Funnel with Basic Auth and CopilotKit rate limiting.

> **Security notice:** Never commit `.env*`, `data/*.db*`, API keys, Basic Auth credentials, or live Funnel hostnames to this public repository.

## 1. Environment Configuration (`.env.local`)

Ensure `.env.local` exists on the server (untracked by Git) with all required keys:

- `SUBQ_API_KEY`: Subquadratic API key for `subq-savant-1.4`
- `BASIC_AUTH_USER`: HTTP Basic Auth username for demo access
- `BASIC_AUTH_PASS`: HTTP Basic Auth password for demo access

Optional:
- `COPILOT_RATE_LIMIT_MAX`: Max `POST /api/copilotkit` requests per 60-second sliding window per client IP (default: `30`)

## 2. Build & Start Single-Instance PM2 (Fork Mode)

Run Next.js bound strictly to `127.0.0.1:3000` with one PM2 fork instance (required for `better-sqlite3` single-writer safety and in-memory rate limiting):

```bash
npm ci
npm run build
npx pm2 start ecosystem.config.cjs
npx pm2 status
```

To reset the demo SQLite database cleanly from a fresh seed:

```bash
./scripts/reset-demo-db.sh
```

## 3. Enable Tailscale Funnel (Background)

Expose `127.0.0.1:3000` via Tailscale Funnel only **after** Basic Auth and rate limiting are active:

```bash
tailscale funnel --bg 3000
tailscale funnel status
```

## 4. Verify Auth & Rate Limit Before Sharing URL

Test unauthenticated access returns `401` with `WWW-Authenticate` (replace `<FUNNEL_URL>` with the active Funnel origin):

```bash
curl -i <FUNNEL_URL>/
curl -i -X POST <FUNNEL_URL>/api/copilotkit
```

Expected: HTTP `401 Authentication required` and `WWW-Authenticate: Basic realm="MIKE Demo"`.

Verify authenticated access returns `200` on `/`:

```bash
curl -i -u "$BASIC_AUTH_USER:$BASIC_AUTH_PASS" <FUNNEL_URL>/
```

## 5. End-to-End SSE Booking Smoke Test

From a clean seeded DB (`./scripts/reset-demo-db.sh`):

1. Open `<FUNNEL_URL>` in a browser and authenticate with Basic Auth credentials.
2. Open Copilot chat as `SUB-PWK` and run the demo fullboard prompt (e.g., 25 participants, 2 days in Jakarta, account `524114`).
3. Confirm live SSE streaming renders the confirmation card (`renderAndWaitForResponse`).
4. Click **Kunci Pagu & Ajukan** and verify:
   - A `Tagihan` number is issued (`TAG-2026-...`).
   - Account `524114` `Blocked` increases by `Rp47.500.000` and `Sisa Pagu Efektif` drops from `Rp65.000.000` to `Rp17.500.000` live in split view.
   - `Realisasi` and the RPD chart remain unchanged.

**Fallback:** If Tailscale Funnel protection or SSE streaming fails during presentation, run the live flow on `http://127.0.0.1:3000` or show a clearly labeled **Rekaman Demo** backup of a passing run (never fake chat output).

## 6. Post-Event Teardown Checklist

Immediately after the demo / evaluation session:

1. Disable Tailscale Funnel:
   ```bash
   tailscale funnel reset
   tailscale funnel status
   ```
2. Revoke or rotate `SUBQ_API_KEY` in the Subquadratic dashboard.
3. Stop and delete the PM2 process:
   ```bash
   npx pm2 stop mike-demo && npx pm2 delete mike-demo
   ```

## PoC Controls vs Production Scope

- **Implemented for PoC:** HTTP Basic Auth in Next.js middleware (`BASIC_AUTH_USER`/`BASIC_AUTH_PASS`), per-IP in-memory sliding-window rate limit (`30 req/min`) on `POST /api/copilotkit`, single-instance PM2 fork bound to `127.0.0.1:3000`, synthetic demo data only.
- **Not in PoC (required for production):** SSO / OIDC session management, distributed rate limiting (e.g., Redis), audit logging, WAF, and live SAKTI/SPAN integration.
