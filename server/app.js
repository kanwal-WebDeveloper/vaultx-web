import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import {
  DEFAULT_KDF_ITERATIONS,
  createNewVaultKeyMaterial,
  createRecoveryVerifier,
  decryptJson,
  encryptJson,
  generateDek,
  generateRecoveryCode,
  sha256Hex,
  verifyAndUnwrapDek,
  verifyMasterPassword,
  verifyRecoveryCode,
  zeroize,
} from './crypto.js';
import {
  decryptEncryptedVaultx,
  exportEncryptedVaultx,
  inspectBackup,
} from './backupSerializer.js';
import {
  DEFAULT_SETTINGS,
  VALID_SECTIONS,
  isValidVaultEmail,
  maskLastFour,
  normalizeVaultEmail,
} from './webStore.js';

const AAD_RECORD = {
  passwords: 'vaultx:record:password:v1',
  banks: 'vaultx:record:bank:v1',
  domains: 'vaultx:record:domain:v1',
  notes: 'vaultx:record:note:v1',
};

const LOCKOUT_COOLDOWN_MS = 30_000;

function extractDomain(rawUrl, fallbackSite = '') {
  const cleaned = String(rawUrl || '').trim();
  if (!cleaned) {
    const slug = String(fallbackSite || 'account')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    return `${slug || 'vault'}.com`;
  }
  return cleaned
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split('/')[0]
    .toLowerCase();
}

function timingSafeTokenEqual(provided, expected) {
  if (typeof provided !== 'string' || typeof expected !== 'string') return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function isNonEmptyString(val, maxLen) {
  return typeof val === 'string' && val.trim().length > 0 && val.trim().length <= maxLen;
}

function assertOptionalStringFields(body, fields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Invalid request payload.';
  }
  for (const field of fields) {
    if (body[field] !== undefined && typeof body[field] !== 'string') {
      return `Invalid type for field "${field}".`;
    }
  }
  return null;
}

function validatePasswordPayload(body) {
  const typeErr = assertOptionalStringFields(body, [
    'siteName',
    'url',
    'username',
    'password',
    'category',
    'notes',
  ]);
  if (typeErr) return { error: typeErr };

  if (!isNonEmptyString(body.siteName, 120)) {
    return { error: 'Website name is required (max 120 characters).' };
  }
  if (!isNonEmptyString(body.username, 200)) {
    return { error: 'Username or email is required (max 200 characters).' };
  }
  if (typeof body.password !== 'string' || !body.password || body.password.length > 500) {
    return { error: 'Password is required (max 500 characters).' };
  }
  const siteName = body.siteName.trim();
  const username = body.username.trim();
  const rawUrl = (body.url || '').trim().slice(0, 500);
  if (rawUrl && /^javascript:/i.test(rawUrl)) {
    return { error: 'Invalid website URL scheme.' };
  }
  const normalizedUrl = rawUrl || `https://${extractDomain('', siteName)}`;
  return {
    data: {
      siteName,
      domain: extractDomain(normalizedUrl, siteName),
      url: normalizedUrl,
      username,
      password: body.password,
      category: (body.category || 'Website').trim().slice(0, 60) || 'Website',
      notes: (body.notes || '').trim().slice(0, 5000),
      isFavorite: Boolean(body.isFavorite),
      updatedAt: Number(body.updatedAt || Date.now()),
    },
  };
}

function validateBankPayload(body) {
  const typeErr = assertOptionalStringFields(body, [
    'bankName',
    'accountHolder',
    'accountType',
    'accountNumber',
    'ibanOrRouting',
    'cardNumber',
    'cardExpiry',
    'cvvOrPin',
    'branch',
    'notes',
  ]);
  if (typeErr) return { error: typeErr };

  if (!isNonEmptyString(body.bankName, 140)) {
    return { error: 'Bank / Institution name is required (max 140 characters).' };
  }
  if (!isNonEmptyString(body.accountNumber, 80)) {
    return { error: 'Account number is required (max 80 characters).' };
  }
  return {
    data: {
      bankName: body.bankName.trim(),
      accountHolder: (body.accountHolder || '').trim().slice(0, 140) || 'Account Holder',
      accountType: (body.accountType || 'Business').trim().slice(0, 60) || 'Business',
      accountNumber: body.accountNumber.trim(),
      ibanOrRouting: (body.ibanOrRouting || '').trim().slice(0, 100),
      cardNumber: (body.cardNumber || '').trim().slice(0, 40),
      cardExpiry: (body.cardExpiry || '').trim().slice(0, 20),
      cvvOrPin: (body.cvvOrPin || '').trim().slice(0, 20),
      branch: (body.branch || '').trim().slice(0, 160),
      notes: (body.notes || '').trim().slice(0, 5000),
      isFavorite: Boolean(body.isFavorite),
      updatedAt: Number(body.updatedAt || Date.now()),
    },
  };
}

function validateDomainPayload(body) {
  const typeErr = assertOptionalStringFields(body, [
    'domainName',
    'registrar',
    'hostingProvider',
    'panelUrl',
    'username',
    'password',
    'nameservers',
    'renewalDate',
    'notes',
  ]);
  if (typeErr) return { error: typeErr };

  if (!isNonEmptyString(body.domainName, 180)) {
    return { error: 'Domain name is required (max 180 characters).' };
  }
  const panelUrl = (body.panelUrl || '').trim().slice(0, 400);
  if (panelUrl && /^javascript:/i.test(panelUrl)) {
    return { error: 'Invalid control panel URL scheme.' };
  }
  return {
    data: {
      domainName: body.domainName.trim().toLowerCase(),
      registrar: (body.registrar || '').trim().slice(0, 120) || 'Unknown Registrar',
      hostingProvider: (body.hostingProvider || '').trim().slice(0, 120),
      panelUrl,
      username: (body.username || '').trim().slice(0, 200),
      password: (body.password || '').slice(0, 500),
      nameservers: (body.nameservers || '').trim().slice(0, 400),
      renewalDate: (body.renewalDate || '').trim().slice(0, 40),
      notes: (body.notes || '').trim().slice(0, 5000),
      isFavorite: Boolean(body.isFavorite),
      updatedAt: Number(body.updatedAt || Date.now()),
    },
  };
}

function validateNotePayload(body) {
  const typeErr = assertOptionalStringFields(body, ['title', 'category', 'content']);
  if (typeErr) return { error: typeErr };

  if (!isNonEmptyString(body.title, 160)) {
    return { error: 'Note title is required (max 160 characters).' };
  }
  if (!isNonEmptyString(body.content, 20000)) {
    return { error: 'Confidential note content is required (max 20,000 characters).' };
  }
  return {
    data: {
      title: body.title.trim(),
      category: (body.category || 'Company').trim().slice(0, 60) || 'Company',
      content: body.content.trim(),
      isFavorite: Boolean(body.isFavorite),
      updatedAt: Number(body.updatedAt || Date.now()),
    },
  };
}

export function createVaultWebApp({
  store,
  kdfIterations = DEFAULT_KDF_ITERATIONS,
  allowedOrigins = [],
  staticDir = null,
  trustProxy = false,
  sessionIdleMs = 30 * 60_000,
  enableRateLimit = true,
} = {}) {
  if (!store) throw new Error('A web store instance is required.');

  const app = express();
  app.disable('x-powered-by');
  if (trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
      frameguard: { action: 'deny' },
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );

  app.use(express.json({ limit: '5mb' }));

  const normalizedAllowedOrigins = new Set(
    (Array.isArray(allowedOrigins) ? allowedOrigins : [])
      .map((o) => String(o || '').trim().replace(/\/+$/, ''))
      .filter(Boolean),
  );

  // Strict CORS / Origin validation on API routes (never wildcard *)
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    const origin = req.get('Origin');
    if (origin) {
      const cleanOrigin = origin.replace(/\/+$/, '');
      const host = req.get('host');
      const expectedSameOriginHttp = host ? `http://${host}` : '';
      const expectedSameOriginHttps = host ? `https://${host}` : '';
      const allowed =
        cleanOrigin === expectedSameOriginHttp ||
        cleanOrigin === expectedSameOriginHttps ||
        normalizedAllowedOrigins.has(cleanOrigin);
      if (!allowed) {
        return res.status(403).json({ error: 'Cross-origin request blocked by VaultX policy.' });
      }
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Origin', cleanOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
    }
    return next();
  });

  // Per-session isolated cryptographic state (zero shared global DEK!)
  // Map<tokenHashHex, { userId, email, dek: Buffer, lastActivityMs: number }>
  const sessions = new Map();
  const recordWriteQueues = new Map();

  function withRecordLock(userId, collectionName, id, task) {
    const key = `${userId}:${collectionName}:${String(id)}`;
    const prev = recordWriteQueues.get(key) || Promise.resolve();
    const run = prev.catch(() => {}).then(task);
    const tail = run.finally(() => {
      if (recordWriteQueues.get(key) === tail) {
        recordWriteQueues.delete(key);
      }
    });
    recordWriteQueues.set(key, tail);
    return run;
  }

  function revokeSessionByHash(tokenHash) {
    const entry = sessions.get(tokenHash);
    if (entry) {
      zeroize(entry.dek);
      sessions.delete(tokenHash);
    }
  }

  function revokeAllUserSessions(userId) {
    for (const [tokenHash, entry] of sessions.entries()) {
      if (entry.userId === String(userId)) {
        zeroize(entry.dek);
        sessions.delete(tokenHash);
      }
    }
  }

  function issueSession(userId, email, dekBuffer) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    sessions.set(tokenHash, {
      userId: String(userId),
      email,
      dek: Buffer.from(dekBuffer),
      lastActivityMs: Date.now(),
    });
    return rawToken;
  }

  function resolveSessionFromHeader(req) {
    const authHeader = req.get('Authorization') || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!bearer || bearer.length < 32) return null;
    const tokenHash = sha256Hex(bearer);
    const session = sessions.get(tokenHash);
    if (!session) return null;
    if (Date.now() - session.lastActivityMs > sessionIdleMs) {
      revokeSessionByHash(tokenHash);
      return null;
    }
    session.lastActivityMs = Date.now();
    return { tokenHash, session };
  }

  function requireAuthenticatedSession(req, res, next) {
    const resolved = resolveSessionFromHeader(req);
    if (!resolved) {
      return res.status(401).json({ error: 'Vault is locked or session expired.' });
    }
    req.sessionTokenHash = resolved.tokenHash;
    req.session = resolved.session;
    return next();
  }

  const sweepInterval = setInterval(() => {
    const now = Date.now();
    for (const [tokenHash, entry] of sessions.entries()) {
      if (now - entry.lastActivityMs > sessionIdleMs) {
        revokeSessionByHash(tokenHash);
      }
    }
  }, 60_000);
  if (typeof sweepInterval.unref === 'function') sweepInterval.unref();

  const authRateLimiter = enableRateLimit
    ? rateLimit({
        windowMs: 60_000,
        max: 30,
        standardHeaders: true,
        legacyHeaders: false,
        message: { error: 'Too many authentication requests. Please wait a minute and retry.' },
      })
    : (_req, _res, next) => next();

  function decryptDocsForSummary(section, docs, dek) {
    const aad = AAD_RECORD[section];
    const out = [];
    for (const doc of docs) {
      try {
        const payload = decryptJson(doc.encryptedPayload, doc.payloadIv, dek, aad);
        const id = doc._id.toString();
        if (section === 'passwords') {
          out.push({
            id,
            siteName: payload.siteName,
            domain: payload.domain,
            category: payload.category,
            isFavorite: Boolean(doc.isFavorite),
            updatedAt: doc.updatedAt,
          });
        } else if (section === 'banks') {
          out.push({
            id,
            bankName: payload.bankName,
            accountHolder: payload.accountHolder,
            accountType: payload.accountType,
            maskedAccountNumber: maskLastFour(payload.accountNumber),
            isFavorite: Boolean(doc.isFavorite),
            updatedAt: doc.updatedAt,
          });
        } else if (section === 'domains') {
          out.push({
            id,
            domainName: payload.domainName,
            registrar: payload.registrar,
            hostingProvider: payload.hostingProvider,
            renewalDate: payload.renewalDate || '',
            isFavorite: Boolean(doc.isFavorite),
            updatedAt: doc.updatedAt,
          });
        } else if (section === 'notes') {
          out.push({
            id,
            title: payload.title,
            category: payload.category,
            isFavorite: Boolean(doc.isFavorite),
            updatedAt: doc.updatedAt,
          });
        }
      } catch {
        // Ignore corrupted records gracefully
      }
    }
    return out;
  }

  async function recordFailedAttempt(user) {
    const limit = Number(user.settings?.loginAttemptsLimit ?? 5);
    const nextAttempts = Number(user.failedAttempts || 0) + 1;
    if (limit > 0 && nextAttempts >= limit) {
      const lockoutUntil = Date.now() + LOCKOUT_COOLDOWN_MS;
      await store.updateUser(user.userId, {
        failedAttempts: 0,
        lockoutUntilEpochMs: lockoutUntil,
      });
      return {
        lockedOut: true,
        remainingSeconds: Math.ceil(LOCKOUT_COOLDOWN_MS / 1000),
      };
    }
    await store.updateUser(user.userId, { failedAttempts: nextAttempts });
    const remaining = limit > 0 ? Math.max(0, limit - nextAttempts) : null;
    return { lockedOut: false, remainingAttempts: remaining };
  }

  async function verifySecondLockPassword(userId, enteredPassword) {
    if (!enteredPassword || typeof enteredPassword !== 'string') {
      return { ok: false, status: 400, error: 'Master Password is required to unlock this record.' };
    }
    const user = await store.getUserById(userId);
    if (!user) {
      return { ok: false, status: 401, error: 'Account session invalid.' };
    }
    const now = Date.now();
    if (user.lockoutUntilEpochMs > now) {
      const sec = Math.max(1, Math.ceil((user.lockoutUntilEpochMs - now) / 1000));
      return {
        ok: false,
        status: 429,
        lockedOut: true,
        remainingSeconds: sec,
        error: `Too many failed attempts. Try again in ${sec}s.`,
      };
    }
    const valid = await verifyMasterPassword(enteredPassword, user);
    if (!valid) {
      const attemptInfo = await recordFailedAttempt(user);
      if (attemptInfo.lockedOut) {
        revokeAllUserSessions(userId);
        return {
          ok: false,
          status: 429,
          lockedOut: true,
          remainingSeconds: attemptInfo.remainingSeconds,
          error: `Too many failed attempts. Vault locked for ${attemptInfo.remainingSeconds}s.`,
        };
      }
      return {
        ok: false,
        status: 403,
        error:
          attemptInfo.remainingAttempts !== null
            ? `Incorrect Master Password (${attemptInfo.remainingAttempts} attempt(s) left).`
            : 'Incorrect Master Password.',
      };
    }
    if (user.failedAttempts > 0 || user.lockoutUntilEpochMs > 0) {
      await store.updateUser(userId, { failedAttempts: 0, lockoutUntilEpochMs: 0 });
    }
    return { ok: true };
  }

  // Health & Deployment Readiness
  app.get('/api/v1/health', async (_req, res, next) => {
    try {
      const dbConnected = await store.connect();
      res.status(dbConnected ? 200 : 503).json({
        ok: dbConnected,
        dbConnected,
        engine: store.engine,
      });
    } catch (err) {
      next(err);
    }
  });

  // Public auth status (never leaks emails or password hints to unauthenticated callers)
  app.get('/api/v1/auth/status', async (req, res, next) => {
    try {
      const dbConnected = await store.connect();
      if (!dbConnected) {
        return res.status(503).json({
          dbConnected: false,
          dbError: 'Vault database service is temporarily unavailable.',
          hasAccounts: false,
          unlocked: false,
          settings: DEFAULT_SETTINGS,
        });
      }

      const userCount = await store.getUserCount();
      const resolved = resolveSessionFromHeader(req);
      if (!resolved) {
        return res.json({
          dbConnected: true,
          dbError: '',
          engine: store.engine,
          hasAccounts: userCount > 0,
          unlocked: false,
          settings: DEFAULT_SETTINGS,
        });
      }

      const user = await store.getUserById(resolved.session.userId);
      if (!user) {
        revokeSessionByHash(resolved.tokenHash);
        return res.json({
          dbConnected: true,
          dbError: '',
          engine: store.engine,
          hasAccounts: userCount > 0,
          unlocked: false,
          settings: DEFAULT_SETTINGS,
        });
      }

      return res.json({
        dbConnected: true,
        dbError: '',
        engine: store.engine,
        hasAccounts: true,
        unlocked: true,
        email: user.email,
        passwordHint: user.passwordHint || '',
        lastAccessEpochMs: user.lastAccessEpochMs || 0,
        lastBackupEpochMs: user.lastBackupEpochMs || 0,
        kdfAlgorithm: user.kdfAlgorithm,
        kdfIterations: user.kdfIterations,
        settings: user.settings,
      });
    } catch (err) {
      next(err);
    }
  });

  // Create isolated Vault Account (Multi-User Web Edition)
  app.post('/api/v1/auth/signup', authRateLimiter, async (req, res, next) => {
    try {
      const {
        email,
        masterPassword,
        confirmPassword,
        passwordHint = '',
        profileName = '',
      } = req.body || {};

      if (
        typeof email !== 'string' ||
        typeof masterPassword !== 'string' ||
        typeof confirmPassword !== 'string'
      ) {
        return res.status(400).json({ error: 'Invalid signup payload.' });
      }
      if (!isValidVaultEmail(email)) {
        return res.status(400).json({ error: 'Enter a valid email address for your Vault account.' });
      }
      if (masterPassword.length < 8) {
        return res.status(400).json({ error: 'Master Password must be at least 8 characters.' });
      }
      if (masterPassword.length > 500) {
        return res.status(400).json({ error: 'Master Password is too long.' });
      }
      if (masterPassword !== confirmPassword) {
        return res.status(400).json({ error: 'Master passwords do not match.' });
      }

      const cleanEmail = normalizeVaultEmail(email);
      const existing = await store.getUserByEmail(cleanEmail);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });
      }

      const cleanProfile =
        typeof profileName === 'string' && profileName.trim()
          ? profileName.trim().slice(0, 80)
          : cleanEmail.split('@')[0].slice(0, 40) || 'Glophins Admin';

      const dek = generateDek();
      const recoveryCode = generateRecoveryCode();
      const [keyMaterial, recoveryMeta] = await Promise.all([
        createNewVaultKeyMaterial(masterPassword, dek, kdfIterations),
        createRecoveryVerifier(recoveryCode),
      ]);

      try {
        const user = await store.createUser({
          email: cleanEmail,
          kdfAlgorithm: keyMaterial.kdfAlgorithm,
          kdfIterations: keyMaterial.kdfIterations,
          masterSaltBase64: keyMaterial.saltBase64,
          authVerifierBase64: keyMaterial.authVerifierBase64,
          wrappedDekBase64: keyMaterial.wrappedDekBase64,
          dekIvBase64: keyMaterial.dekIvBase64,
          recoverySaltBase64: recoveryMeta.recoverySaltBase64,
          recoveryVerifierBase64: recoveryMeta.recoveryVerifierBase64,
          passwordHint: typeof passwordHint === 'string' ? passwordHint.trim().slice(0, 160) : '',
          lastAccessEpochMs: Date.now(),
          settings: {
            ...DEFAULT_SETTINGS,
            profileName: cleanProfile,
            profileInitial: (cleanProfile[0] || 'G').toUpperCase(),
          },
        });

        const sessionToken = issueSession(user.userId, user.email, dek);
        res.status(201).json({
          sessionToken,
          email: user.email,
          recoveryCode,
          settings: user.settings,
          kdfAlgorithm: user.kdfAlgorithm,
          kdfIterations: user.kdfIterations,
          lastAccessEpochMs: user.lastAccessEpochMs,
          lastBackupEpochMs: 0,
        });
      } finally {
        zeroize(dek);
      }
    } catch (err) {
      next(err);
    }
  });

  // Unlock an existing Vault Account
  app.post('/api/v1/auth/login', authRateLimiter, async (req, res, next) => {
    try {
      const { email, masterPassword } = req.body || {};
      if (typeof email !== 'string' || typeof masterPassword !== 'string' || !masterPassword) {
        return res.status(400).json({ error: 'Email and Master Password are required.' });
      }
      if (!isValidVaultEmail(email)) {
        return res.status(400).json({ error: 'Enter a valid email address.' });
      }

      const cleanEmail = normalizeVaultEmail(email);
      const user = await store.getUserByEmail(cleanEmail);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or Master Password.' });
      }

      const now = Date.now();
      if (user.lockoutUntilEpochMs > now) {
        const sec = Math.max(1, Math.ceil((user.lockoutUntilEpochMs - now) / 1000));
        return res.status(429).json({
          error: `Too many failed attempts. Try again in ${sec}s.`,
          lockoutRemainingSeconds: sec,
        });
      }

      const unwrappedDek = await verifyAndUnwrapDek(masterPassword, user);
      if (!unwrappedDek) {
        const attempt = await recordFailedAttempt(user);
        if (attempt.lockedOut) {
          return res.status(429).json({
            error: `Too many failed attempts. Vault locked for ${attempt.remainingSeconds}s.`,
            lockoutRemainingSeconds: attempt.remainingSeconds,
          });
        }
        return res.status(401).json({
          error:
            attempt.remainingAttempts !== null
              ? `Invalid email or Master Password (${attempt.remainingAttempts} attempt(s) left).`
              : 'Invalid email or Master Password.',
        });
      }

      try {
        const updated = await store.updateUser(user.userId, {
          failedAttempts: 0,
          lockoutUntilEpochMs: 0,
          lastAccessEpochMs: now,
        });
        const sessionToken = issueSession(updated.userId, updated.email, unwrappedDek);
        res.json({
          sessionToken,
          email: updated.email,
          settings: updated.settings,
          passwordHint: updated.passwordHint || '',
          lastAccessEpochMs: updated.lastAccessEpochMs,
          lastBackupEpochMs: updated.lastBackupEpochMs || 0,
          kdfAlgorithm: updated.kdfAlgorithm,
          kdfIterations: updated.kdfIterations,
        });
      } finally {
        zeroize(unwrappedDek);
      }
    } catch (err) {
      next(err);
    }
  });

  // Lock current browser session only
  app.post('/api/v1/auth/lock', (req, res) => {
    const resolved = resolveSessionFromHeader(req);
    if (resolved) {
      revokeSessionByHash(resolved.tokenHash);
    }
    res.json({ ok: true, unlocked: false });
  });

  // Verified Recovery-Key Protected Vault Reset (prevents anonymous internet DoS wipe)
  app.post('/api/v1/auth/reset', authRateLimiter, async (req, res, next) => {
    try {
      const { email, recoveryCode, confirmText } = req.body || {};
      if (
        typeof email !== 'string' ||
        typeof recoveryCode !== 'string' ||
        typeof confirmText !== 'string'
      ) {
        return res.status(400).json({ error: 'Invalid reset request.' });
      }
      if (!isValidVaultEmail(email)) {
        return res.status(400).json({ error: 'Enter a valid Vault account email.' });
      }
      if (confirmText.trim() !== 'ERASE') {
        return res.status(400).json({ error: 'Type ERASE in uppercase to confirm wiping the vault.' });
      }

      const user = await store.getUserByEmail(normalizeVaultEmail(email));
      if (!user) {
        return res.status(403).json({ error: 'Invalid account email or Recovery Key.' });
      }

      const now = Date.now();
      if (user.lockoutUntilEpochMs > now) {
        const sec = Math.max(1, Math.ceil((user.lockoutUntilEpochMs - now) / 1000));
        return res.status(429).json({
          error: `Too many failed attempts. Try again in ${sec}s.`,
          lockoutRemainingSeconds: sec,
        });
      }

      const validRecovery = await verifyRecoveryCode(recoveryCode, user);
      if (!validRecovery) {
        await recordFailedAttempt(user);
        return res.status(403).json({ error: 'Invalid account email or Recovery Key.' });
      }

      revokeAllUserSessions(user.userId);
      await store.deleteUserAndVault(user.userId);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Master Password & DEK Rotation
  app.post(
    '/api/v1/vault/change-password',
    authRateLimiter,
    requireAuthenticatedSession,
    async (req, res, next) => {
      try {
        const { currentPassword, newPassword, confirmNewPassword } = req.body || {};
        if (typeof currentPassword !== 'string' || !currentPassword) {
          return res.status(400).json({ error: 'Enter your current Master Password.' });
        }
        if (typeof newPassword !== 'string' || newPassword.length < 8) {
          return res.status(400).json({ error: 'New Master Password must be at least 8 characters.' });
        }
        if (newPassword !== confirmNewPassword) {
          return res.status(400).json({ error: 'New passwords do not match.' });
        }

        const userId = req.session.userId;
        const user = await store.getUserById(userId);
        if (!user) {
          revokeSessionByHash(req.sessionTokenHash);
          return res.status(401).json({ error: 'Session expired.' });
        }

        const now = Date.now();
        if (user.lockoutUntilEpochMs > now) {
          const sec = Math.max(1, Math.ceil((user.lockoutUntilEpochMs - now) / 1000));
          revokeAllUserSessions(userId);
          return res.status(429).json({
            error: `Too many failed attempts. Vault locked for ${sec}s.`,
            lockedOut: true,
            lockoutRemainingSeconds: sec,
          });
        }

        const oldDek = await verifyAndUnwrapDek(currentPassword, user);
        if (!oldDek) {
          const attempt = await recordFailedAttempt(user);
          if (attempt.lockedOut) {
            revokeAllUserSessions(userId);
            return res.status(429).json({
              error: `Too many failed attempts. Vault locked for ${attempt.remainingSeconds}s.`,
              lockedOut: true,
              lockoutRemainingSeconds: attempt.remainingSeconds,
            });
          }
          return res.status(403).json({
            error:
              attempt.remainingAttempts !== null
                ? `Current Master Password is incorrect (${attempt.remainingAttempts} attempt(s) left).`
                : 'Current Master Password is incorrect.',
          });
        }

        const newDek = generateDek();
        try {
          const newMaterial = await createNewVaultKeyMaterial(
            newPassword,
            newDek,
            user.kdfIterations || kdfIterations,
          );

          for (const [section, collectionName] of Object.entries(VALID_SECTIONS)) {
            const aad = AAD_RECORD[section];
            const rows = await store.listEncrypted(userId, collectionName);
            const reencrypted = rows.map((row) => {
              const plain = decryptJson(row.encryptedPayload, row.payloadIv, oldDek, aad);
              const box = encryptJson(plain, newDek, aad);
              return {
                _id: row._id,
                encryptedPayload: box.ciphertextBase64,
                payloadIv: box.ivBase64,
                isFavorite: Boolean(row.isFavorite),
                updatedAt: row.updatedAt,
              };
            });
            await store.replaceCollectionWithEncrypted(userId, collectionName, reencrypted);
          }

          await store.updateUser(userId, {
            kdfAlgorithm: newMaterial.kdfAlgorithm,
            kdfIterations: newMaterial.kdfIterations,
            masterSaltBase64: newMaterial.saltBase64,
            authVerifierBase64: newMaterial.authVerifierBase64,
            wrappedDekBase64: newMaterial.wrappedDekBase64,
            dekIvBase64: newMaterial.dekIvBase64,
            failedAttempts: 0,
            lockoutUntilEpochMs: 0,
          });

          revokeAllUserSessions(userId);
          const sessionToken = issueSession(userId, user.email, newDek);
          res.json({ ok: true, sessionToken });
        } finally {
          zeroize(oldDek);
          zeroize(newDek);
        }
      } catch (err) {
        next(err);
      }
    },
  );

  // Clear all entries for authenticated user
  app.post(
    '/api/v1/vault/clear-records',
    authRateLimiter,
    requireAuthenticatedSession,
    async (req, res, next) => {
      try {
        const check = await verifySecondLockPassword(req.session.userId, req.body?.masterPassword);
        if (!check.ok) {
          return res.status(check.status).json({ error: check.error, lockedOut: Boolean(check.lockedOut) });
        }
        await store.clearUserRecordCollections(req.session.userId);
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    },
  );

  // Dashboard summary scoped to authenticated user
  app.get('/api/v1/dashboard', requireAuthenticatedSession, async (req, res, next) => {
    try {
      const userId = req.session.userId;
      const dek = req.session.dek;
      const [user, pwDocs, bankDocs, domainDocs, noteDocs] = await Promise.all([
        store.getUserById(userId),
        store.listEncrypted(userId, 'passwords'),
        store.listEncrypted(userId, 'bank_accounts'),
        store.listEncrypted(userId, 'domains'),
        store.listEncrypted(userId, 'notes'),
      ]);
      const passwordSummaries = decryptDocsForSummary('passwords', pwDocs, dek);
      res.json({
        email: user?.email || req.session.email,
        counts: {
          passwords: pwDocs.length,
          banks: bankDocs.length,
          domains: domainDocs.length,
          notes: noteDocs.length,
        },
        recentAccounts: passwordSummaries.slice(0, 5),
        settings: user?.settings || DEFAULT_SETTINGS,
        lastAccessEpochMs: user?.lastAccessEpochMs || 0,
        lastBackupEpochMs: user?.lastBackupEpochMs || 0,
      });
    } catch (err) {
      next(err);
    }
  });

  // CRUD + Double Lock across all 4 categories (100% user-scoped)
  const validators = {
    passwords: validatePasswordPayload,
    banks: validateBankPayload,
    domains: validateDomainPayload,
    notes: validateNotePayload,
  };

  for (const section of Object.keys(VALID_SECTIONS)) {
    const collectionName = VALID_SECTIONS[section];
    const aad = AAD_RECORD[section];
    const validate = validators[section];

    app.get(`/api/v1/${section}`, requireAuthenticatedSession, async (req, res, next) => {
      try {
        const docs = await store.listEncrypted(req.session.userId, collectionName);
        res.json({ items: decryptDocsForSummary(section, docs, req.session.dek) });
      } catch (err) {
        next(err);
      }
    });

    app.post(
      `/api/v1/${section}/:id/unlock`,
      authRateLimiter,
      requireAuthenticatedSession,
      async (req, res, next) => {
        try {
          const userId = req.session.userId;
          const check = await verifySecondLockPassword(userId, req.body?.masterPassword);
          if (!check.ok) {
            return res.status(check.status).json({
              error: check.error,
              lockedOut: Boolean(check.lockedOut),
              remainingSeconds: check.remainingSeconds || 0,
            });
          }
          const doc = await store.getEncryptedById(userId, collectionName, req.params.id);
          if (!doc) {
            return res.status(404).json({ error: 'Record not found.' });
          }
          const decrypted = decryptJson(doc.encryptedPayload, doc.payloadIv, req.session.dek, aad);
          res.json({
            item: {
              ...decrypted,
              id: doc._id.toString(),
              isFavorite: Boolean(doc.isFavorite),
              updatedAt: doc.updatedAt,
            },
          });
        } catch (err) {
          next(err);
        }
      },
    );

    app.post(`/api/v1/${section}`, requireAuthenticatedSession, async (req, res, next) => {
      try {
        const { error, data } = validate(req.body);
        if (error) return res.status(400).json({ error });

        const now = Date.now();
        const payload = { ...data, updatedAt: now };
        const box = encryptJson(payload, req.session.dek, aad);
        const inserted = await store.insertEncrypted(req.session.userId, collectionName, {
          encryptedPayload: box.ciphertextBase64,
          payloadIv: box.ivBase64,
          isFavorite: payload.isFavorite,
          updatedAt: now,
        });
        res.status(201).json({
          item: {
            ...payload,
            id: inserted._id.toString(),
          },
        });
      } catch (err) {
        next(err);
      }
    });

    app.put(`/api/v1/${section}/:id`, requireAuthenticatedSession, async (req, res, next) => {
      try {
        const userId = req.session.userId;
        const outcome = await withRecordLock(userId, collectionName, req.params.id, async () => {
          const existing = await store.getEncryptedById(userId, collectionName, req.params.id);
          if (!existing) {
            return { status: 404, body: { error: 'Record not found.' } };
          }
          const { error, data } = validate(req.body);
          if (error) return { status: 400, body: { error } };

          const now = Date.now();
          const payload = {
            ...data,
            isFavorite:
              req.body?.isFavorite !== undefined
                ? Boolean(req.body.isFavorite)
                : Boolean(existing.isFavorite),
            updatedAt: now,
          };
          const box = encryptJson(payload, req.session.dek, aad);
          const updated = await store.updateEncrypted(userId, collectionName, req.params.id, {
            encryptedPayload: box.ciphertextBase64,
            payloadIv: box.ivBase64,
            isFavorite: payload.isFavorite,
            updatedAt: now,
          });
          return {
            status: 200,
            body: {
              item: {
                ...payload,
                id: updated._id.toString(),
              },
            },
          };
        });
        res.status(outcome.status).json(outcome.body);
      } catch (err) {
        next(err);
      }
    });

    app.patch(
      `/api/v1/${section}/:id/favorite`,
      requireAuthenticatedSession,
      async (req, res, next) => {
        try {
          const userId = req.session.userId;
          const outcome = await withRecordLock(userId, collectionName, req.params.id, async () => {
            const existing = await store.getEncryptedById(userId, collectionName, req.params.id);
            if (!existing) {
              return { status: 404, body: { error: 'Record not found.' } };
            }
            const nextFavorite =
              req.body?.isFavorite !== undefined
                ? Boolean(req.body.isFavorite)
                : !existing.isFavorite;
            const plain = decryptJson(
              existing.encryptedPayload,
              existing.payloadIv,
              req.session.dek,
              aad,
            );
            const now = Date.now();
            const payload = { ...plain, isFavorite: nextFavorite, updatedAt: now };
            const box = encryptJson(payload, req.session.dek, aad);
            await store.updateEncrypted(userId, collectionName, req.params.id, {
              encryptedPayload: box.ciphertextBase64,
              payloadIv: box.ivBase64,
              isFavorite: nextFavorite,
              updatedAt: now,
            });
            return { status: 200, body: { id: existing._id.toString(), isFavorite: nextFavorite } };
          });
          res.status(outcome.status).json(outcome.body);
        } catch (err) {
          next(err);
        }
      },
    );

    app.delete(`/api/v1/${section}/:id`, requireAuthenticatedSession, async (req, res, next) => {
      try {
        const removed = await store.deleteById(req.session.userId, collectionName, req.params.id);
        if (!removed) return res.status(404).json({ error: 'Record not found.' });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    });
  }

  // Settings routes
  app.put('/api/v1/settings/general', requireAuthenticatedSession, async (req, res, next) => {
    try {
      const userId = req.session.userId;
      const user = await store.getUserById(userId);
      const profileName = String(req.body?.profileName || '').trim() || 'Glophins Admin';
      const passwordHint = String(req.body?.passwordHint || '').trim();
      const nextSettings = {
        ...user.settings,
        profileName: profileName.slice(0, 80),
        profileInitial: profileName[0].toUpperCase(),
      };
      const updated = await store.updateUser(userId, {
        passwordHint: passwordHint.slice(0, 160),
        settings: nextSettings,
      });
      res.json({
        settings: updated.settings,
        passwordHint: updated.passwordHint,
      });
    } catch (err) {
      next(err);
    }
  });

  app.put('/api/v1/settings/security', requireAuthenticatedSession, async (req, res, next) => {
    try {
      const userId = req.session.userId;
      const user = await store.getUserById(userId);
      const body = req.body || {};
      const autoLockMinutes = [1, 5, 15, 30].includes(Number(body.autoLockMinutes))
        ? Number(body.autoLockMinutes)
        : user.settings.autoLockMinutes;
      const loginAttemptsLimit = [0, 3, 5, 10].includes(Number(body.loginAttemptsLimit))
        ? Number(body.loginAttemptsLimit)
        : user.settings.loginAttemptsLimit;
      const clearClipboardSeconds = [0, 30, 60, 300].includes(Number(body.clearClipboardSeconds))
        ? Number(body.clearClipboardSeconds)
        : user.settings.clearClipboardSeconds;

      const nextSettings = {
        ...user.settings,
        autoLockEnabled: Boolean(body.autoLockEnabled),
        autoLockMinutes,
        loginAttemptsLimit,
        clearClipboardSeconds,
        strongPasswordEnabled: Boolean(body.strongPasswordEnabled),
      };
      const updated = await store.updateUser(userId, { settings: nextSettings });
      res.json({ settings: updated.settings });
    } catch (err) {
      next(err);
    }
  });

  // Cross-Platform Encrypted Backup & Restore (VAULTX_ENC_V1)
  app.post('/api/v1/backup/export', requireAuthenticatedSession, async (req, res, next) => {
    try {
      const userId = req.session.userId;
      const dek = req.session.dek;
      const passphrase = String(req.body?.passphrase || '');
      if (passphrase.length < 8) {
        return res.status(400).json({ error: 'Backup passphrase must be at least 8 characters.' });
      }
      const [pwDocs, bankDocs, domainDocs, noteDocs] = await Promise.all([
        store.listEncrypted(userId, 'passwords'),
        store.listEncrypted(userId, 'bank_accounts'),
        store.listEncrypted(userId, 'domains'),
        store.listEncrypted(userId, 'notes'),
      ]);

      const passwords = pwDocs.map((d) =>
        decryptJson(d.encryptedPayload, d.payloadIv, dek, AAD_RECORD.passwords),
      );
      const bankAccounts = bankDocs.map((d) =>
        decryptJson(d.encryptedPayload, d.payloadIv, dek, AAD_RECORD.banks),
      );
      const domains = domainDocs.map((d) =>
        decryptJson(d.encryptedPayload, d.payloadIv, dek, AAD_RECORD.domains),
      );
      const notes = noteDocs.map((d) =>
        decryptJson(d.encryptedPayload, d.payloadIv, dek, AAD_RECORD.notes),
      );

      const now = Date.now();
      const encryptedContent = await exportEncryptedVaultx(
        {
          exportedAtEpochMs: now,
          passwords,
          bankAccounts,
          domains,
          notes,
        },
        passphrase,
        DEFAULT_KDF_ITERATIONS,
      );
      await store.updateUser(userId, { lastBackupEpochMs: now });
      res.json({
        content: encryptedContent,
        exportedAtEpochMs: now,
        totalRecords: passwords.length + bankAccounts.length + domains.length + notes.length,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/v1/backup/inspect', requireAuthenticatedSession, (req, res) => {
    try {
      const meta = inspectBackup(String(req.body?.rawContent || ''));
      res.json({ inspection: meta });
    } catch (err) {
      res.status(400).json({ error: err?.message || 'Invalid backup file.' });
    }
  });

  app.post('/api/v1/backup/restore', requireAuthenticatedSession, async (req, res, next) => {
    try {
      const userId = req.session.userId;
      const dek = req.session.dek;
      const { rawContent, passphrase, mode = 'merge', previewOnly = false } = req.body || {};
      if (!rawContent || !passphrase) {
        return res.status(400).json({ error: 'Backup file content and passphrase are required.' });
      }

      let payload;
      try {
        payload = await decryptEncryptedVaultx(String(rawContent), String(passphrase));
      } catch (err) {
        return res.status(400).json({ error: err?.message || 'Unable to decrypt backup file.' });
      }

      const counts = {
        passwords: payload.passwords.length,
        bankAccounts: payload.bankAccounts.length,
        domains: payload.domains.length,
        notes: payload.notes.length,
        totalCount: payload.totalCount,
      };

      if (previewOnly) {
        return res.json({ verified: true, counts });
      }

      if (mode !== 'merge' && mode !== 'replace') {
        return res.status(400).json({ error: 'Restore mode must be "merge" or "replace".' });
      }

      if (mode === 'replace') {
        await store.clearUserRecordCollections(userId);
      }

      let imported = 0;
      const existingPwSet = new Set();
      const existingBankSet = new Set();
      const existingDomainSet = new Set();
      const existingNoteSet = new Set();

      if (mode === 'merge') {
        const [ep, eb, ed, en] = await Promise.all([
          store.listEncrypted(userId, 'passwords'),
          store.listEncrypted(userId, 'bank_accounts'),
          store.listEncrypted(userId, 'domains'),
          store.listEncrypted(userId, 'notes'),
        ]);
        for (const row of ep) {
          const d = decryptJson(row.encryptedPayload, row.payloadIv, dek, AAD_RECORD.passwords);
          existingPwSet.add(
            `${d.siteName.toLowerCase()}|${d.domain.toLowerCase()}|${d.username.toLowerCase()}`,
          );
        }
        for (const row of eb) {
          const d = decryptJson(row.encryptedPayload, row.payloadIv, dek, AAD_RECORD.banks);
          existingBankSet.add(`${d.bankName.toLowerCase()}|${d.accountNumber}`);
        }
        for (const row of ed) {
          const d = decryptJson(row.encryptedPayload, row.payloadIv, dek, AAD_RECORD.domains);
          existingDomainSet.add(`${d.domainName.toLowerCase()}|${d.username.toLowerCase()}`);
        }
        for (const row of en) {
          const d = decryptJson(row.encryptedPayload, row.payloadIv, dek, AAD_RECORD.notes);
          existingNoteSet.add(`${d.title.toLowerCase()}|${d.category.toLowerCase()}`);
        }
      }

      for (const p of payload.passwords) {
        const sig = `${p.siteName.toLowerCase()}|${p.domain.toLowerCase()}|${p.username.toLowerCase()}`;
        if (mode === 'merge' && existingPwSet.has(sig)) continue;
        existingPwSet.add(sig);
        const box = encryptJson(p, dek, AAD_RECORD.passwords);
        await store.insertEncrypted(userId, 'passwords', {
          encryptedPayload: box.ciphertextBase64,
          payloadIv: box.ivBase64,
          isFavorite: p.isFavorite,
          updatedAt: p.updatedAt,
        });
        imported += 1;
      }

      for (const b of payload.bankAccounts) {
        const sig = `${b.bankName.toLowerCase()}|${b.accountNumber}`;
        if (mode === 'merge' && existingBankSet.has(sig)) continue;
        existingBankSet.add(sig);
        const box = encryptJson(b, dek, AAD_RECORD.banks);
        await store.insertEncrypted(userId, 'bank_accounts', {
          encryptedPayload: box.ciphertextBase64,
          payloadIv: box.ivBase64,
          isFavorite: b.isFavorite,
          updatedAt: b.updatedAt,
        });
        imported += 1;
      }

      for (const d of payload.domains) {
        const sig = `${d.domainName.toLowerCase()}|${d.username.toLowerCase()}`;
        if (mode === 'merge' && existingDomainSet.has(sig)) continue;
        existingDomainSet.add(sig);
        const box = encryptJson(d, dek, AAD_RECORD.domains);
        await store.insertEncrypted(userId, 'domains', {
          encryptedPayload: box.ciphertextBase64,
          payloadIv: box.ivBase64,
          isFavorite: d.isFavorite,
          updatedAt: d.updatedAt,
        });
        imported += 1;
      }

      for (const n of payload.notes) {
        const sig = `${n.title.toLowerCase()}|${n.category.toLowerCase()}`;
        if (mode === 'merge' && existingNoteSet.has(sig)) continue;
        existingNoteSet.add(sig);
        const box = encryptJson(n, dek, AAD_RECORD.notes);
        await store.insertEncrypted(userId, 'notes', {
          encryptedPayload: box.ciphertextBase64,
          payloadIv: box.ivBase64,
          isFavorite: n.isFavorite,
          updatedAt: n.updatedAt,
        });
        imported += 1;
      }

      res.json({ ok: true, mode, imported, counts });
    } catch (err) {
      next(err);
    }
  });

  // Unknown API route always returns JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Production static SPA bundle serving (when `dist/` exists)
  if (staticDir && fs.existsSync(staticDir)) {
    app.use(
      express.static(staticDir, {
        maxAge: '1d',
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  // Sanitized error handler
  app.use((err, _req, res, _next) => {
    const status = err?.statusCode || 500;
    res.status(status).json({
      error: status === 503 ? 'Vault database unavailable.' : 'Internal server error.',
    });
  });

  app.locals.clearAllSessions = () => {
    for (const tokenHash of Array.from(sessions.keys())) {
      revokeSessionByHash(tokenHash);
    }
    clearInterval(sweepInterval);
  };

  return app;
}
