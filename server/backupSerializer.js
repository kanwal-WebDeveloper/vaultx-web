import {
  CIPHER_ALGORITHM,
  DEFAULT_KDF_ITERATIONS,
  GCM_TAG_BITS,
  IV_BYTES,
  KDF_ALGORITHM,
  KEY_BYTES,
  SALT_BYTES,
  decryptString,
  derivePbkdf2Sha256,
  encryptString,
  generateRandomBytes,
  zeroize,
} from './crypto.js';

export const FORMAT_ENCRYPTED_V1 = 'VAULTX_ENC_V1';
export const AAD_BACKUP_V1 = 'VAULTX_ENC_V1';

export function serializePayloadJson(payload) {
  const doc = {
    app: 'VaultX',
    owner: 'Glophins',
    schemaVersion: 2,
    exportedAtEpochMs: Number(payload.exportedAtEpochMs || Date.now()),
    passwords: (payload.passwords || []).map((p) => ({
      siteName: String(p.siteName || ''),
      domain: String(p.domain || ''),
      url: String(p.url || ''),
      username: String(p.username || ''),
      password: String(p.password || ''),
      category: String(p.category || 'Website'),
      notes: String(p.notes || ''),
      isFavorite: Boolean(p.isFavorite),
      updatedAt: Number(p.updatedAt || Date.now()),
    })),
    bankAccounts: (payload.bankAccounts || []).map((b) => ({
      bankName: String(b.bankName || ''),
      accountHolder: String(b.accountHolder || ''),
      accountType: String(b.accountType || 'Checking'),
      accountNumber: String(b.accountNumber || ''),
      ibanOrRouting: String(b.ibanOrRouting || ''),
      cardNumber: String(b.cardNumber || ''),
      cardExpiry: String(b.cardExpiry || ''),
      cvvOrPin: String(b.cvvOrPin || ''),
      branch: String(b.branch || ''),
      notes: String(b.notes || ''),
      isFavorite: Boolean(b.isFavorite),
      updatedAt: Number(b.updatedAt || Date.now()),
    })),
    domains: (payload.domains || []).map((d) => ({
      domainName: String(d.domainName || ''),
      registrar: String(d.registrar || ''),
      hostingProvider: String(d.hostingProvider || ''),
      panelUrl: String(d.panelUrl || ''),
      username: String(d.username || ''),
      password: String(d.password || ''),
      nameservers: String(d.nameservers || ''),
      renewalDate: String(d.renewalDate || ''),
      notes: String(d.notes || ''),
      isFavorite: Boolean(d.isFavorite),
      updatedAt: Number(d.updatedAt || Date.now()),
    })),
    notes: (payload.notes || []).map((n) => ({
      title: String(n.title || ''),
      category: String(n.category || 'Personal'),
      content: String(n.content || ''),
      isFavorite: Boolean(n.isFavorite),
      updatedAt: Number(n.updatedAt || Date.now()),
    })),
  };
  return JSON.stringify(doc);
}

export function fromPayloadJson(raw) {
  const root = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!root || root.app !== 'VaultX') {
    throw new Error('Selected file is not a valid VaultX backup.');
  }

  const exportedAtEpochMs = Number(root.exportedAtEpochMs || Date.now());
  const passwords = Array.isArray(root.passwords)
    ? root.passwords.map((o) => ({
        siteName: String(o.siteName || ''),
        domain: String(o.domain || ''),
        url: String(o.url || ''),
        username: String(o.username || ''),
        password: String(o.password || ''),
        category: String(o.category || 'Website'),
        notes: String(o.notes || ''),
        isFavorite: Boolean(o.isFavorite),
        updatedAt: Number(o.updatedAt || Date.now()),
      }))
    : [];

  const bankAccounts = Array.isArray(root.bankAccounts)
    ? root.bankAccounts.map((o) => ({
        bankName: String(o.bankName || ''),
        accountHolder: String(o.accountHolder || ''),
        accountType: String(o.accountType || 'Checking'),
        accountNumber: String(o.accountNumber || ''),
        ibanOrRouting: String(o.ibanOrRouting || ''),
        cardNumber: String(o.cardNumber || ''),
        cardExpiry: String(o.cardExpiry || ''),
        cvvOrPin: String(o.cvvOrPin || ''),
        branch: String(o.branch || ''),
        notes: String(o.notes || ''),
        isFavorite: Boolean(o.isFavorite),
        updatedAt: Number(o.updatedAt || Date.now()),
      }))
    : [];

  const domains = Array.isArray(root.domains)
    ? root.domains.map((o) => ({
        domainName: String(o.domainName || ''),
        registrar: String(o.registrar || ''),
        hostingProvider: String(o.hostingProvider || ''),
        panelUrl: String(o.panelUrl || ''),
        username: String(o.username || ''),
        password: String(o.password || ''),
        nameservers: String(o.nameservers || ''),
        renewalDate: String(o.renewalDate || ''),
        notes: String(o.notes || ''),
        isFavorite: Boolean(o.isFavorite),
        updatedAt: Number(o.updatedAt || Date.now()),
      }))
    : [];

  const notes = Array.isArray(root.notes)
    ? root.notes.map((o) => ({
        title: String(o.title || ''),
        category: String(o.category || 'Personal'),
        content: String(o.content || ''),
        isFavorite: Boolean(o.isFavorite),
        updatedAt: Number(o.updatedAt || Date.now()),
      }))
    : [];

  return {
    exportedAtEpochMs,
    passwords,
    bankAccounts,
    domains,
    notes,
    totalCount: passwords.length + bankAccounts.length + domains.length + notes.length,
  };
}

export async function exportEncryptedVaultx(
  payload,
  passphrase,
  iterations = DEFAULT_KDF_ITERATIONS,
) {
  if (!passphrase || String(passphrase).length === 0) {
    throw new Error('Backup passphrase cannot be empty.');
  }
  const innerJson = serializePayloadJson(payload);
  const salt = generateRandomBytes(SALT_BYTES);
  const derivedKey = await derivePbkdf2Sha256(
    passphrase,
    salt,
    iterations,
    KEY_BYTES,
  );
  try {
    const encrypted = encryptString(innerJson, derivedKey, AAD_BACKUP_V1);
    const envelope = {
      format: FORMAT_ENCRYPTED_V1,
      app: 'VaultX',
      owner: 'Glophins',
      schemaVersion: 2,
      encrypted: true,
      exportedAtEpochMs: Number(payload.exportedAtEpochMs || Date.now()),
      kdf: {
        algorithm: KDF_ALGORITHM,
        iterations,
        saltBase64: salt.toString('base64'),
      },
      cipher: {
        algorithm: CIPHER_ALGORITHM,
        ivBase64: encrypted.ivBase64,
        tagLengthBits: GCM_TAG_BITS,
        aad: AAD_BACKUP_V1,
      },
      ciphertextBase64: encrypted.ciphertextBase64,
    };
    return JSON.stringify(envelope, null, 2);
  } finally {
    zeroize(derivedKey);
  }
}

export function inspectBackup(raw) {
  let root;
  try {
    root = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!root || root.app !== 'VaultX') {
    throw new Error('Selected file is not a valid VaultX backup.');
  }

  const format = String(root.format || '');
  if (format !== FORMAT_ENCRYPTED_V1) {
    throw new Error(
      format
        ? `Unsupported backup format: ${format}. Expected ${FORMAT_ENCRYPTED_V1}.`
        : 'Only encrypted VAULTX_ENC_V1 backups are accepted.',
    );
  }

  const kdf = root.kdf;
  if (!kdf || kdf.algorithm !== KDF_ALGORITHM) {
    throw new Error(`Unsupported KDF algorithm: ${kdf?.algorithm || 'missing'}`);
  }
  const iterations = Number(kdf.iterations);
  if (!Number.isInteger(iterations) || iterations < 10_000 || iterations > 5_000_000) {
    throw new Error('Invalid KDF iteration count.');
  }
  const salt = Buffer.from(String(kdf.saltBase64 || ''), 'base64');
  if (salt.length !== SALT_BYTES) {
    throw new Error('Invalid backup salt length.');
  }

  const cipher = root.cipher;
  if (!cipher || cipher.algorithm !== CIPHER_ALGORITHM) {
    throw new Error(`Unsupported cipher: ${cipher?.algorithm || 'missing'}`);
  }
  const iv = Buffer.from(String(cipher.ivBase64 || ''), 'base64');
  if (iv.length !== IV_BYTES) {
    throw new Error('Invalid backup IV length.');
  }
  if (Number(cipher.tagLengthBits || GCM_TAG_BITS) !== GCM_TAG_BITS) {
    throw new Error('Unsupported authentication tag length.');
  }
  if (cipher.aad !== AAD_BACKUP_V1) {
    throw new Error('Invalid backup authentication header.');
  }
  const ciphertext = Buffer.from(String(root.ciphertextBase64 || ''), 'base64');
  if (ciphertext.length <= 16) {
    throw new Error('Corrupted backup ciphertext.');
  }

  return {
    format: FORMAT_ENCRYPTED_V1,
    exportedAtEpochMs: Number(root.exportedAtEpochMs || Date.now()),
    kdfAlgorithm: kdf.algorithm,
    iterations,
  };
}

export async function decryptEncryptedVaultx(raw, passphrase) {
  if (!passphrase || String(passphrase).length === 0) {
    throw new Error('Enter backup passphrase.');
  }
  const meta = inspectBackup(raw);
  const root = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const salt = Buffer.from(root.kdf.saltBase64, 'base64');
  const key = await derivePbkdf2Sha256(
    passphrase,
    salt,
    meta.iterations,
    KEY_BYTES,
  );
  try {
    let plaintextJson;
    try {
      plaintextJson = decryptString(
        root.ciphertextBase64,
        root.cipher.ivBase64,
        key,
        root.cipher.aad,
      );
    } catch {
      throw new Error('Incorrect backup passphrase or corrupted/tampered backup file.');
    }
    return fromPayloadJson(plaintextJson);
  } finally {
    zeroize(key);
  }
}
