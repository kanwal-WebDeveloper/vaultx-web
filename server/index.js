import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createVaultWebApp } from './app.js';
import { createWebStoreFromEnv } from './webStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function startVaultWebServer({
  port = Number(process.env.PORT || 4000),
  host = process.env.HOST || process.env.VAULTX_HOST || '0.0.0.0',
  store = createWebStoreFromEnv(process.env),
} = {}) {
  await store.connect();

  const allowedOrigins = String(process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const staticDir =
    process.env.NODE_ENV === 'production'
      ? path.resolve(__dirname, '..', 'dist')
      : null;

  const sessionIdleMinutes = Math.max(5, Number(process.env.SESSION_IDLE_MINUTES || 30));

  const app = createVaultWebApp({
    store,
    allowedOrigins,
    staticDir,
    trustProxy: process.env.VAULTX_TRUST_PROXY !== '0',
    sessionIdleMs: sessionIdleMinutes * 60_000,
    enableRateLimit: true,
  });

  const server = await new Promise((resolve, reject) => {
    const srv = app.listen(port, host, () => resolve(srv));
    srv.on('error', reject);
  });

  const addr = server.address();
  const baseUrl = `http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${addr.port}`;

  return {
    app,
    store,
    server,
    port: addr.port,
    baseUrl,
    async stop() {
      app.locals.clearAllSessions?.();
      await new Promise((resolve) => server.close(resolve));
      await store.close();
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startVaultWebServer()
    .then((instance) => {
      console.log(`VaultX Web server listening on ${instance.baseUrl} (storage=${instance.store.engine})`);
      const shutdown = async () => {
        await instance.stop();
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('Failed to start VaultX Web server:', err);
      process.exit(1);
    });
}
