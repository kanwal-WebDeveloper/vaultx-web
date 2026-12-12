# VaultX Web Edition — MongoDB Atlas + Render Deployment Guide

VaultX Web Edition (`vaultx-web/`) is a standalone Express + React application. In production (`NODE_ENV=production`), the backend **requires `MONGODB_URI`** for **MongoDB Atlas** and refuses to silently fall back to local SQLite.

---

## Step 1 — Configure MongoDB Atlas

Log in to **MongoDB Atlas** (`https://cloud.mongodb.com`) and select your cluster (M0 Free Tier or higher works):

### 1A. Database Access (Create Application User)
1. In the left sidebar under **SECURITY**, click **Database Access**.
2. Click **+ Add New Database User**.
3. Authentication Method: **Password**.
4. Enter a username (e.g. `vaultx_web_app`) and click **Autogenerate Secure Password** (save it temporarily in a password manager; avoid unencoded special characters or URL-encode them if customizing).
5. Under **Database User Privileges**, select **Built-in Role** -> **Read and write to any database** (or grant `readWrite` on database `vaultx_web` via **Add Specific Privileges**).
6. Click **Add User**.

### 1B. Network Access (Allow Render Connections)
1. Under **SECURITY**, click **Network Access**.
2. Click **+ Add IP Address**.
3. Choose the matching Render networking option:
   - **Render Free / Starter Web Services (dynamic outbound IPs):** Copy every IP/CIDR shown in your Render Service -> **Connect** -> **Outbound IP Addresses** and add each CIDR to Atlas **IP Access List**, OR click **Allow Access From Anywhere (`0.0.0.0/0`)** if Render outbound IPs rotate across regions. Even with `0.0.0.0/0`, Atlas still requires TLS + your SCRAM-SHA-256 credentials, and VaultX stores only AES-256-GCM ciphertexts.
   - **Render Pro / Dedicated Static Outbound IPs:** Add only Render's static outbound IPs shown under **Connect -> Outbound** for strict IP locking.
4. Click **Confirm** and wait ~30 seconds for the Atlas status badge to show **Active**.

### 1C. Copy Connection String
1. Go to **Database** -> click **Connect** -> **Drivers** (Node.js).
2. Copy the SRV connection string:
   ```
   mongodb+srv://vaultx_web_app:<db_password>@cluster0.xxxxxx.mongodb.net/?retryWrites=true&w=majority&appName=VaultXWeb
   ```
3. Replace `<db_password>` with your generated database user password (do **not** commit this URI to Git).

---

## Step 2 — Upload to GitHub & Deploy on Render

### Option 1: Existing GitHub Repository (Subfolder `vaultx-web/`)
1. Extract `vaultx-web-handoff.zip` into the root of your existing GitHub repository so `vaultx-web/` sits cleanly alongside any other folders. Confirm no `.env`, `node_modules/`, or `*.sqlite` files exist before committing.
2. Push to GitHub.
3. In **Render Dashboard** (`https://dashboard.render.com`), click **New +** -> **Web Service** and connect your GitHub repository:
   - **Name:** `glophins-vaultx-web`
   - **Root Directory:** `vaultx-web`
   - **Runtime:** `Node`
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npm start`
4. Open **Advanced** -> set **Health Check Path** to `/api/v1/health`.
5. Under **Environment Variables**, add:
   - `NODE_ENV` = `production`
   - `NODE_VERSION` = `22.14.0`
   - `VAULTX_TRUST_PROXY` = `1`
   - `MONGODB_URI` = *(paste your `mongodb+srv://...` connection string from Step 1C)*
   - `MONGODB_DB_NAME` = `vaultx_web`
   - `SESSION_IDLE_MINUTES` = `30`
   - *(Optional)* `ALLOWED_ORIGIN` = your custom domain, e.g. `https://vaultx.yourdomain.com`
6. Click **Create Web Service**.

### Option 2: Render Blueprint (`render.yaml`)
- If using Blueprints on a repository containing `vaultx-web/`, copy `vaultx-web/render.yaml` to the repository root (preserving `rootDir: vaultx-web`), push to GitHub, select **New + -> Blueprint** in Render, and enter `MONGODB_URI` when prompted.

---

## Step 3 — Verify Live Deployment

Once Render reports **Live**:
1. Visit `https://<your-render-service>.onrender.com/api/v1/health` and confirm:
   `{"ok":true,"dbConnected":true,"engine":"mongodb"}`
2. Visit `https://<your-render-service>.onrender.com/`, create your Vault account, save the one-time **Recovery Key** displayed on the Dashboard banner, and test adding and unlocking an encrypted record.

---

## Cross-Platform `.vaultx` Transfer (Android / Windows Desktop <-> Web)

1. Export an encrypted `.vaultx` (`VAULTX_ENC_V1`) archive from **VaultX Android** or **VaultX Windows Desktop**.
2. Sign in to **VaultX Web** -> open **Backup** -> **Restore** -> select the `.vaultx` file, enter its archive passphrase, preview decrypted record counts, and choose **Merge** or **Replace All**.
