import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createVaultWebApp } from '../server/app.js';
import { SqliteVaultWebStore } from '../server/webStore.js';

const FAST_KDF = 1000;

describe('VaultX Web Backend Security, Multi-User Isolation & Persistence', () => {
  const cleanups = [];

  async function setupApp(opts = {}) {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vaultx-web-test-'));
    const dbPath = path.join(tmpDir, 'vaultx-web.sqlite');
    const store = new SqliteVaultWebStore({ dbPath });
    await store.connect();
    const app = createVaultWebApp({
      store,
      kdfIterations: FAST_KDF,
      allowedOrigins: opts.allowedOrigins || ['https://vaultx.glophins.com'],
      sessionIdleMs: opts.sessionIdleMs || 600_000,
      enableRateLimit: false,
    });
    const ctx = { tmpDir, dbPath, store, app };
    cleanups.push(async () => {
      app.locals.clearAllSessions?.();
      await store.close();
      await fs.rm(tmpDir, { recursive: true, force: true });
    });
    return ctx;
  }

  afterEach(async () => {
    while (cleanups.length > 0) {
      const fn = cleanups.pop();
      await fn();
    }
  });

  it('enforces signup validation, emits security headers, blocks untrusted CORS, and never leaks hints pre-auth', async () => {
    const { app } = await setupApp();

    // Unauthenticated status must not expose emails or hints
    const s0 = await request(app).get('/api/v1/auth/status').expect(200);
    expect(s0.body.dbConnected).toBe(true);
    expect(s0.body.hasAccounts).toBe(false);
    expect(s0.body.passwordHint).toBeUndefined();
    expect(s0.headers['x-content-type-options']).toBe('nosniff');
    expect(s0.headers['x-frame-options']).toBe('DENY');
    expect(s0.headers['cache-control']).toBe('no-store');
    expect(s0.headers['content-security-policy']).toContain("default-src 'self'");

    // Untrusted cross-origin blocked with 403
    await request(app)
      .get('/api/v1/auth/status')
      .set('Origin', 'https://evil-attacker.example')
      .expect(403);

    // Allowlisted origin works
    const allowedRes = await request(app)
      .get('/api/v1/auth/status')
      .set('Origin', 'https://vaultx.glophins.com')
      .expect(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('https://vaultx.glophins.com');

    // Validation rejections
    await request(app)
      .post('/api/v1/auth/signup')
      .send({ email: 'not-an-email', masterPassword: 'Password#1', confirmPassword: 'Password#1' })
      .expect(400);
    await request(app)
      .post('/api/v1/auth/signup')
      .send({ email: 'alice@glophins.com', masterPassword: 'short', confirmPassword: 'short' })
      .expect(400);
    await request(app)
      .post('/api/v1/auth/signup')
      .send({ email: 'alice@glophins.com', masterPassword: 'Password#1', confirmPassword: 'Mismatch#1' })
      .expect(400);

    // Valid signup
    const signup = await request(app)
      .post('/api/v1/auth/signup')
      .send({
        email: 'Alice@Glophins.com',
        profileName: 'Alice Admin',
        masterPassword: 'AliceMaster#2026',
        confirmPassword: 'AliceMaster#2026',
        passwordHint: 'Secret hint should not leak',
      })
      .expect(201);

    expect(signup.body.sessionToken).toBeTruthy();
    expect(signup.body.email).toBe('alice@glophins.com');
    expect(signup.body.recoveryCode).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/);

    // Duplicate email rejected with 409
    await request(app)
      .post('/api/v1/auth/signup')
      .send({
        email: 'alice@glophins.com',
        masterPassword: 'OtherMaster#2026',
        confirmPassword: 'OtherMaster#2026',
      })
      .expect(409);

    // Unauthenticated status still never exposes passwordHint or email
    const s1 = await request(app).get('/api/v1/auth/status').expect(200);
    expect(s1.body.hasAccounts).toBe(true);
    expect(s1.body.unlocked).toBe(false);
    expect(s1.body.passwordHint).toBeUndefined();
    expect(s1.body.email).toBeUndefined();

    // Unauthenticated access to private routes is blocked
    await request(app).get('/api/v1/dashboard').expect(401);
    await request(app).get('/api/v1/passwords').expect(401);
  });

  it('strictly isolates users against IDOR and stores zero plaintext secrets in SQLite', async () => {
    const { app, store } = await setupApp();

    const userA = await request(app)
      .post('/api/v1/auth/signup')
      .send({
        email: 'usera@glophins.com',
        masterPassword: 'UserAMaster#2026',
        confirmPassword: 'UserAMaster#2026',
      })
      .expect(201);
    const tokenA = userA.body.sessionToken;

    const userB = await request(app)
      .post('/api/v1/auth/signup')
      .send({
        email: 'userb@glophins.com',
        masterPassword: 'UserBMaster#2026',
        confirmPassword: 'UserBMaster#2026',
      })
      .expect(201);
    const tokenB = userB.body.sessionToken;

    // User A creates sensitive records in all 4 categories simultaneously with User B logged in
    const pwA = await request(app)
      .post('/api/v1/passwords')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        siteName: 'Production AWS',
        url: 'https://console.aws.amazon.com',
        username: 'ops@glophins.com',
        password: 'UltraSecretAwsPassword#7788',
        category: 'Company',
      })
      .expect(201);

    const bankA = await request(app)
      .post('/api/v1/banks')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        bankName: 'Swiss Reserve',
        accountHolder: 'Glophins LLC',
        accountType: 'Business',
        accountNumber: '9988776655443322',
        cvvOrPin: '941',
      })
      .expect(201);

    // Reject javascript: XSS scheme & NoSQL object injection types
    await request(app)
      .post('/api/v1/passwords')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        siteName: { $gt: '' },
        username: 'x',
        password: 'p',
      })
      .expect(400);

    await request(app)
      .post('/api/v1/passwords')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        siteName: 'XSS Check',
        url: 'javascript:alert(1)',
        username: 'x',
        password: 'p',
      })
      .expect(400);

    // Summary list hides plaintext secret & masks bank number
    const listA = await request(app)
      .get('/api/v1/passwords')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(listA.body.items).toHaveLength(1);
    expect(listA.body.items[0].password).toBeUndefined();

    const bankListA = await request(app)
      .get('/api/v1/banks')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(bankListA.body.items[0].maskedAccountNumber).toBe('•••• •••• 3322');
    expect(bankListA.body.items[0].cvvOrPin).toBeUndefined();

    // User B sees 0 records and CANNOT unlock, modify, favorite, or delete User A's records (IDOR blocked)
    const listB = await request(app)
      .get('/api/v1/passwords')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(listB.body.items).toHaveLength(0);

    await request(app)
      .post(`/api/v1/passwords/${pwA.body.item.id}/unlock`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ masterPassword: 'UserBMaster#2026' })
      .expect(404);

    await request(app)
      .put(`/api/v1/passwords/${pwA.body.item.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ siteName: 'Hijacked', username: 'b', password: 'b' })
      .expect(404);

    await request(app)
      .patch(`/api/v1/passwords/${pwA.body.item.id}/favorite`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ isFavorite: true })
      .expect(404);

    await request(app)
      .delete(`/api/v1/passwords/${pwA.body.item.id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(404);

    await request(app)
      .post(`/api/v1/banks/${bankA.body.item.id}/unlock`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ masterPassword: 'UserBMaster#2026' })
      .expect(404);

    // Raw SQLite inspection confirms zero plaintext secrets stored anywhere
    const rawUserRows = store.db.prepare('SELECT * FROM vault_users').all();
    const rawRecordRows = store.db.prepare('SELECT * FROM vault_records').all();
    const serializedDb = JSON.stringify({ rawUserRows, rawRecordRows });
    expect(serializedDb).not.toContain('UltraSecretAwsPassword#7788');
    expect(serializedDb).not.toContain('9988776655443322');
    expect(serializedDb).not.toContain('941');
    expect(serializedDb).not.toContain('UserAMaster#2026');
    expect(serializedDb).not.toContain('Production AWS');
  });

  it('enforces Double Lock, brute-force lockout, DEK rotation across sessions, persistence, Recovery Key reset, and backup Merge/Replace', async () => {
    const ctx1 = await setupApp();

    const signup = await request(ctx1.app)
      .post('/api/v1/auth/signup')
      .send({
        email: 'owner@glophins.com',
        masterPassword: 'InitialMaster#2026',
        confirmPassword: 'InitialMaster#2026',
      })
      .expect(201);
    const token1 = signup.body.sessionToken;
    const recoveryCode = signup.body.recoveryCode;

    // Open a second concurrent session for the same user
    const login2 = await request(ctx1.app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@glophins.com', masterPassword: 'InitialMaster#2026' })
      .expect(200);
    const token2 = login2.body.sessionToken;

    const pw = await request(ctx1.app)
      .post('/api/v1/passwords')
      .set('Authorization', `Bearer ${token1}`)
      .send({ siteName: 'GitHub', url: 'https://github.com', username: 'dev@glophins.com', password: 'GhSecret#1' })
      .expect(201);

    const dom = await request(ctx1.app)
      .post('/api/v1/domains')
      .set('Authorization', `Bearer ${token1}`)
      .send({ domainName: 'glophins.com', registrar: 'Cloudflare', username: 'dns', password: 'DnsPass#1' })
      .expect(201);

    const note = await request(ctx1.app)
      .post('/api/v1/notes')
      .set('Authorization', `Bearer ${token1}`)
      .send({ title: 'Tax Note', category: 'Finance', content: 'EIN 98-7654321' })
      .expect(201);

    // Double Lock succeeds with Master Password
    const unlockedPw = await request(ctx1.app)
      .post(`/api/v1/passwords/${pw.body.item.id}/unlock`)
      .set('Authorization', `Bearer ${token1}`)
      .send({ masterPassword: 'InitialMaster#2026' })
      .expect(200);
    expect(unlockedPw.body.item.password).toBe('GhSecret#1');

    // Export VAULTX_ENC_V1 backup before rotating password
    const exported = await request(ctx1.app)
      .post('/api/v1/backup/export')
      .set('Authorization', `Bearer ${token1}`)
      .send({ passphrase: 'BackupArchivePass#2026' })
      .expect(200);
    expect(exported.body.totalRecords).toBe(3);

    // Change Master Password rotates DEK, re-encrypts records, issues new token & revokes old token2
    const rotated = await request(ctx1.app)
      .post('/api/v1/vault/change-password')
      .set('Authorization', `Bearer ${token1}`)
      .send({
        currentPassword: 'InitialMaster#2026',
        newPassword: 'RotatedMaster#2026',
        confirmNewPassword: 'RotatedMaster#2026',
      })
      .expect(200);
    const tokenRotated = rotated.body.sessionToken;
    expect(tokenRotated).not.toBe(token1);

    // Old sessions revoked
    await request(ctx1.app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${token2}`)
      .expect(401);

    // New session unlocks existing records seamlessly
    const postRotateUnlock = await request(ctx1.app)
      .post(`/api/v1/notes/${note.body.item.id}/unlock`)
      .set('Authorization', `Bearer ${tokenRotated}`)
      .send({ masterPassword: 'RotatedMaster#2026' })
      .expect(200);
    expect(postRotateUnlock.body.item.content).toBe('EIN 98-7654321');

    // Lock current session only
    await request(ctx1.app)
      .post('/api/v1/auth/lock')
      .set('Authorization', `Bearer ${tokenRotated}`)
      .expect(200);
    await request(ctx1.app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${tokenRotated}`)
      .expect(401);

    // Persistence across full store close & server restart
    ctx1.app.locals.clearAllSessions?.();
    await ctx1.store.close();

    const reopenedStore = new SqliteVaultWebStore({ dbPath: ctx1.dbPath });
    await reopenedStore.connect();
    const restartedApp = createVaultWebApp({
      store: reopenedStore,
      kdfIterations: FAST_KDF,
      enableRateLimit: false,
    });
    cleanups.push(async () => {
      restartedApp.locals.clearAllSessions?.();
      await reopenedStore.close();
    });

    // Brute-force lockout on login (5 failed attempts -> 429)
    for (let i = 0; i < 4; i += 1) {
      await request(restartedApp)
        .post('/api/v1/auth/login')
        .send({ email: 'owner@glophins.com', masterPassword: 'WrongPassword' })
        .expect(401);
    }
    const lockedRes = await request(restartedApp)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@glophins.com', masterPassword: 'WrongPassword' })
      .expect(429);
    expect(lockedRes.body.lockoutRemainingSeconds).toBeGreaterThan(0);

    // Clear lockout directly to continue verifying persisted login + restore
    await reopenedStore.updateUser((await reopenedStore.getUserByEmail('owner@glophins.com')).userId, {
      failedAttempts: 0,
      lockoutUntilEpochMs: 0,
    });

    const relogin = await request(restartedApp)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@glophins.com', masterPassword: 'RotatedMaster#2026' })
      .expect(200);
    const tokenRestarted = relogin.body.sessionToken;

    const persistedUnlock = await request(restartedApp)
      .post(`/api/v1/domains/${dom.body.item.id}/unlock`)
      .set('Authorization', `Bearer ${tokenRestarted}`)
      .send({ masterPassword: 'RotatedMaster#2026' })
      .expect(200);
    expect(persistedUnlock.body.item.domainName).toBe('glophins.com');

    // Merge restore deduplicates existing entries (imported = 0)
    const mergeRes = await request(restartedApp)
      .post('/api/v1/backup/restore')
      .set('Authorization', `Bearer ${tokenRestarted}`)
      .send({ rawContent: exported.body.content, passphrase: 'BackupArchivePass#2026', mode: 'merge' })
      .expect(200);
    expect(mergeRes.body.imported).toBe(0);

    // Add extra password, then Replace All wipes it and imports exact backup
    await request(restartedApp)
      .post('/api/v1/passwords')
      .set('Authorization', `Bearer ${tokenRestarted}`)
      .send({ siteName: 'TempSite', username: 't', password: 'p' })
      .expect(201);

    const replaceRes = await request(restartedApp)
      .post('/api/v1/backup/restore')
      .set('Authorization', `Bearer ${tokenRestarted}`)
      .send({ rawContent: exported.body.content, passphrase: 'BackupArchivePass#2026', mode: 'replace' })
      .expect(200);
    expect(replaceRes.body.imported).toBe(3);

    const afterReplace = await request(restartedApp)
      .get('/api/v1/passwords')
      .set('Authorization', `Bearer ${tokenRestarted}`)
      .expect(200);
    expect(afterReplace.body.items).toHaveLength(1);

    // Verified Recovery Reset rejects bad recovery code and succeeds with exact Recovery Key + ERASE
    await request(restartedApp)
      .post('/api/v1/auth/reset')
      .send({ email: 'owner@glophins.com', recoveryCode: 'XXXX-XXXX-XXXX-XXXX-XXXX', confirmText: 'ERASE' })
      .expect(403);

    await request(restartedApp)
      .post('/api/v1/auth/reset')
      .send({ email: 'owner@glophins.com', recoveryCode, confirmText: 'ERASE' })
      .expect(200);

    await request(restartedApp)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${tokenRestarted}`)
      .expect(401);
  });

  it('requires MONGODB_URI in production and refuses silent fallback to SQLite', async () => {
    const { createWebStoreFromEnv } = await import('../server/webStore.js');

    expect(() => createWebStoreFromEnv({ NODE_ENV: 'production' })).toThrow(
      /MONGODB_URI is required when NODE_ENV=production/i,
    );
    expect(() =>
      createWebStoreFromEnv({ NODE_ENV: 'production', MONGODB_URI: 'invalid-protocol' }),
    ).toThrow(/valid mongodb:\/\/ or mongodb\+srv:\/\//i);

    const atlasStore = createWebStoreFromEnv({
      NODE_ENV: 'production',
      MONGODB_URI: 'mongodb+srv://vaultx_user:secret@cluster0.example.mongodb.net/?retryWrites=true&w=majority',
      MONGODB_DB_NAME: 'vaultx_prod',
    });
    expect(atlasStore.engine).toBe('mongodb');
    expect(atlasStore.dbName).toBe('vaultx_prod');

    const devStore = createWebStoreFromEnv({ NODE_ENV: 'development' });
    expect(devStore.engine).toBe('sqlite');
  });
});
