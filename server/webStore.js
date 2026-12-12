import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { MongoClient, ObjectId } from 'mongodb';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');
import { DEFAULT_KDF_ITERATIONS, KDF_ALGORITHM } from './crypto.js';

export const DEFAULT_SETTINGS = {
  profileName: 'Glophins Admin',
  profileInitial: 'G',
  autoLockEnabled: true,
  autoLockMinutes: 5,
  loginAttemptsLimit: 5,
  clearClipboardSeconds: 60,
  strongPasswordEnabled: true,
};

export const VALID_SECTIONS = {
  passwords: 'passwords',
  banks: 'bank_accounts',
  domains: 'domains',
  notes: 'notes',
};

export function normalizeVaultEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidVaultEmail(email) {
  const cleaned = normalizeVaultEmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) && cleaned.length <= 160;
}

export function maskLastFour(value) {
  const cleaned = String(value || '').trim();
  if (!cleaned || cleaned.length <= 4) return '••••••••';
  return `•••• •••• ${cleaned.slice(-4)}`;
}

/**
 * Persistent SQLite backend (Node 22 native node:sqlite) for single-server / disk-volume cloud deployments
 * (e.g. Render Persistent Disk, Railway Volume, Fly.io Volume, VPS, or local/CI verification).
 * Every record query is strictly parameterized and scoped to `user_id`.
 */
export class SqliteVaultWebStore {
  constructor({ dbPath = './data/vaultx-web.sqlite' } = {}) {
    this.dbPath = dbPath;
    this.db = null;
    this.connected = false;
    this.lastError = '';
    this.engine = 'sqlite';
  }

  async connect() {
    if (this.connected && this.db) return true;
    try {
      if (this.dbPath !== ':memory:') {
        fs.mkdirSync(path.dirname(path.resolve(this.dbPath)), { recursive: true });
      }
      this.db = new DatabaseSync(this.dbPath);
      this.db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS vault_users (
          user_id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          kdf_algorithm TEXT NOT NULL,
          kdf_iterations INTEGER NOT NULL,
          master_salt_base64 TEXT NOT NULL,
          auth_verifier_base64 TEXT NOT NULL,
          wrapped_dek_base64 TEXT NOT NULL,
          dek_iv_base64 TEXT NOT NULL,
          recovery_salt_base64 TEXT NOT NULL,
          recovery_verifier_base64 TEXT NOT NULL,
          password_hint TEXT NOT NULL DEFAULT '',
          failed_attempts INTEGER NOT NULL DEFAULT 0,
          lockout_until_epoch_ms INTEGER NOT NULL DEFAULT 0,
          last_access_epoch_ms INTEGER NOT NULL DEFAULT 0,
          last_backup_epoch_ms INTEGER NOT NULL DEFAULT 0,
          settings_json TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS vault_records (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          collection_name TEXT NOT NULL,
          encrypted_payload TEXT NOT NULL,
          payload_iv TEXT NOT NULL,
          is_favorite INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL,
          FOREIGN KEY (user_id) REFERENCES vault_users(user_id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_vault_records_user_col
          ON vault_records(user_id, collection_name, updated_at DESC);
      `);
      this.connected = true;
      this.lastError = '';
      return true;
    } catch (err) {
      this.connected = false;
      this.lastError = err?.message || 'Unable to initialize SQLite database.';
      return false;
    }
  }

  async ensureConnected() {
    const ok = await this.connect();
    if (!ok) {
      const error = new Error(this.lastError || 'Web storage database unavailable.');
      error.statusCode = 503;
      throw error;
    }
  }

  #mapUserRow(row) {
    if (!row) return null;
    let parsedSettings = {};
    try {
      parsedSettings = JSON.parse(row.settings_json || '{}');
    } catch {
      parsedSettings = {};
    }
    return {
      userId: row.user_id,
      email: row.email,
      kdfAlgorithm: row.kdf_algorithm,
      kdfIterations: Number(row.kdf_iterations),
      masterSaltBase64: row.master_salt_base64,
      authVerifierBase64: row.auth_verifier_base64,
      wrappedDekBase64: row.wrapped_dek_base64,
      dekIvBase64: row.dek_iv_base64,
      recoverySaltBase64: row.recovery_salt_base64,
      recoveryVerifierBase64: row.recovery_verifier_base64,
      passwordHint: row.password_hint || '',
      failedAttempts: Number(row.failed_attempts || 0),
      lockoutUntilEpochMs: Number(row.lockout_until_epoch_ms || 0),
      lastAccessEpochMs: Number(row.last_access_epoch_ms || 0),
      lastBackupEpochMs: Number(row.last_backup_epoch_ms || 0),
      settings: { ...DEFAULT_SETTINGS, ...parsedSettings },
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
    };
  }

  async getUserCount() {
    await this.ensureConnected();
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM vault_users').get();
    return Number(row?.cnt || 0);
  }

  async getUserByEmail(email) {
    await this.ensureConnected();
    const row = this.db
      .prepare('SELECT * FROM vault_users WHERE email = ?')
      .get(normalizeVaultEmail(email));
    return this.#mapUserRow(row);
  }

  async getUserById(userId) {
    await this.ensureConnected();
    const row = this.db
      .prepare('SELECT * FROM vault_users WHERE user_id = ?')
      .get(String(userId));
    return this.#mapUserRow(row);
  }

  async createUser(userDoc) {
    await this.ensureConnected();
    const email = normalizeVaultEmail(userDoc.email);
    const now = Date.now();
    const userId = crypto.randomUUID();
    const settings = { ...DEFAULT_SETTINGS, ...(userDoc.settings || {}) };

    this.db
      .prepare(
        `INSERT INTO vault_users (
          user_id, email, kdf_algorithm, kdf_iterations,
          master_salt_base64, auth_verifier_base64, wrapped_dek_base64, dek_iv_base64,
          recovery_salt_base64, recovery_verifier_base64, password_hint,
          failed_attempts, lockout_until_epoch_ms, last_access_epoch_ms, last_backup_epoch_ms,
          settings_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 0, ?, ?, ?)`,
      )
      .run(
        userId,
        email,
        userDoc.kdfAlgorithm || KDF_ALGORITHM,
        Number(userDoc.kdfIterations || DEFAULT_KDF_ITERATIONS),
        userDoc.masterSaltBase64,
        userDoc.authVerifierBase64,
        userDoc.wrappedDekBase64,
        userDoc.dekIvBase64,
        userDoc.recoverySaltBase64,
        userDoc.recoveryVerifierBase64,
        String(userDoc.passwordHint || ''),
        Number(userDoc.lastAccessEpochMs || now),
        JSON.stringify(settings),
        now,
        now,
      );

    return this.getUserById(userId);
  }

  async updateUser(userId, patch) {
    await this.ensureConnected();
    const existing = await this.getUserById(userId);
    if (!existing) return null;

    const merged = {
      kdfAlgorithm: patch.kdfAlgorithm ?? existing.kdfAlgorithm,
      kdfIterations: patch.kdfIterations ?? existing.kdfIterations,
      masterSaltBase64: patch.masterSaltBase64 ?? existing.masterSaltBase64,
      authVerifierBase64: patch.authVerifierBase64 ?? existing.authVerifierBase64,
      wrappedDekBase64: patch.wrappedDekBase64 ?? existing.wrappedDekBase64,
      dekIvBase64: patch.dekIvBase64 ?? existing.dekIvBase64,
      passwordHint: patch.passwordHint ?? existing.passwordHint,
      failedAttempts: patch.failedAttempts ?? existing.failedAttempts,
      lockoutUntilEpochMs: patch.lockoutUntilEpochMs ?? existing.lockoutUntilEpochMs,
      lastAccessEpochMs: patch.lastAccessEpochMs ?? existing.lastAccessEpochMs,
      lastBackupEpochMs: patch.lastBackupEpochMs ?? existing.lastBackupEpochMs,
      settings: patch.settings
        ? { ...existing.settings, ...patch.settings }
        : existing.settings,
      updatedAt: Date.now(),
    };

    this.db
      .prepare(
        `UPDATE vault_users SET
          kdf_algorithm = ?, kdf_iterations = ?,
          master_salt_base64 = ?, auth_verifier_base64 = ?,
          wrapped_dek_base64 = ?, dek_iv_base64 = ?,
          password_hint = ?, failed_attempts = ?, lockout_until_epoch_ms = ?,
          last_access_epoch_ms = ?, last_backup_epoch_ms = ?,
          settings_json = ?, updated_at = ?
        WHERE user_id = ?`,
      )
      .run(
        merged.kdfAlgorithm,
        Number(merged.kdfIterations),
        merged.masterSaltBase64,
        merged.authVerifierBase64,
        merged.wrappedDekBase64,
        merged.dekIvBase64,
        String(merged.passwordHint || ''),
        Number(merged.failedAttempts || 0),
        Number(merged.lockoutUntilEpochMs || 0),
        Number(merged.lastAccessEpochMs || 0),
        Number(merged.lastBackupEpochMs || 0),
        JSON.stringify(merged.settings),
        merged.updatedAt,
        String(userId),
      );

    return this.getUserById(userId);
  }

  async deleteUserAndVault(userId) {
    await this.ensureConnected();
    this.db.prepare('DELETE FROM vault_records WHERE user_id = ?').run(String(userId));
    const res = this.db.prepare('DELETE FROM vault_users WHERE user_id = ?').run(String(userId));
    return res.changes > 0;
  }

  async clearUserRecordCollections(userId) {
    await this.ensureConnected();
    this.db.prepare('DELETE FROM vault_records WHERE user_id = ?').run(String(userId));
  }

  #mapRecordRow(row) {
    if (!row) return null;
    return {
      _id: row.id,
      userId: row.user_id,
      encryptedPayload: row.encrypted_payload,
      payloadIv: row.payload_iv,
      isFavorite: Boolean(row.is_favorite),
      updatedAt: Number(row.updated_at),
    };
  }

  async listEncrypted(userId, collectionName) {
    await this.ensureConnected();
    const rows = this.db
      .prepare(
        'SELECT * FROM vault_records WHERE user_id = ? AND collection_name = ? ORDER BY updated_at DESC, rowid DESC',
      )
      .all(String(userId), String(collectionName));
    return rows.map((r) => this.#mapRecordRow(r));
  }

  async getEncryptedById(userId, collectionName, id) {
    await this.ensureConnected();
    if (typeof id !== 'string' || !id) return null;
    const row = this.db
      .prepare(
        'SELECT * FROM vault_records WHERE id = ? AND user_id = ? AND collection_name = ?',
      )
      .get(id, String(userId), String(collectionName));
    return this.#mapRecordRow(row);
  }

  async insertEncrypted(userId, collectionName, doc) {
    await this.ensureConnected();
    const id = crypto.randomUUID();
    const updatedAt = Number(doc.updatedAt || Date.now());
    const isFav = doc.isFavorite ? 1 : 0;
    this.db
      .prepare(
        `INSERT INTO vault_records (id, user_id, collection_name, encrypted_payload, payload_iv, is_favorite, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        String(userId),
        String(collectionName),
        doc.encryptedPayload,
        doc.payloadIv,
        isFav,
        updatedAt,
      );
    return {
      _id: id,
      userId: String(userId),
      encryptedPayload: doc.encryptedPayload,
      payloadIv: doc.payloadIv,
      isFavorite: Boolean(isFav),
      updatedAt,
    };
  }

  async updateEncrypted(userId, collectionName, id, doc) {
    await this.ensureConnected();
    if (typeof id !== 'string' || !id) return null;
    const updatedAt = Number(doc.updatedAt || Date.now());
    const isFav = doc.isFavorite ? 1 : 0;
    const res = this.db
      .prepare(
        `UPDATE vault_records
         SET encrypted_payload = ?, payload_iv = ?, is_favorite = ?, updated_at = ?
         WHERE id = ? AND user_id = ? AND collection_name = ?`,
      )
      .run(
        doc.encryptedPayload,
        doc.payloadIv,
        isFav,
        updatedAt,
        id,
        String(userId),
        String(collectionName),
      );
    if (res.changes === 0) return null;
    return this.getEncryptedById(userId, collectionName, id);
  }

  async deleteById(userId, collectionName, id) {
    await this.ensureConnected();
    if (typeof id !== 'string' || !id) return false;
    const res = this.db
      .prepare(
        'DELETE FROM vault_records WHERE id = ? AND user_id = ? AND collection_name = ?',
      )
      .run(id, String(userId), String(collectionName));
    return res.changes > 0;
  }

  async replaceCollectionWithEncrypted(userId, collectionName, docs) {
    await this.ensureConnected();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('DELETE FROM vault_records WHERE user_id = ? AND collection_name = ?')
        .run(String(userId), String(collectionName));
      const stmt = this.db.prepare(
        `INSERT INTO vault_records (id, user_id, collection_name, encrypted_payload, payload_iv, is_favorite, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const d of docs) {
        stmt.run(
          d._id ? String(d._id) : crypto.randomUUID(),
          String(userId),
          String(collectionName),
          d.encryptedPayload,
          d.payloadIv,
          d.isFavorite ? 1 : 0,
          Number(d.updatedAt || Date.now()),
        );
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  async close() {
    this.connected = false;
    if (this.db) {
      try {
        this.db.close();
      } finally {
        this.db = null;
      }
    }
  }
}

/**
 * Cloud MongoDB Atlas / Managed MongoDB store when MONGODB_URI is provided in server environment variables.
 * Strictly supports remote TLS/SRV clusters and scopes all collections by `userId`.
 */
export class MongoAtlasVaultWebStore {
  constructor({ uri, dbName = 'vaultx_web' }) {
    if (!uri || !/^mongodb(\+srv)?:\/\//i.test(uri)) {
      throw new Error('A valid mongodb:// or mongodb+srv:// URI is required for Cloud MongoDB.');
    }
    this.uri = uri;
    this.dbName = dbName;
    this.client = null;
    this.db = null;
    this.connected = false;
    this.lastError = '';
    this.engine = 'mongodb';
    this._connectPromise = null;
  }

  async connect() {
    if (this.connected && this.db) return true;
    if (this._connectPromise) return this._connectPromise;

    this._connectPromise = (async () => {
      try {
        this.client = new MongoClient(this.uri, {
          serverSelectionTimeoutMS: 10_000,
          connectTimeoutMS: 10_000,
          maxPoolSize: 20,
        });
        await this.client.connect();
        this.db = this.client.db(this.dbName);
        await this.db.command({ ping: 1 });
        await Promise.all([
          this.db.collection('vault_users').createIndex({ email: 1 }, { unique: true }),
          this.db.collection('passwords').createIndex({ userId: 1, updatedAt: -1 }),
          this.db.collection('bank_accounts').createIndex({ userId: 1, updatedAt: -1 }),
          this.db.collection('domains').createIndex({ userId: 1, updatedAt: -1 }),
          this.db.collection('notes').createIndex({ userId: 1, updatedAt: -1 }),
        ]);
        this.connected = true;
        this.lastError = '';
        return true;
      } catch (err) {
        this.connected = false;
        this.lastError = err?.message || 'Unable to connect to cloud MongoDB Atlas cluster.';
        if (this.client) {
          try {
            await this.client.close();
          } catch {
            // ignore
          }
          this.client = null;
          this.db = null;
        }
        return false;
      } finally {
        this._connectPromise = null;
      }
    })();

    return this._connectPromise;
  }

  async ensureConnected() {
    if (this.connected && this.db) {
      try {
        await this.db.command({ ping: 1 });
        return;
      } catch {
        this.connected = false;
      }
    }
    const ok = await this.connect();
    if (!ok) {
      const error = new Error(this.lastError || 'Cloud MongoDB unavailable.');
      error.statusCode = 503;
      throw error;
    }
  }

  #mapUserDoc(doc) {
    if (!doc) return null;
    return {
      ...doc,
      userId: doc._id.toString(),
      settings: { ...DEFAULT_SETTINGS, ...(doc.settings || {}) },
    };
  }

  async getUserCount() {
    await this.ensureConnected();
    return this.db.collection('vault_users').countDocuments({});
  }

  async getUserByEmail(email) {
    await this.ensureConnected();
    const doc = await this.db
      .collection('vault_users')
      .findOne({ email: normalizeVaultEmail(email) });
    return this.#mapUserDoc(doc);
  }

  async getUserById(userId) {
    await this.ensureConnected();
    if (!ObjectId.isValid(userId)) return null;
    const doc = await this.db
      .collection('vault_users')
      .findOne({ _id: new ObjectId(userId) });
    return this.#mapUserDoc(doc);
  }

  async createUser(userDoc) {
    await this.ensureConnected();
    const now = Date.now();
    const record = {
      email: normalizeVaultEmail(userDoc.email),
      kdfAlgorithm: userDoc.kdfAlgorithm || KDF_ALGORITHM,
      kdfIterations: Number(userDoc.kdfIterations || DEFAULT_KDF_ITERATIONS),
      masterSaltBase64: userDoc.masterSaltBase64,
      authVerifierBase64: userDoc.authVerifierBase64,
      wrappedDekBase64: userDoc.wrappedDekBase64,
      dekIvBase64: userDoc.dekIvBase64,
      recoverySaltBase64: userDoc.recoverySaltBase64,
      recoveryVerifierBase64: userDoc.recoveryVerifierBase64,
      passwordHint: String(userDoc.passwordHint || ''),
      failedAttempts: 0,
      lockoutUntilEpochMs: 0,
      lastAccessEpochMs: Number(userDoc.lastAccessEpochMs || now),
      lastBackupEpochMs: 0,
      settings: { ...DEFAULT_SETTINGS, ...(userDoc.settings || {}) },
      createdAt: now,
      updatedAt: now,
    };
    const res = await this.db.collection('vault_users').insertOne(record);
    return this.#mapUserDoc({ ...record, _id: res.insertedId });
  }

  async updateUser(userId, patch) {
    await this.ensureConnected();
    if (!ObjectId.isValid(userId)) return null;
    const _id = new ObjectId(userId);
    const allowedKeys = [
      'kdfAlgorithm',
      'kdfIterations',
      'masterSaltBase64',
      'authVerifierBase64',
      'wrappedDekBase64',
      'dekIvBase64',
      'passwordHint',
      'failedAttempts',
      'lockoutUntilEpochMs',
      'lastAccessEpochMs',
      'lastBackupEpochMs',
      'settings',
    ];
    const safePatch = { updatedAt: Date.now() };
    for (const k of allowedKeys) {
      if (patch[k] !== undefined) safePatch[k] = patch[k];
    }
    const res = await this.db.collection('vault_users').findOneAndUpdate(
      { _id },
      { $set: safePatch },
      { returnDocument: 'after' },
    );
    return this.#mapUserDoc(res);
  }

  async deleteUserAndVault(userId) {
    await this.ensureConnected();
    if (!ObjectId.isValid(userId)) return false;
    await this.clearUserRecordCollections(userId);
    const res = await this.db.collection('vault_users').deleteOne({ _id: new ObjectId(userId) });
    return res.deletedCount > 0;
  }

  async clearUserRecordCollections(userId) {
    await this.ensureConnected();
    const uid = String(userId);
    await Promise.all(
      Object.values(VALID_SECTIONS).map((col) =>
        this.db.collection(col).deleteMany({ userId: uid }),
      ),
    );
  }

  async listEncrypted(userId, collectionName) {
    await this.ensureConnected();
    return this.db
      .collection(collectionName)
      .find({ userId: String(userId) })
      .sort({ updatedAt: -1, _id: -1 })
      .toArray();
  }

  async getEncryptedById(userId, collectionName, id) {
    await this.ensureConnected();
    if (typeof id !== 'string' || !ObjectId.isValid(id)) return null;
    return this.db
      .collection(collectionName)
      .findOne({ _id: new ObjectId(id), userId: String(userId) });
  }

  async insertEncrypted(userId, collectionName, doc) {
    await this.ensureConnected();
    const record = {
      userId: String(userId),
      encryptedPayload: doc.encryptedPayload,
      payloadIv: doc.payloadIv,
      isFavorite: Boolean(doc.isFavorite),
      updatedAt: Number(doc.updatedAt || Date.now()),
    };
    const res = await this.db.collection(collectionName).insertOne(record);
    return { ...record, _id: res.insertedId };
  }

  async updateEncrypted(userId, collectionName, id, doc) {
    await this.ensureConnected();
    if (typeof id !== 'string' || !ObjectId.isValid(id)) return null;
    const res = await this.db.collection(collectionName).findOneAndUpdate(
      { _id: new ObjectId(id), userId: String(userId) },
      {
        $set: {
          encryptedPayload: doc.encryptedPayload,
          payloadIv: doc.payloadIv,
          isFavorite: Boolean(doc.isFavorite),
          updatedAt: Number(doc.updatedAt || Date.now()),
        },
      },
      { returnDocument: 'after' },
    );
    return res;
  }

  async deleteById(userId, collectionName, id) {
    await this.ensureConnected();
    if (typeof id !== 'string' || !ObjectId.isValid(id)) return false;
    const res = await this.db
      .collection(collectionName)
      .deleteOne({ _id: new ObjectId(id), userId: String(userId) });
    return res.deletedCount > 0;
  }

  async replaceCollectionWithEncrypted(userId, collectionName, docs) {
    await this.ensureConnected();
    const uid = String(userId);
    const col = this.db.collection(collectionName);
    await col.deleteMany({ userId: uid });
    if (docs.length > 0) {
      await col.insertMany(
        docs.map((d) => ({
          ...(d._id ? { _id: d._id } : {}),
          userId: uid,
          encryptedPayload: d.encryptedPayload,
          payloadIv: d.payloadIv,
          isFavorite: Boolean(d.isFavorite),
          updatedAt: Number(d.updatedAt || Date.now()),
        })),
      );
    }
  }

  async close() {
    this.connected = false;
    if (this.client) {
      try {
        await this.client.close();
      } finally {
        this.client = null;
        this.db = null;
      }
    }
  }
}

export function createWebStoreFromEnv(env = process.env) {
  const mongoUri = String(env.MONGODB_URI || '').trim();
  if (mongoUri) {
    return new MongoAtlasVaultWebStore({
      uri: mongoUri,
      dbName: String(env.MONGODB_DB_NAME || 'vaultx_web').trim() || 'vaultx_web',
    });
  }

  const nodeEnv = String(env.NODE_ENV || '').trim().toLowerCase();
  if (nodeEnv === 'production') {
    throw new Error(
      'MONGODB_URI is required when NODE_ENV=production. Production startup refuses to silently fall back to local SQLite.',
    );
  }

  return new SqliteVaultWebStore({
    dbPath: String(env.SQLITE_PATH || './data/vaultx-web.sqlite').trim() || './data/vaultx-web.sqlite',
  });
}
