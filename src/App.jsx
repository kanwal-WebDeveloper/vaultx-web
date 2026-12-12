import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Lock, Menu } from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  extractDomainFromUrl,
} from './utils/vaultUtils';
import { getVaultApi } from './services/vaultApi';
import { VaultMobileBottomBar, VaultSidebarContent } from './components/VaultSidebar';
import { UnlockAccountModal } from './components/UnlockAccountModal';
import { MasterLoginScreen } from './screens/MasterLoginScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import {
  AllPasswordsScreen,
  PasswordDetailsScreen,
  PasswordFormScreen,
} from './screens/PasswordsScreens';
import {
  BankDetailViewScreen,
  BankDetailsListScreen,
  BankFormScreen,
} from './screens/BankDetailsScreens';
import {
  DomainDetailViewScreen,
  DomainFormScreen,
  DomainsListScreen,
} from './screens/DomainsScreens';
import {
  NoteDetailViewScreen,
  NoteFormScreen,
  NotesListScreen,
} from './screens/NotesScreens';
import { SettingsScreen } from './screens/SettingsScreen';
import { BackupRecoveryScreen } from './screens/BackupRecoveryScreen';

export default function App({ api: injectedApi = null, inactivityMsOverride = null }) {
  const api = useMemo(() => getVaultApi(injectedApi), [injectedApi]);

  const [status, setStatus] = useState({
    loading: true,
    dbConnected: false,
    dbError: '',
    hasAccounts: false,
    lockoutRemainingSeconds: 0,
  });

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [newRecoveryCode, setNewRecoveryCode] = useState('');
  const [activeNav, setActiveNav] = useState('dashboard');
  const [subView, setSubView] = useState({ type: 'list', id: null });

  // Masked summary lists only — full decrypted record held strictly while Detail/Edit view is open
  const [counts, setCounts] = useState({ passwords: 0, banks: 0, domains: 0, notes: 0 });
  const [recentAccounts, setRecentAccounts] = useState([]);
  const [passwords, setPasswords] = useState([]);
  const [banks, setBanks] = useState([]);
  const [domains, setDomains] = useState([]);
  const [notes, setNotes] = useState([]);

  const [activeRecord, setActiveRecord] = useState(null);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [passwordHint, setPasswordHint] = useState('');
  const [lastAccessEpochMs, setLastAccessEpochMs] = useState(0);
  const [lastBackupEpochMs, setLastBackupEpochMs] = useState(0);
  const [settingsTab, setSettingsTab] = useState('security');

  const [passwordSearch, setPasswordSearch] = useState('');
  const [passwordCategory, setPasswordCategory] = useState('All');
  const [bankSearch, setBankSearch] = useState('');
  const [domainSearch, setDomainSearch] = useState('');
  const [noteSearch, setNoteSearch] = useState('');

  const [pendingUnlock, setPendingUnlock] = useState(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [toast, setToast] = useState('');

  const clipboardClearTimerRef = useRef(null);
  const inactivityTimerRef = useRef(null);
  const sectionSyncSeqRef = useRef({ passwords: 0, banks: 0, domains: 0, notes: 0 });

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback((message) => {
    setToast(message);
  }, []);

  const clearMemorySensitiveState = useCallback(() => {
    setActiveRecord(null);
    setPendingUnlock(null);
    setNewRecoveryCode('');
    setPasswords([]);
    setBanks([]);
    setDomains([]);
    setNotes([]);
    setRecentAccounts([]);
    setCounts({ passwords: 0, banks: 0, domains: 0, notes: 0 });
  }, []);

  const clearSystemClipboardNow = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText('');
      }
    } catch {
      // Ignore headless or browser clipboard permission restrictions
    }
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const res = await api.getStatus();
      setStatus({
        loading: false,
        dbConnected: Boolean(res?.dbConnected),
        dbError: res?.dbError || '',
        hasAccounts: Boolean(res?.hasAccounts),
        lockoutRemainingSeconds: Number(res?.lockoutRemainingSeconds || 0),
      });
      if (res?.settings) {
        setSettings((prev) => ({ ...prev, ...res.settings }));
      }
      if (res?.passwordHint !== undefined) {
        setPasswordHint(res.passwordHint || '');
      }
      if (res?.lastAccessEpochMs) setLastAccessEpochMs(res.lastAccessEpochMs);
      if (res?.lastBackupEpochMs !== undefined) setLastBackupEpochMs(res.lastBackupEpochMs);
    } catch (err) {
      setStatus({
        loading: false,
        dbConnected: false,
        dbError: err?.message || 'Unable to reach VaultX Web backend.',
        hasAccounts: false,
        lockoutRemainingSeconds: 0,
      });
    }
  }, [api]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleLockVault = useCallback(
    async (reasonToast = '') => {
      if (clipboardClearTimerRef.current) {
        clearTimeout(clipboardClearTimerRef.current);
        clipboardClearTimerRef.current = null;
      }
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
        inactivityTimerRef.current = null;
      }
      await clearSystemClipboardNow();
      clearMemorySensitiveState();
      setUserEmail('');
      setPasswordHint('');
      setSubView({ type: 'list', id: null });
      setActiveNav('dashboard');
      setMobileDrawerOpen(false);
      setIsUnlocked(false);
      try {
        await api.lockVault();
      } catch {
        // Ignore network errors during lock
      }
      await loadStatus();
      if (reasonToast) {
        showToast(reasonToast);
      }
    },
    [api, clearMemorySensitiveState, clearSystemClipboardNow, loadStatus, showToast],
  );

  const handleApiAuthCheck = useCallback(
    (res) => {
      if (res?.status === 401 || res?.data?.lockedOut) {
        handleLockVault(
          res?.data?.lockedOut
            ? res?.data?.error || 'Vault locked due to failed attempts.'
            : 'Session expired. Vault locked.',
        );
        return true;
      }
      return false;
    },
    [handleLockVault],
  );

  const refreshDashboardAndLists = useCallback(async () => {
    const seqs = {
      passwords: ++sectionSyncSeqRef.current.passwords,
      banks: ++sectionSyncSeqRef.current.banks,
      domains: ++sectionSyncSeqRef.current.domains,
      notes: ++sectionSyncSeqRef.current.notes,
    };
    const [dashRes, pwRes, bankRes, domRes, noteRes] = await Promise.all([
      api.getDashboard(),
      api.listSection('passwords'),
      api.listSection('banks'),
      api.listSection('domains'),
      api.listSection('notes'),
    ]);

    if (handleApiAuthCheck(dashRes)) return;

    if (dashRes.ok && dashRes.data) {
      setCounts(dashRes.data.counts || { passwords: 0, banks: 0, domains: 0, notes: 0 });
      setRecentAccounts(dashRes.data.recentAccounts || []);
      if (dashRes.data.email) setUserEmail(dashRes.data.email);
      if (dashRes.data.settings) setSettings((prev) => ({ ...prev, ...dashRes.data.settings }));
      if (dashRes.data.lastAccessEpochMs) setLastAccessEpochMs(dashRes.data.lastAccessEpochMs);
      if (dashRes.data.lastBackupEpochMs !== undefined) {
        setLastBackupEpochMs(dashRes.data.lastBackupEpochMs);
      }
    }
    if (pwRes.ok && seqs.passwords === sectionSyncSeqRef.current.passwords) {
      setPasswords(pwRes.data?.items || []);
    }
    if (bankRes.ok && seqs.banks === sectionSyncSeqRef.current.banks) {
      setBanks(bankRes.data?.items || []);
    }
    if (domRes.ok && seqs.domains === sectionSyncSeqRef.current.domains) {
      setDomains(domRes.data?.items || []);
    }
    if (noteRes.ok && seqs.notes === sectionSyncSeqRef.current.notes) {
      setNotes(noteRes.data?.items || []);
    }
  }, [api, handleApiAuthCheck]);

  const refreshSingleSection = useCallback(
    async (section) => {
      const seq = ++sectionSyncSeqRef.current[section];
      const [listRes, dashRes] = await Promise.all([
        api.listSection(section),
        api.getDashboard(),
      ]);
      if (handleApiAuthCheck(listRes) || handleApiAuthCheck(dashRes)) return;
      if (dashRes.ok && dashRes.data) {
        setCounts(dashRes.data.counts || { passwords: 0, banks: 0, domains: 0, notes: 0 });
        setRecentAccounts(dashRes.data.recentAccounts || []);
      }
      if (listRes.ok && seq === sectionSyncSeqRef.current[section]) {
        const items = listRes.data?.items || [];
        if (section === 'passwords') setPasswords(items);
        if (section === 'banks') setBanks(items);
        if (section === 'domains') setDomains(items);
        if (section === 'notes') setNotes(items);
      }
    },
    [api, handleApiAuthCheck],
  );

  // Global Inactivity Auto-Lock while unlocked
  useEffect(() => {
    if (!isUnlocked || !settings.autoLockEnabled) {
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
        inactivityTimerRef.current = null;
      }
      return undefined;
    }

    const timeoutMs =
      typeof inactivityMsOverride === 'number' && inactivityMsOverride > 0
        ? inactivityMsOverride
        : Math.max(1, Number(settings.autoLockMinutes || 5)) * 60_000;

    const resetTimer = () => {
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
      }
      inactivityTimerRef.current = setTimeout(() => {
        handleLockVault('Vault auto-locked after inactivity');
      }, timeoutMs);
    };

    resetTimer();
    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    for (const evt of events) {
      window.addEventListener(evt, resetTimer, { passive: true });
    }

    return () => {
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current);
        inactivityTimerRef.current = null;
      }
      for (const evt of events) {
        window.removeEventListener(evt, resetTimer);
      }
    };
  }, [isUnlocked, settings.autoLockEnabled, settings.autoLockMinutes, inactivityMsOverride, handleLockVault]);

  const handleCopy = useCallback(
    async (label, value) => {
      if (!value) return;
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value);
        }
        if (clipboardClearTimerRef.current) {
          clearTimeout(clipboardClearTimerRef.current);
          clipboardClearTimerRef.current = null;
        }
        const clearSeconds = Number(settings.clearClipboardSeconds ?? 60);
        if (clearSeconds > 0) {
          clipboardClearTimerRef.current = setTimeout(() => {
            clearSystemClipboardNow();
          }, clearSeconds * 1000);
          showToast(`${label} copied (auto-clears in ${clearSeconds}s)`);
        } else {
          showToast(`${label} copied to clipboard`);
        }
      } catch {
        showToast(`Unable to access clipboard for ${label}`);
      }
    },
    [settings.clearClipboardSeconds, clearSystemClipboardNow, showToast],
  );

  // Navigation wipes any open decrypted record from memory
  const handleSelectNav = (dest) => {
    setActiveRecord(null);
    setPendingUnlock(null);
    setActiveNav(dest);
    setSubView({ type: 'list', id: null });
    setMobileDrawerOpen(false);
  };

  // Signup / Login / Verified Reset
  const handleSignupVault = async (payload) => {
    const res = await api.signupVault(payload);
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Vault initialization failed.' };
    }
    if (res.data?.settings) setSettings((prev) => ({ ...prev, ...res.data.settings }));
    setUserEmail(res.data?.email || payload.email);
    setPasswordHint(payload.passwordHint || '');
    setNewRecoveryCode(res.data?.recoveryCode || '');
    setLastAccessEpochMs(res.data?.lastAccessEpochMs || Date.now());
    setLastBackupEpochMs(res.data?.lastBackupEpochMs || 0);
    setIsUnlocked(true);
    setActiveNav('dashboard');
    setSubView({ type: 'list', id: null });
    await refreshDashboardAndLists();
    showToast('Encrypted VaultX Web account created');
    return { ok: true };
  };

  const handleLoginVault = async (payload) => {
    const res = await api.loginVault(payload);
    if (!res.ok) {
      return {
        ok: false,
        error: res.data?.error || 'Invalid email or Master Password.',
        lockoutRemainingSeconds: res.data?.lockoutRemainingSeconds || 0,
      };
    }
    if (res.data?.settings) setSettings((prev) => ({ ...prev, ...res.data.settings }));
    setUserEmail(res.data?.email || payload.email);
    setPasswordHint(res.data?.passwordHint || '');
    setNewRecoveryCode('');
    if (res.data?.lastAccessEpochMs) setLastAccessEpochMs(res.data.lastAccessEpochMs);
    if (res.data?.lastBackupEpochMs !== undefined) setLastBackupEpochMs(res.data.lastBackupEpochMs);
    setIsUnlocked(true);
    setActiveNav('dashboard');
    setSubView({ type: 'list', id: null });
    await refreshDashboardAndLists();
    return { ok: true };
  };

  const handleResetVault = async (payload) => {
    const res = await api.resetVault(payload);
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Unable to reset vault.' };
    }
    clearMemorySensitiveState();
    setUserEmail('');
    setIsUnlocked(false);
    await loadStatus();
    showToast('Vault account permanently erased');
    return { ok: true };
  };

  // Double Lock opening
  const requestRecordOpen = (section, id, title, fromDashboard = false) => {
    setActiveRecord(null);
    setPendingUnlock({
      section,
      id,
      recordKey: `${section}_${id}`,
      recordTitle: title,
      fromDashboard,
    });
  };

  const handleVerifyRecordUnlock = async (request, masterPassword) => {
    const res = await api.unlockRecord(request.section, request.id, masterPassword);
    if (!res.ok) {
      if (res.data?.lockedOut || res.status === 401) {
        setPendingUnlock(null);
        await handleLockVault(res.data?.error || 'Too many failed attempts. Vault locked.');
      }
      return { ok: false, error: res.data?.error || 'Incorrect Master Password.' };
    }
    setActiveRecord({ section: request.section, item: res.data.item });
    setPendingUnlock(null);
    setActiveNav(request.section);
    setSubView({ type: 'detail', id: request.id });
    return { ok: true };
  };

  // Generic Save / Favorite / Delete handlers
  const handleSaveRecord = async (section, payload, labelName) => {
    const isEdit = Boolean(payload.id);
    const res = isEdit
      ? await api.updateRecord(section, payload.id, payload)
      : await api.createRecord(section, payload);

    if (handleApiAuthCheck(res)) return;
    if (!res.ok) {
      showToast(res.data?.error || `Unable to save ${labelName}`);
      return;
    }

    const saved = res.data.item;
    await refreshSingleSection(section);
    setActiveRecord({ section, item: saved });
    setSubView({ type: 'detail', id: saved.id });
    showToast(isEdit ? `${labelName} updated` : `${labelName} encrypted & saved`);
  };

  const handleToggleFavorite = async (section, id, currentFav) => {
    const res = await api.toggleFavorite(section, id, !currentFav);
    if (handleApiAuthCheck(res)) return;
    if (!res.ok) {
      showToast(res.data?.error || 'Unable to update favorite');
      return;
    }
    const nextFav = Boolean(res.data?.isFavorite);
    setActiveRecord((prev) =>
      prev && prev.section === section && prev.item?.id === id
        ? { ...prev, item: { ...prev.item, isFavorite: nextFav } }
        : prev,
    );
    await refreshSingleSection(section);
  };

  const handleDeleteRecord = async (section, id, labelName) => {
    const res = await api.deleteRecord(section, id);
    if (handleApiAuthCheck(res)) return;
    if (!res.ok) {
      showToast(res.data?.error || `Unable to delete ${labelName}`);
      return;
    }
    await refreshSingleSection(section);
    setActiveRecord(null);
    setSubView({ type: 'list', id: null });
    showToast(`${labelName} permanently deleted`);
  };

  const handleSaveSecurity = async (securityPatch) => {
    const res = await api.saveSecuritySettings(securityPatch);
    if (handleApiAuthCheck(res)) return;
    if (res.ok && res.data?.settings) {
      setSettings((prev) => ({ ...prev, ...res.data.settings }));
      showToast('Security preferences saved');
    } else {
      showToast(res.data?.error || 'Failed to save security preferences');
    }
  };

  const handleSaveGeneral = async (profileName, nextHint) => {
    const res = await api.saveGeneralSettings({ profileName, passwordHint: nextHint });
    if (handleApiAuthCheck(res)) return;
    if (res.ok && res.data) {
      if (res.data.settings) setSettings((prev) => ({ ...prev, ...res.data.settings }));
      setPasswordHint(res.data.passwordHint || '');
      showToast('Profile details saved');
    } else {
      showToast(res.data?.error || 'Failed to save profile');
    }
  };

  const handleChangeMasterPassword = async (payload) => {
    const res = await api.changeMasterPassword(payload);
    if (res.status === 401 || res.data?.lockedOut) {
      handleApiAuthCheck(res);
      return { ok: false, error: res.data?.error || 'Vault locked.' };
    }
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Unable to update Master Password.' };
    }
    showToast('Master Password updated & all records re-encrypted');
    return { ok: true };
  };

  const handleClearAllRecords = async (masterPassword) => {
    const res = await api.clearAllRecords({ masterPassword });
    if (handleApiAuthCheck(res)) {
      return { ok: false, error: res.data?.error || 'Vault locked.' };
    }
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Incorrect Master Password.' };
    }
    setActiveRecord(null);
    await refreshDashboardAndLists();
    showToast('All vault entries cleared');
    return { ok: true };
  };

  const handleExportBackup = async (passphrase) => {
    const res = await api.exportBackup({ passphrase });
    if (handleApiAuthCheck(res)) {
      return { ok: false, error: 'Session expired.' };
    }
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Failed to create encrypted backup.' };
    }
    if (res.data?.content && typeof document !== 'undefined' && typeof URL?.createObjectURL === 'function') {
      try {
        const blob = new Blob([res.data.content], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = res.data.fileName || 'vaultx-backup.vaultx';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
      } catch {
        // Ignore in headless JSDOM if unsupported
      }
    }
    if (res.data?.exportedAtEpochMs) {
      setLastBackupEpochMs(res.data.exportedAtEpochMs);
    }
    showToast(`Encrypted .vaultx backup downloaded (${res.data?.totalRecords ?? 0} records)`);
    return { ok: true, content: res.data?.content };
  };

  const handleInspectBackupContent = async (rawContent) => {
    const res = await api.inspectBackup({ rawContent });
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Invalid backup file.' };
    }
    return { ok: true, inspection: res.data.inspection };
  };

  const handlePreviewRestore = async (rawContent, passphrase) => {
    const res = await api.restoreBackup({ rawContent, passphrase, previewOnly: true });
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Wrong passphrase or corrupted backup.' };
    }
    return { ok: true, counts: res.data.counts };
  };

  const handleConfirmRestore = async ({ rawContent, passphrase, mode }) => {
    const res = await api.restoreBackup({ rawContent, passphrase, mode, previewOnly: false });
    if (handleApiAuthCheck(res)) return { ok: false, error: 'Session expired.' };
    if (!res.ok) {
      return { ok: false, error: res.data?.error || 'Failed to restore backup.' };
    }
    await refreshDashboardAndLists();
    showToast(`Restored ${res.data.imported} record(s) (${mode})`);
    return { ok: true };
  };

  if (!isUnlocked) {
    return (
      <>
        <MasterLoginScreen
          status={status}
          onRetryConnection={() => {
            setStatus((prev) => ({ ...prev, loading: true }));
            loadStatus();
          }}
          onSignupVault={handleSignupVault}
          onLoginVault={handleLoginVault}
          onResetVault={handleResetVault}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-vault-navyDeep text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-vault-skyGlow" />
            <span>{toast}</span>
          </div>
        )}
      </>
    );
  }

  const currentDetailEntry = (section) =>
    activeRecord && activeRecord.section === section && activeRecord.item?.id === subView.id
      ? activeRecord.item
      : null;

  const renderMainContent = () => {
    if (activeNav === 'dashboard') {
      return (
        <DashboardScreen
          counts={counts}
          recentAccounts={recentAccounts}
          settings={settings}
          lastAccessEpochMs={lastAccessEpochMs}
          newRecoveryCode={newRecoveryCode}
          onCopyRecoveryCode={(code) => handleCopy('Recovery Key', code)}
          onDismissRecoveryCode={() => setNewRecoveryCode('')}
          onNavigate={handleSelectNav}
          onAccountClick={(entry) =>
            requestRecordOpen('passwords', entry.id, entry.siteName, true)
          }
          onAddPassword={() => {
            setActiveRecord(null);
            setActiveNav('passwords');
            setSubView({ type: 'form', id: null });
          }}
          onProfileClick={() => {
            setSettingsTab('general');
            handleSelectNav('settings');
          }}
        />
      );
    }

    if (activeNav === 'passwords') {
      if (subView.type === 'detail') {
        const entry = currentDetailEntry('passwords');
        return (
          <PasswordDetailsScreen
            entry={entry}
            onBack={() => {
              setActiveRecord(null);
              setSubView({ type: 'list', id: null });
            }}
            onToggleFavorite={(id) =>
              handleToggleFavorite('passwords', id, Boolean(entry?.isFavorite))
            }
            onCopy={handleCopy}
            onEdit={(id) => setSubView({ type: 'form', id })}
            onDelete={(id) => handleDeleteRecord('passwords', id, 'Password')}
          />
        );
      }
      if (subView.type === 'form') {
        const existing = subView.id ? currentDetailEntry('passwords') : null;
        return (
          <PasswordFormScreen
            existing={existing}
            strongPasswordEnabled={settings.strongPasswordEnabled}
            onSave={(payload) =>
              handleSaveRecord(
                'passwords',
                {
                  ...payload,
                  domain: extractDomainFromUrl(payload.url, payload.siteName),
                },
                'Password',
              )
            }
            onCancel={() => {
              if (existing) {
                setSubView({ type: 'detail', id: existing.id });
              } else {
                setActiveRecord(null);
                setSubView({ type: 'list', id: null });
              }
            }}
          />
        );
      }
      return (
        <AllPasswordsScreen
          passwords={passwords}
          searchQuery={passwordSearch}
          selectedCategory={passwordCategory}
          onSearchChange={setPasswordSearch}
          onCategoryChange={setPasswordCategory}
          onSelectPassword={(entry) =>
            requestRecordOpen('passwords', entry.id, entry.siteName, false)
          }
          onAddNew={() => {
            setActiveRecord(null);
            setSubView({ type: 'form', id: null });
          }}
        />
      );
    }

    if (activeNav === 'banks') {
      if (subView.type === 'detail') {
        const entry = currentDetailEntry('banks');
        return (
          <BankDetailViewScreen
            entry={entry}
            onBack={() => {
              setActiveRecord(null);
              setSubView({ type: 'list', id: null });
            }}
            onToggleFavorite={(id) =>
              handleToggleFavorite('banks', id, Boolean(entry?.isFavorite))
            }
            onCopy={handleCopy}
            onEdit={(id) => setSubView({ type: 'form', id })}
            onDelete={(id) => handleDeleteRecord('banks', id, 'Bank record')}
          />
        );
      }
      if (subView.type === 'form') {
        const existing = subView.id ? currentDetailEntry('banks') : null;
        return (
          <BankFormScreen
            existing={existing}
            onSave={(payload) => handleSaveRecord('banks', payload, 'Bank record')}
            onCancel={() => {
              if (existing) {
                setSubView({ type: 'detail', id: existing.id });
              } else {
                setActiveRecord(null);
                setSubView({ type: 'list', id: null });
              }
            }}
          />
        );
      }
      return (
        <BankDetailsListScreen
          accounts={banks}
          searchQuery={bankSearch}
          onSearchChange={setBankSearch}
          onSelectAccount={(entry) =>
            requestRecordOpen('banks', entry.id, entry.bankName, false)
          }
          onAddNew={() => {
            setActiveRecord(null);
            setSubView({ type: 'form', id: null });
          }}
        />
      );
    }

    if (activeNav === 'domains') {
      if (subView.type === 'detail') {
        const entry = currentDetailEntry('domains');
        return (
          <DomainDetailViewScreen
            entry={entry}
            onBack={() => {
              setActiveRecord(null);
              setSubView({ type: 'list', id: null });
            }}
            onToggleFavorite={(id) =>
              handleToggleFavorite('domains', id, Boolean(entry?.isFavorite))
            }
            onCopy={handleCopy}
            onEdit={(id) => setSubView({ type: 'form', id })}
            onDelete={(id) => handleDeleteRecord('domains', id, 'Domain')}
          />
        );
      }
      if (subView.type === 'form') {
        const existing = subView.id ? currentDetailEntry('domains') : null;
        return (
          <DomainFormScreen
            existing={existing}
            onSave={(payload) => handleSaveRecord('domains', payload, 'Domain')}
            onCancel={() => {
              if (existing) {
                setSubView({ type: 'detail', id: existing.id });
              } else {
                setActiveRecord(null);
                setSubView({ type: 'list', id: null });
              }
            }}
          />
        );
      }
      return (
        <DomainsListScreen
          domains={domains}
          searchQuery={domainSearch}
          onSearchChange={setDomainSearch}
          onSelectDomain={(entry) =>
            requestRecordOpen('domains', entry.id, entry.domainName, false)
          }
          onAddNew={() => {
            setActiveRecord(null);
            setSubView({ type: 'form', id: null });
          }}
        />
      );
    }

    if (activeNav === 'notes') {
      if (subView.type === 'detail') {
        const entry = currentDetailEntry('notes');
        return (
          <NoteDetailViewScreen
            entry={entry}
            onBack={() => {
              setActiveRecord(null);
              setSubView({ type: 'list', id: null });
            }}
            onToggleFavorite={(id) =>
              handleToggleFavorite('notes', id, Boolean(entry?.isFavorite))
            }
            onCopy={handleCopy}
            onEdit={(id) => setSubView({ type: 'form', id })}
            onDelete={(id) => handleDeleteRecord('notes', id, 'Confidential note')}
          />
        );
      }
      if (subView.type === 'form') {
        const existing = subView.id ? currentDetailEntry('notes') : null;
        return (
          <NoteFormScreen
            existing={existing}
            onSave={(payload) => handleSaveRecord('notes', payload, 'Confidential note')}
            onCancel={() => {
              if (existing) {
                setSubView({ type: 'detail', id: existing.id });
              } else {
                setActiveRecord(null);
                setSubView({ type: 'list', id: null });
              }
            }}
          />
        );
      }
      return (
        <NotesListScreen
          notes={notes}
          searchQuery={noteSearch}
          onSearchChange={setNoteSearch}
          onSelectNote={(entry) =>
            requestRecordOpen('notes', entry.id, entry.title, false)
          }
          onAddNew={() => {
            setActiveRecord(null);
            setSubView({ type: 'form', id: null });
          }}
        />
      );
    }

    if (activeNav === 'settings') {
      return (
        <SettingsScreen
          settings={settings}
          userEmail={userEmail}
          passwordHint={passwordHint}
          activeTab={settingsTab}
          onSelectTab={setSettingsTab}
          onOpenBackupScreen={() => handleSelectNav('backup')}
          onSaveSecurity={handleSaveSecurity}
          onSaveGeneral={handleSaveGeneral}
          onChangeMasterPassword={handleChangeMasterPassword}
          onClearAllRecords={handleClearAllRecords}
        />
      );
    }

    return (
      <BackupRecoveryScreen
        totalRecords={
          (counts.passwords ?? 0) +
          (counts.banks ?? 0) +
          (counts.domains ?? 0) +
          (counts.notes ?? 0)
        }
        lastBackupEpochMs={lastBackupEpochMs}
        onExportBackup={handleExportBackup}
        onInspectBackupContent={handleInspectBackupContent}
        onPreviewRestore={handlePreviewRestore}
        onConfirmRestore={handleConfirmRestore}
      />
    );
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-vault-iceBg">
      {/* Persistent Desktop Navy Sidebar */}
      <div className="hidden lg:block h-full shrink-0">
        <VaultSidebarContent
          activeDestination={activeNav}
          onSelectDestination={handleSelectNav}
          onLockVault={() => handleLockVault('Vault locked')}
          userEmail={userEmail}
        />
      </div>

      {/* Narrow Screen Drawer Overlay */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-[#061942]/45 flex"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            <VaultSidebarContent
              activeDestination={activeNav}
              onSelectDestination={handleSelectNav}
              onLockVault={() => handleLockVault('Vault locked')}
              onCloseMobile={() => setMobileDrawerOpen(false)}
              showMobileClose
              userEmail={userEmail}
            />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Responsive Mobile Header Bar */}
        <header className="lg:hidden flex items-center justify-between px-4 py-2.5 bg-white border-b border-vault-borderCard shrink-0">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open navigation menu"
            className="w-11 h-11 -ml-1 rounded-xl flex items-center justify-center text-vault-navyHeading hover:bg-vault-surfaceTint"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-display font-bold text-base text-vault-navyHeading">
            VaultX Web
          </span>
          <button
            type="button"
            onClick={() => handleLockVault('Vault locked')}
            aria-label="Lock vault"
            className="w-11 h-11 -mr-1 rounded-xl flex items-center justify-center text-vault-royalStart hover:bg-vault-surfaceTint"
          >
            <Lock className="w-4 h-4" />
          </button>
        </header>

        <main className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 sm:py-7">
          <div className="max-w-5xl mx-auto">{renderMainContent()}</div>
        </main>

        <VaultMobileBottomBar
          activeDestination={activeNav}
          onSelectDestination={handleSelectNav}
        />
      </div>

      {/* Double Lock Individual Account Unlock Overlay */}
      <UnlockAccountModal
        request={pendingUnlock}
        onVerifyUnlock={handleVerifyRecordUnlock}
        onDismiss={() => setPendingUnlock(null)}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-5 z-50 bg-vault-navyDeep text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-vault-skyGlow" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
