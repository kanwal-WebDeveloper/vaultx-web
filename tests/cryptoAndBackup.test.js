import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_KDF_ITERATIONS,
  createNewVaultKeyMaterial,
  createRecoveryVerifier,
  decryptJson,
  decryptString,
  derivePbkdf2Sha256,
  encryptJson,
  encryptString,
  generateDek,
  generateRecoveryCode,
  verifyAndUnwrapDek,
  verifyMasterPassword,
  verifyRecoveryCode,
} from '../server/crypto.js';
import {
  AAD_BACKUP_V1,
  FORMAT_ENCRYPTED_V1,
  decryptEncryptedVaultx,
  exportEncryptedVaultx,
  inspectBackup,
  serializePayloadJson,
} from '../server/backupSerializer.js';
import {
  evaluatePasswordStrength,
  generateStrongPassword,
  maskSensitive,
  safeExternalHref,
} from '../src/utils/vaultUtils.js';

// Exact deterministic vector emitted by Android VaultCrossPlatformVectorTest.kt
const ANDROID_VECTOR = {
  passphrase: 'Glophins!WinTransfer#2026',
  exportedAtEpochMs: 1796817600000,
  saltBase64: 'AAECAwQFBgcICQoLDA0ODw==',
  ivBase64: 'EBESExQVFhcYGRob',
  expectedKeyHex: '5630a7900f535d1207a77954bc0861f81c2731f59302d7e9cb037bf61407d3a9',
  ciphertextBase64:
    'M+Q4LkYG01iANq/RTk/Y6ZDuWv2uIWYzxt1BUu5PjE16gcTU6nlIxV3m2p5D/hD7JRV67GaCP3nCIqyYbvI3vCh3P0HVw7K36zG6s8xNQB9Y68kF/SfEolyiVFiCh9yI+Fi2r/vjqWxrm5zKhXRifoeIgM6MCg3cw8CvCkGGAGgH6W8OFqhzISp5e1amIAToie2P7EORksVFSB5R7Gpss6UKWHJceBHEH0zP1qFYbmgk+F5Do84hyEUluHp3nL0DqS52mnyNHqh5Qq+1nNRNlTLPKddUC7p2zZc5a2mB2+w9FKAS06fRN2H21H4Sgv3eWer0Oy4Bb0vKBupfb/D4oCeKQpelVOPsWRmtAWXoLPOMBo3C4SkG/gQ8vNH1kMtvqsAw45RX5msrrNhD9TlNU0p5daKPR4XLDDlXebKOAgogxyAWjqtMm/krYR42IWC4qfypBTcy+WZ7IrQOdnxOrWkUIJsS07brPuRuy3G0+2lTid6feDi1IDboq5coxAD8hC7OEqIpAhjmDEXAixqmUorC60lGEv51mxxGxQ3yihzNPwJ64e8NCUChS2iRR0zVsNr2oWkl3lYijjA6rd9BX49Y2Ebfq6UhZeEsBT9h4ajZbCxb9d8uo2KpJJGYByxzj3mxHC4WQ73HEgzVtnAefEkOdFuUpHNdzsyJc3S2s8cF9ymKcOamb/ptb1xfLUDEjThKtmcPojSjq5GeYD5bVQyx1fVYNW+mUOhP/+T7R7o+b+XDkDrLgXtJdfr3L1efNr3+YJiBv0pkLdR0nuGuczBAsoiLhcXM8Js09ChNZD6domztEjE6XYJaDPXLNR78KxJ5c6WxDQlPQmGRVKqL0PIz480x+tFtT2VIGFX7rVCw5X8uPTqwL5LfUbqHMMvPiV+iROsi/MxRR29CzhwkQJrUJjEowiOrZLNenfyXeHdbM5pFvaH/ZyfgiUEZK3A9xlkXmMgF7FdY2HtwdEim/mvdwdM6eYl+hlew0CPEViCEXs9x6Y3iIJc3LpY761z1jiyEuCHtclZ2f6ByMhGsId9PSbT37lhkiJKsySxOZ8VeUfNkuKhGFAhPAePa29XHZs8uugKVvNag7YR4+lf7wKAPLcTvuSWvKF84GCYcPL8/6PBj2hzo8jxvHAVQNw+ubv7HgCvoZvSrjI6kH8DBhFBV1xj0fizptqz1zYxJLXDpdHNoGaPNe/Oe4bjhPdnedaza2dnTaRrvxg8mq6z2lv5waCn0bpiAr3puhCfZ9Z/oYiwtN4lWD+EH3Nxl4mnC6h7muT8TIRyb6kT/bgp714YH4eiMJugqsAGNT0xfLrZnuXbn8w/y/BgY9PCHNp5IayieWBSRnQ9TU+kvf8Mox4DKan4sv2HGYx/gaNLkg/C46xturKapaxgp1S86nkGweoSRGf2jHw==',
};

describe('VaultX Web Cryptography & Cross-Platform Backup Engine', () => {
  it('validates password strength, strong generator, masking, and safe external URL sanitizer', () => {
    expect(evaluatePasswordStrength('abc').label).toBe('Weak');
    const generated = generateStrongPassword(18);
    expect(generated.length).toBe(18);
    expect(evaluatePasswordStrength(generated).score).toBeGreaterThanOrEqual(0.84);
    expect(maskSensitive('0000482910384712')).toBe('•••• •••• 4712');
    expect(maskSensitive('')).toBe('••••••••');

    expect(safeExternalHref('https://glophins.com/login')).toBe('https://glophins.com/login');
    expect(safeExternalHref('glophins.com')).toBe('');
    expect(safeExternalHref('javascript:alert(1)')).toBe('');
    expect(safeExternalHref('data:text/html,<script>')).toBe('');
    expect(safeExternalHref('vbscript:msgbox(1)')).toBe('');
  });

  it('encrypts with AES-256-GCM using unique random IVs and rejects wrong keys/AAD/tampering', () => {
    const key = generateDek();
    const wrongKey = generateDek();
    const aad = 'vaultx:record:password:v1';

    const box1 = encryptString('WebVaultSecret#99', key, aad);
    const box2 = encryptString('WebVaultSecret#99', key, aad);

    expect(box1.ivBase64).not.toBe(box2.ivBase64);
    expect(box1.ciphertextBase64).not.toBe(box2.ciphertextBase64);
    expect(Buffer.from(box1.ivBase64, 'base64').length).toBe(12);

    expect(decryptString(box1.ciphertextBase64, box1.ivBase64, key, aad)).toBe('WebVaultSecret#99');
    expect(() => decryptString(box1.ciphertextBase64, box1.ivBase64, wrongKey, aad)).toThrow();
    expect(() => decryptString(box1.ciphertextBase64, box1.ivBase64, key, 'wrong:aad')).toThrow();

    const raw = Buffer.from(box1.ciphertextBase64, 'base64');
    raw[0] ^= 0xff;
    expect(() => decryptString(raw.toString('base64'), box1.ivBase64, key, aad)).toThrow();
  });

  it('wraps/unwraps 256-bit DEK with 600,000 PBKDF2 iterations and verifies Recovery Keys', async () => {
    const dek = generateDek();
    const material = await createNewVaultKeyMaterial('WebMaster#2026', dek, DEFAULT_KDF_ITERATIONS);

    expect(material.kdfAlgorithm).toBe('PBKDF2-HMAC-SHA256');
    expect(material.kdfIterations).toBe(600_000);

    const meta = {
      masterSaltBase64: material.saltBase64,
      authVerifierBase64: material.authVerifierBase64,
      wrappedDekBase64: material.wrappedDekBase64,
      dekIvBase64: material.dekIvBase64,
      kdfIterations: material.kdfIterations,
    };

    expect(await verifyMasterPassword('WebMaster#2026', meta)).toBe(true);
    expect(await verifyMasterPassword('WrongPassword!123', meta)).toBe(false);

    const unwrapped = await verifyAndUnwrapDek('WebMaster#2026', meta);
    expect(unwrapped).not.toBeNull();
    expect(unwrapped.equals(dek)).toBe(true);
    expect(await verifyAndUnwrapDek('WrongPassword!123', meta)).toBeNull();

    const record = encryptJson({ siteName: 'CloudPanel', password: 'secret' }, unwrapped, 'aad');
    expect(decryptJson(record.ciphertextBase64, record.ivBase64, unwrapped, 'aad').password).toBe('secret');

    const code = generateRecoveryCode();
    expect(code).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){4}$/);
    const recoveryMeta = await createRecoveryVerifier(code);
    expect(await verifyRecoveryCode(code.toLowerCase(), recoveryMeta)).toBe(true);
    expect(await verifyRecoveryCode('AAAA-BBBB-CCCC-DDDD-EEEE', recoveryMeta)).toBe(false);
  }, 15_000);

  it('decrypts and byte-matches Android VaultCrossPlatformVectorTest VAULTX_ENC_V1 payload', async () => {
    const salt = Buffer.from(ANDROID_VECTOR.saltBase64, 'base64');
    const iv = Buffer.from(ANDROID_VECTOR.ivBase64, 'base64');
    const derivedKey = await derivePbkdf2Sha256(
      ANDROID_VECTOR.passphrase,
      salt,
      DEFAULT_KDF_ITERATIONS,
      32,
    );
    expect(derivedKey.toString('hex')).toBe(ANDROID_VECTOR.expectedKeyHex);

    const androidEnvelope = JSON.stringify({
      format: FORMAT_ENCRYPTED_V1,
      app: 'VaultX',
      owner: 'Glophins',
      schemaVersion: 2,
      encrypted: true,
      exportedAtEpochMs: ANDROID_VECTOR.exportedAtEpochMs,
      kdf: {
        algorithm: 'PBKDF2-HMAC-SHA256',
        iterations: DEFAULT_KDF_ITERATIONS,
        saltBase64: ANDROID_VECTOR.saltBase64,
      },
      cipher: {
        algorithm: 'AES-256-GCM',
        ivBase64: ANDROID_VECTOR.ivBase64,
        tagLengthBits: 128,
        aad: AAD_BACKUP_V1,
      },
      ciphertextBase64: ANDROID_VECTOR.ciphertextBase64,
    });

    const parsed = await decryptEncryptedVaultx(androidEnvelope, ANDROID_VECTOR.passphrase);
    expect(parsed.totalCount).toBe(4);
    expect(parsed.passwords[0].siteName).toBe('Google');
    expect(parsed.passwords[0].password).toBe('Vector@Pass!2026');
    expect(parsed.bankAccounts[0].ibanOrRouting).toBe('US12VECT00001234');
    expect(parsed.domains[0].domainName).toBe('glophins.com');
    expect(parsed.notes[0].title).toBe('Vector Note');

    const reserialized = serializePayloadJson(parsed).replace(/\//g, '\\/');
    const cipher = crypto.createCipheriv('aes-256-gcm', derivedKey, iv, { authTagLength: 16 });
    cipher.setAAD(Buffer.from(AAD_BACKUP_V1, 'utf8'));
    const encrypted = Buffer.concat([
      cipher.update(Buffer.from(reserialized, 'utf8')),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    expect(encrypted.toString('base64')).toBe(ANDROID_VECTOR.ciphertextBase64);
  });

  it('rejects wrong backup passphrases and tampered VAULTX_ENC_V1 headers', async () => {
    const rawBackup = await exportEncryptedVaultx(
      {
        passwords: [{ siteName: 'Portal', domain: 'portal.glophins.com', username: 'u', password: 'p' }],
        bankAccounts: [],
        domains: [],
        notes: [],
      },
      'BackupStrongPass#2026',
      DEFAULT_KDF_ITERATIONS,
    );

    const inspected = inspectBackup(rawBackup);
    expect(inspected.format).toBe('VAULTX_ENC_V1');

    await expect(decryptEncryptedVaultx(rawBackup, 'WrongBackupPass#1')).rejects.toThrow();

    const parsed = JSON.parse(rawBackup);
    const buf = Buffer.from(parsed.ciphertextBase64, 'base64');
    buf[buf.length - 1] ^= 0xff;
    parsed.ciphertextBase64 = buf.toString('base64');
    await expect(
      decryptEncryptedVaultx(JSON.stringify(parsed), 'BackupStrongPass#2026'),
    ).rejects.toThrow();

    const badFormat = { ...parsed, format: 'VAULTX_V1' };
    await expect(
      decryptEncryptedVaultx(JSON.stringify(badFormat), 'BackupStrongPass#2026'),
    ).rejects.toThrow(/Unsupported backup format/i);

    const badAad = { ...parsed, cipher: { ...parsed.cipher, aad: 'WRONG_AAD' } };
    await expect(
      decryptEncryptedVaultx(JSON.stringify(badAad), 'BackupStrongPass#2026'),
    ).rejects.toThrow(/Invalid backup authentication header/i);

    const badIterations = { ...parsed, kdf: { ...parsed.kdf, iterations: 100 } };
    await expect(
      decryptEncryptedVaultx(JSON.stringify(badIterations), 'BackupStrongPass#2026'),
    ).rejects.toThrow(/Invalid KDF iteration count/i);
  }, 15_000);

  it('decrypts Web-exported VAULTX_ENC_V1 archive using standard Java/Android JCE APIs', async () => {
    const passphrase = 'Glophins#WebTransfer!2026_Ω';
    const rawBackup = await exportEncryptedVaultx(
      {
        exportedAtEpochMs: 1796900000000,
        passwords: [
          {
            siteName: 'Glophins Cloud',
            domain: 'glophins.com',
            url: 'https://cloud.glophins.com',
            username: 'admin@glophins.com',
            password: 'P@ssw0rd!Unicode_π',
            category: 'Company',
            notes: 'Web transfer record',
            isFavorite: true,
            updatedAt: 1796900000001,
          },
        ],
        bankAccounts: [
          {
            bankName: 'Glophins Reserve',
            accountHolder: 'Glophins LLC',
            accountType: 'Business',
            accountNumber: '1122334455667788',
            ibanOrRouting: 'PK36GLPH00011223344',
            cardNumber: '4532015112830366',
            cardExpiry: '11/29',
            cvvOrPin: '739',
            branch: 'HQ Branch',
            notes: 'Treasury',
            isFavorite: true,
            updatedAt: 1796900000002,
          },
        ],
        domains: [
          {
            domainName: 'web.glophins.com',
            registrar: 'Cloudflare',
            hostingProvider: 'Render',
            panelUrl: 'https://dash.cloudflare.com',
            username: 'dns@glophins.com',
            password: 'Dns!Secret#99',
            nameservers: 'ns1.cloudflare.com, ns2.cloudflare.com',
            renewalDate: '2027-08-15',
            notes: 'DNSSEC enabled',
            isFavorite: false,
            updatedAt: 1796900000003,
          },
        ],
        notes: [
          {
            title: 'Web Backup Note',
            category: 'Company',
            content: 'Confidential multiline content',
            isFavorite: true,
            updatedAt: 1796900000004,
          },
        ],
      },
      passphrase,
      DEFAULT_KDF_ITERATIONS,
    );

    const parsedEnv = JSON.parse(rawBackup);
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vaultx-web-jce-'));
    try {
      const javaSrc = `
import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.util.Base64;

public class VaultxWebJceCheck {
  public static void main(String[] args) throws Exception {
    String pass = args[0];
    byte[] salt = Base64.getDecoder().decode(args[1]);
    int iters = Integer.parseInt(args[2]);
    byte[] iv = Base64.getDecoder().decode(args[3]);
    String aad = args[4];
    byte[] combined = Base64.getDecoder().decode(args[5]);

    PBEKeySpec spec = new PBEKeySpec(pass.toCharArray(), salt, iters, 256);
    byte[] keyBytes = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
    Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
    cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(keyBytes, "AES"), new GCMParameterSpec(128, iv));
    cipher.updateAAD(aad.getBytes(StandardCharsets.UTF_8));
    byte[] plain = cipher.doFinal(combined);
    System.out.print(new String(plain, StandardCharsets.UTF_8));
  }
}
`;
      const javaFile = path.join(tmpDir, 'VaultxWebJceCheck.java');
      await fs.writeFile(javaFile, javaSrc, 'utf8');
      execFileSync('javac', [javaFile], { stdio: 'pipe' });
      const stdout = execFileSync(
        'java',
        [
          '-cp',
          tmpDir,
          'VaultxWebJceCheck',
          passphrase,
          parsedEnv.kdf.saltBase64,
          String(parsedEnv.kdf.iterations),
          parsedEnv.cipher.ivBase64,
          parsedEnv.cipher.aad,
          parsedEnv.ciphertextBase64,
        ],
        { encoding: 'utf8' },
      );

      const inner = JSON.parse(stdout);
      expect(inner.app).toBe('VaultX');
      expect(inner.passwords[0].password).toBe('P@ssw0rd!Unicode_π');
      expect(inner.bankAccounts[0].cvvOrPin).toBe('739');
      expect(inner.domains[0].domainName).toBe('web.glophins.com');
      expect(inner.notes[0].content).toBe('Confidential multiline content');
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  }, 20_000);
});
