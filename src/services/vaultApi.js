/**
 * VaultX Web Edition API Client.
 * Holds ephemeral Authorization Bearer session token strictly in memory (never localStorage/sessionStorage).
 */
export function createWebVaultApi({ baseUrl = '' } = {}) {
  let sessionToken = '';

  async function request(method, apiPath, body) {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (sessionToken) {
      headers.Authorization = `Bearer ${sessionToken}`;
    }

    const res = await fetch(`${baseUrl}/api/v1${apiPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    let data = {};
    try {
      data = await res.json();
    } catch {
      data = {};
    }

    if (res.status === 401 && apiPath !== '/auth/login' && apiPath !== '/auth/signup') {
      sessionToken = '';
    }
    return { ok: res.ok, status: res.status, data };
  }

  return {
    hasActiveToken() {
      return Boolean(sessionToken);
    },
    async getStatus() {
      const res = await request('GET', '/auth/status');
      return res.data;
    },
    async signupVault(payload) {
      const res = await request('POST', '/auth/signup', payload);
      if (res.ok && res.data?.sessionToken) sessionToken = res.data.sessionToken;
      return res;
    },
    async loginVault(payload) {
      const res = await request('POST', '/auth/login', payload);
      if (res.ok && res.data?.sessionToken) sessionToken = res.data.sessionToken;
      return res;
    },
    async lockVault() {
      const res = await request('POST', '/auth/lock');
      sessionToken = '';
      return res;
    },
    async resetVault(payload) {
      const res = await request('POST', '/auth/reset', payload);
      if (res.ok) sessionToken = '';
      return res;
    },
    async changeMasterPassword(payload) {
      const res = await request('POST', '/vault/change-password', payload);
      if (res.ok && res.data?.sessionToken) sessionToken = res.data.sessionToken;
      return res;
    },
    clearAllRecords(payload) {
      return request('POST', '/vault/clear-records', payload);
    },
    getDashboard() {
      return request('GET', '/dashboard');
    },
    listSection(section) {
      return request('GET', `/${section}`);
    },
    unlockRecord(section, id, masterPassword) {
      return request('POST', `/${section}/${id}/unlock`, { masterPassword });
    },
    createRecord(section, payload) {
      return request('POST', `/${section}`, payload);
    },
    updateRecord(section, id, payload) {
      return request('PUT', `/${section}/${id}`, payload);
    },
    toggleFavorite(section, id, isFavorite) {
      return request('PATCH', `/${section}/${id}/favorite`, { isFavorite });
    },
    deleteRecord(section, id) {
      return request('DELETE', `/${section}/${id}`);
    },
    saveGeneralSettings(payload) {
      return request('PUT', '/settings/general', payload);
    },
    saveSecuritySettings(payload) {
      return request('PUT', '/settings/security', payload);
    },
    async exportBackup(payload) {
      const res = await request('POST', '/backup/export', payload);
      if (!res.ok) return res;
      return {
        ok: true,
        status: 200,
        data: {
          fileName: `vaultx-backup-${new Date().toISOString().slice(0, 10)}.vaultx`,
          content: res.data.content,
          exportedAtEpochMs: res.data.exportedAtEpochMs,
          totalRecords: res.data.totalRecords,
        },
      };
    },
    inspectBackup(payload) {
      return request('POST', '/backup/inspect', payload);
    },
    restoreBackup(payload) {
      return request('POST', '/backup/restore', payload);
    },
  };
}

export function getVaultApi(overrideApi = null) {
  if (overrideApi) return overrideApi;
  return createWebVaultApi({ baseUrl: '' });
}
