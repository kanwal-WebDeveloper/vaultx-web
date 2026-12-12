import crypto from 'node:crypto';
import { promisify } from 'node:util';

const pbkdf2Async = promisify(crypto.pbkdf2);

export const KDF_ALGORITHM = 'PBKDF2-HMAC-SHA256';
export const DEFAULT_KDF_ITERATIONS = 600_000;
export const CIPHER_ALGORITHM = 'AES-256-GCM';
export const SALT_BYTES = 16;
export const IV_BYTES = 12;
export const KEY_BYTES = 32;
export const GCM_TAG_BYTES = 16;
export const GCM_TAG_BITS = 128;

export const DOMAIN_KEK = 'vaultx:kek:v1';
export const DOMAIN_AUTH = 'vaultx:auth:v1';
export const AAD_DEK_WRAP = 'vaultx:dek:v1';

export function zeroize(buffer) {
  if (Buffer.isBuffer(buffer)) {
    buffer.fill(0);
  }
}

export function generateRandomBytes(length) {
  return crypto.randomBytes(length);
}

export function generateDek() {
  return generateRandomBytes(KEY_BYTES);
}

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateRecoveryCode() {
  // Formatted 20-character high-entropy recovery key (e.g. VX4K-9M2Q-...)
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const groups = [];
  for (let g = 0; g < 5; g += 1) {
    let chunk = '';
    for (let i = 0; i < 4; i += 1) {
      chunk += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    groups.push(chunk);
  }
  return groups.join('-');
}

export async function createRecoveryVerifier(recoveryCode) {
  const normalized = String(recoveryCode || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  const salt = generateRandomBytes(SALT_BYTES);
  const hash = await derivePbkdf2Sha256(normalized, salt, 100_000, KEY_BYTES);
  return {
    recoverySaltBase64: salt.toString('base64'),
    recoveryVerifierBase64: hash.toString('base64'),
  };
}

export async function verifyRecoveryCode(enteredCode, meta) {
  if (!meta?.recoverySaltBase64 || !meta?.recoveryVerifierBase64) return false;
  const normalized = String(enteredCode || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
  if (!normalized) return false;
  const salt = Buffer.from(meta.recoverySaltBase64, 'base64');
  const expected = Buffer.from(meta.recoveryVerifierBase64, 'base64');
  const actual = await derivePbkdf2Sha256(normalized, salt, 100_000, KEY_BYTES);
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

export function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

export async function derivePbkdf2Sha256(
  password,
  salt,
  iterations = DEFAULT_KDF_ITERATIONS,
  keyLengthBytes = KEY_BYTES,
) {
  if (!Number.isInteger(iterations) || iterations <= 0) {
    throw new Error('KDF iterations must be a positive integer.');
  }
  const saltBuf = Buffer.isBuffer(salt) ? salt : Buffer.from(salt);
  if (saltBuf.length === 0) {
    throw new Error('Salt must not be empty.');
  }
  if (!Number.isInteger(keyLengthBytes) || keyLengthBytes <= 0) {
    throw new Error('Key length must be positive.');
  }
  const passBuf = Buffer.isBuffer(password)
    ? password
    : Buffer.from(String(password), 'utf8');
  return pbkdf2Async(passBuf, saltBuf, iterations, keyLengthBytes, 'sha256');
}

export async function deriveMasterSecrets(
  password,
  salt,
  iterations = DEFAULT_KDF_ITERATIONS,
) {
  const masterSecret = await derivePbkdf2Sha256(password, salt, iterations, KEY_BYTES);
  try {
    const kek = hmacSha256(masterSecret, Buffer.from(DOMAIN_KEK, 'utf8'));
    const authVerifier = hmacSha256(masterSecret, Buffer.from(DOMAIN_AUTH, 'utf8'));
    return {
      kek,
      authVerifier,
      zeroize() {
        zeroize(kek);
        zeroize(authVerifier);
      },
    };
  } finally {
    zeroize(masterSecret);
  }
}

export function encryptAesGcm(plaintext, key, aad = null) {
  const keyBuf = Buffer.isBuffer(key) ? key : Buffer.from(key);
  if (keyBuf.length !== KEY_BYTES) {
    throw new Error('AES-256 key must be 32 bytes.');
  }
  const iv = generateRandomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv, {
    authTagLength: GCM_TAG_BYTES,
  });
  if (aad && aad.length > 0) {
    cipher.setAAD(Buffer.isBuffer(aad) ? aad : Buffer.from(aad, 'utf8'));
  }
  const plainBuf = Buffer.isBuffer(plaintext)
    ? plaintext
    : Buffer.from(String(plaintext), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([encrypted, authTag]);
  return {
    ciphertextBase64: combined.toString('base64'),
    ivBase64: iv.toString('base64'),
  };
}

export function decryptAesGcm(ciphertextBase64, ivBase64, key, aad = null) {
  const keyBuf = Buffer.isBuffer(key) ? key : Buffer.from(key);
  if (keyBuf.length !== KEY_BYTES) {
    throw new Error('AES-256 key must be 32 bytes.');
  }
  const combined = Buffer.from(String(ciphertextBase64 || ''), 'base64');
  const iv = Buffer.from(String(ivBase64 || ''), 'base64');
  if (iv.length !== IV_BYTES) {
    throw new Error('GCM IV must be 12 bytes.');
  }
  if (combined.length < GCM_TAG_BYTES) {
    throw new Error('Corrupted GCM ciphertext.');
  }
  const ciphertext = combined.subarray(0, combined.length - GCM_TAG_BYTES);
  const authTag = combined.subarray(combined.length - GCM_TAG_BYTES);

  const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, iv, {
    authTagLength: GCM_TAG_BYTES,
  });
  decipher.setAuthTag(authTag);
  if (aad && aad.length > 0) {
    decipher.setAAD(Buffer.isBuffer(aad) ? aad : Buffer.from(aad, 'utf8'));
  }
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export function encryptString(plaintext, key, aad) {
  return encryptAesGcm(
    Buffer.from(String(plaintext), 'utf8'),
    key,
    aad ? Buffer.from(aad, 'utf8') : null,
  );
}

export function decryptString(ciphertextBase64, ivBase64, key, aad) {
  const out = decryptAesGcm(
    ciphertextBase64,
    ivBase64,
    key,
    aad ? Buffer.from(aad, 'utf8') : null,
  );
  return out.toString('utf8');
}

export function encryptJson(obj, key, aad) {
  return encryptString(JSON.stringify(obj), key, aad);
}

export function decryptJson(ciphertextBase64, ivBase64, key, aad) {
  const json = decryptString(ciphertextBase64, ivBase64, key, aad);
  return JSON.parse(json);
}

export async function createNewVaultKeyMaterial(
  masterPassword,
  dek = generateDek(),
  iterations = DEFAULT_KDF_ITERATIONS,
) {
  const salt = generateRandomBytes(SALT_BYTES);
  const secrets = await deriveMasterSecrets(masterPassword, salt, iterations);
  try {
    const wrapped = encryptAesGcm(
      dek,
      secrets.kek,
      Buffer.from(AAD_DEK_WRAP, 'utf8'),
    );
    return {
      dek,
      saltBase64: salt.toString('base64'),
      kdfAlgorithm: KDF_ALGORITHM,
      kdfIterations: iterations,
      authVerifierBase64: secrets.authVerifier.toString('base64'),
      wrappedDekBase64: wrapped.ciphertextBase64,
      dekIvBase64: wrapped.ivBase64,
    };
  } finally {
    secrets.zeroize();
  }
}

export async function verifyMasterPassword(enteredPassword, keyMeta) {
  if (!keyMeta?.masterSaltBase64 || !keyMeta?.authVerifierBase64) {
    return false;
  }
  const salt = Buffer.from(keyMeta.masterSaltBase64, 'base64');
  const expected = Buffer.from(keyMeta.authVerifierBase64, 'base64');
  const secrets = await deriveMasterSecrets(
    enteredPassword,
    salt,
    keyMeta.kdfIterations || DEFAULT_KDF_ITERATIONS,
  );
  try {
    if (secrets.authVerifier.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(secrets.authVerifier, expected);
  } finally {
    secrets.zeroize();
  }
}

export async function verifyAndUnwrapDek(enteredPassword, keyMeta) {
  if (
    !keyMeta?.masterSaltBase64 ||
    !keyMeta?.authVerifierBase64 ||
    !keyMeta?.wrappedDekBase64 ||
    !keyMeta?.dekIvBase64
  ) {
    return null;
  }
  const salt = Buffer.from(keyMeta.masterSaltBase64, 'base64');
  const expectedVerifier = Buffer.from(keyMeta.authVerifierBase64, 'base64');
  const secrets = await deriveMasterSecrets(
    enteredPassword,
    salt,
    keyMeta.kdfIterations || DEFAULT_KDF_ITERATIONS,
  );
  try {
    if (
      secrets.authVerifier.length !== expectedVerifier.length ||
      !crypto.timingSafeEqual(secrets.authVerifier, expectedVerifier)
    ) {
      return null;
    }
    return decryptAesGcm(
      keyMeta.wrappedDekBase64,
      keyMeta.dekIvBase64,
      secrets.kek,
      Buffer.from(AAD_DEK_WRAP, 'utf8'),
    );
  } catch {
    return null;
  } finally {
    secrets.zeroize();
  }
}
