# VaultX Web Edition by Glophins

Hosted web edition of **Glophins VaultX**, completely separate from `app/` (Android) and `vaultx-desktop/` (Windows Desktop), preserving Glophins branding, all vault categories, Double Lock verification, and `VAULTX_ENC_V1` cross-platform backups.

## Architecture & Security

- **Frontend (`src/`):** React 18 + Tailwind CSS responsive UI. Ephemeral `Authorization: Bearer` tokens are held strictly in React memory (never `localStorage` or `sessionStorage`).
- **Backend (`server/`):** Express 5 + Helmet CSP (`X-Frame-Options: DENY`, `no-referrer`, `no-store`) + strict origin validation + `express-rate-limit` + per-session isolated wrapped DEKs (`userId`-scoped queries).
- **Production Database (`server/webStore.js`):** Configured for **MongoDB Atlas** via `MONGODB_URI` (`MONGODB_DB_NAME`, default `vaultx_web`). When `NODE_ENV=production`, startup requires `MONGODB_URI` and refuses to fall back to SQLite.
- **Cryptography (`server/crypto.js`, `server/backupSerializer.js`):**
  - `PBKDF2-HMAC-SHA256` (600,000 iterations) with domain-separated KEK & auth verifier (`vaultx:kek:v1`, `vaultx:auth:v1`).
  - Per-user 256-bit DEK wrapped via `AES-256-GCM` (`vaultx:dek:v1`), and per-record `AES-256-GCM` encryption with fresh 96-bit random IVs.
  - One-time 20-character PBKDF2-verified Recovery Key for account resets.
  - Full `VAULTX_ENC_V1` `.vaultx` export & import compatibility with VaultX Android and Windows Desktop.

## Commands

```bash
cd vaultx-web
npm ci
npm test
npm run build
```

For production on Render with MongoDB Atlas, see `DEPLOY_GUIDE.md` and `render.yaml`.
