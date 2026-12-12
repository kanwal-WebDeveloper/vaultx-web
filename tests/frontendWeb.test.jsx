import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from '../src/App.jsx';
import { createVaultWebApp } from '../server/app.js';
import { SqliteVaultWebStore } from '../server/webStore.js';

function createSupertestWebBridge(app) {
  let sessionToken = '';

  async function callApi(method, apiPath, body) {
    let req = request(app)[method.toLowerCase()](`/api/v1${apiPath}`);
    if (sessionToken) {
      req = req.set('Authorization', `Bearer ${sessionToken}`);
    }
    if (body !== undefined) {
      req = req.send(body);
    }
    const res = await req;
    const data = res.body || {};
    if (res.status === 401 && apiPath !== '/auth/login' && apiPath !== '/auth/signup') {
      sessionToken = '';
    }
    return { ok: res.status >= 200 && res.status < 300, status: res.status, data };
  }

  return {
    async getStatus() {
      const res = await callApi('GET', '/auth/status');
      return res.data;
    },
    async signupVault(payload) {
      const res = await callApi('POST', '/auth/signup', payload);
      if (res.ok && res.data?.sessionToken) sessionToken = res.data.sessionToken;
      return res;
    },
    async loginVault(payload) {
      const res = await callApi('POST', '/auth/login', payload);
      if (res.ok && res.data?.sessionToken) sessionToken = res.data.sessionToken;
      return res;
    },
    async lockVault() {
      const res = await callApi('POST', '/auth/lock');
      sessionToken = '';
      return res;
    },
    async resetVault(payload) {
      const res = await callApi('POST', '/auth/reset', payload);
      if (res.ok) sessionToken = '';
      return res;
    },
    async changeMasterPassword(payload) {
      const res = await callApi('POST', '/vault/change-password', payload);
      if (res.ok && res.data?.sessionToken) sessionToken = res.data.sessionToken;
      return res;
    },
    clearAllRecords: (payload) => callApi('POST', '/vault/clear-records', payload),
    getDashboard: () => callApi('GET', '/dashboard'),
    listSection: (section) => callApi('GET', `/${section}`),
    unlockRecord: (section, id, masterPassword) =>
      callApi('POST', `/${section}/${id}/unlock`, { masterPassword }),
    createRecord: (section, payload) => callApi('POST', `/${section}`, payload),
    updateRecord: (section, id, payload) => callApi('PUT', `/${section}/${id}`, payload),
    toggleFavorite: (section, id, isFavorite) =>
      callApi('PATCH', `/${section}/${id}/favorite`, { isFavorite }),
    deleteRecord: (section, id) => callApi('DELETE', `/${section}/${id}`),
    saveGeneralSettings: (payload) => callApi('PUT', '/settings/general', payload),
    saveSecuritySettings: (payload) => callApi('PUT', '/settings/security', payload),
    async exportBackup(payload) {
      const res = await callApi('POST', '/backup/export', payload);
      if (!res.ok) return res;
      return {
        ok: true,
        status: 200,
        data: {
          fileName: 'vaultx-web-test.vaultx',
          content: res.data.content,
          exportedAtEpochMs: res.data.exportedAtEpochMs,
          totalRecords: res.data.totalRecords,
        },
      };
    },
    inspectBackup: (payload) => callApi('POST', '/backup/inspect', payload),
    restoreBackup: (payload) => callApi('POST', '/backup/restore', payload),
  };
}

describe('VaultX Web Edition End-to-End React UI Integration', () => {
  const cleanups = [];

  afterEach(async () => {
    cleanup();
    while (cleanups.length > 0) {
      await cleanups.pop()();
    }
  });

  async function mountWebVault(opts = {}) {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'vaultx-web-ui-'));
    const store = new SqliteVaultWebStore({ dbPath: path.join(tmpDir, 'ui.sqlite') });
    await store.connect();
    const app = createVaultWebApp({
      store,
      kdfIterations: 1000,
      enableRateLimit: false,
    });
    const bridge = createSupertestWebBridge(app);
    cleanups.push(async () => {
      app.locals.clearAllSessions?.();
      await store.close();
      await fs.rm(tmpDir, { recursive: true, force: true });
    });
    return render(<App api={bridge} inactivityMsOverride={opts.inactivityMsOverride ?? null} />);
  }

  it('completes Signup -> Recovery Key Banner -> 4-Category CRUD -> Double Lock -> Backup -> Lock -> Login', async () => {
    await mountWebVault();

    // 1. Create Vault Account on fresh server
    await screen.findByTestId('signup-email-input');
    fireEvent.change(screen.getByTestId('signup-email-input'), {
      target: { value: 'webadmin@glophins.com' },
    });
    fireEvent.change(screen.getByTestId('signup-name-input'), {
      target: { value: 'Glophins Web Admin' },
    });
    fireEvent.change(screen.getByTestId('setup-master-password-input'), {
      target: { value: 'GlophinsWeb#2026' },
    });
    fireEvent.change(screen.getByTestId('setup-confirm-password-input'), {
      target: { value: 'GlophinsWeb#2026' },
    });
    fireEvent.click(screen.getByTestId('create-vault-button'));

    // 2. Dashboard loads + One-time Recovery Key Banner displayed
    const recoveryBanner = await screen.findByTestId('recovery-key-banner');
    expect(recoveryBanner).toBeInTheDocument();
    expect(screen.getByTestId('recovery-key-value').textContent).toMatch(/^[A-Z2-9]{4}-/);
    fireEvent.click(screen.getByTestId('dismiss-recovery-key-button'));
    await waitFor(() => {
      expect(screen.queryByTestId('recovery-key-banner')).not.toBeInTheDocument();
    });

    // 3. Add Password record
    fireEvent.click(screen.getByTestId('nav-passwords'));
    fireEvent.click(await screen.findByTestId('add-password-button'));
    fireEvent.change(screen.getByTestId('form-site-name-input'), { target: { value: 'GitHub' } });
    fireEvent.change(screen.getByTestId('form-site-url-input'), {
      target: { value: 'https://github.com/glophins' },
    });
    fireEvent.change(screen.getByTestId('form-username-input'), {
      target: { value: 'dev@glophins.com' },
    });
    fireEvent.change(screen.getByTestId('form-password-input'), {
      target: { value: 'GitHubWebSecret!99' },
    });
    fireEvent.click(screen.getByTestId('form-save-password-button'));
    await screen.findByText('dev@glophins.com');

    // Back to list and test Double Lock unlock modal
    fireEvent.click(screen.getByTestId('password-details-back'));
    const row = await screen.findByText('GitHub');
    fireEvent.click(row);
    await screen.findByTestId('unlock-account-modal');
    fireEvent.change(screen.getByTestId('unlock-modal-password-input'), {
      target: { value: 'GlophinsWeb#2026' },
    });
    fireEvent.click(screen.getByTestId('unlock-modal-submit-button'));
    await screen.findByTestId('toggle-password-detail-button');
    fireEvent.click(screen.getByTestId('toggle-password-detail-button'));
    expect(await screen.findByText('GitHubWebSecret!99')).toBeInTheDocument();

    // 4. Add Bank record & inspect masked list row
    fireEvent.click(screen.getByTestId('nav-banks'));
    fireEvent.click(await screen.findByTestId('add-bank-button'));
    fireEvent.change(screen.getByTestId('bank-form-name-input'), {
      target: { value: 'Chase Commercial' },
    });
    fireEvent.change(screen.getByTestId('bank-form-number-input'), {
      target: { value: '8811223344559876' },
    });
    fireEvent.click(screen.getByTestId('bank-form-save-button'));
    await screen.findByText('Chase Commercial');

    // 5. Add Domain record
    fireEvent.click(screen.getByTestId('nav-domains'));
    fireEvent.click(await screen.findByTestId('add-domain-button'));
    fireEvent.change(screen.getByTestId('domain-form-name-input'), {
      target: { value: 'vaultx.glophins.com' },
    });
    fireEvent.change(screen.getByTestId('domain-form-registrar-input'), {
      target: { value: 'Cloudflare' },
    });
    fireEvent.click(screen.getByTestId('domain-form-save-button'));
    await screen.findByText('vaultx.glophins.com');

    // 6. Add Important Note record
    fireEvent.click(screen.getByTestId('nav-notes'));
    fireEvent.click(await screen.findByTestId('add-note-button'));
    fireEvent.change(screen.getByTestId('note-form-title-input'), {
      target: { value: 'Compliance Checklist' },
    });
    fireEvent.change(screen.getByTestId('note-form-content-input'), {
      target: { value: 'SOC2 quarterly verification secret' },
    });
    fireEvent.click(screen.getByTestId('note-form-save-button'));
    await screen.findByText('Compliance Checklist');
    fireEvent.click(screen.getByTestId('toggle-note-content-button'));
    expect(await screen.findByText('SOC2 quarterly verification secret')).toBeInTheDocument();

    // 7. Backup & Recovery export UI check
    fireEvent.click(screen.getByTestId('nav-backup'));
    expect(await screen.findByText(/4 encrypted record\(s\) in vault/i)).toBeInTheDocument();

    // 8. Lock Vault -> Sign In with Master Password
    fireEvent.click(screen.getByTestId('nav-lock-vault'));
    await screen.findByTestId('login-email-input');
    fireEvent.change(screen.getByTestId('login-email-input'), {
      target: { value: 'webadmin@glophins.com' },
    });
    fireEvent.change(screen.getByTestId('master-password-input'), {
      target: { value: 'GlophinsWeb#2026' },
    });
    fireEvent.click(screen.getByTestId('unlock-vault-button'));
    await screen.findByTestId('metric-card-passwords');
  }, 20_000);

  it('auto-locks the web vault when inactivity timeout elapses', async () => {
    await mountWebVault({ inactivityMsOverride: 250 });

    await screen.findByTestId('signup-email-input');
    fireEvent.change(screen.getByTestId('signup-email-input'), {
      target: { value: 'idle@glophins.com' },
    });
    fireEvent.change(screen.getByTestId('setup-master-password-input'), {
      target: { value: 'IdleMaster#2026' },
    });
    fireEvent.change(screen.getByTestId('setup-confirm-password-input'), {
      target: { value: 'IdleMaster#2026' },
    });
    fireEvent.click(screen.getByTestId('create-vault-button'));

    await screen.findByTestId('metric-card-passwords');

    await waitFor(
      () => {
        expect(screen.getByTestId('login-email-input')).toBeInTheDocument();
      },
      { timeout: 4000 },
    );
  });
});
