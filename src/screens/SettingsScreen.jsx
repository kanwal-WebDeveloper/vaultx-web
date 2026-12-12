import React, { useEffect, useState } from 'react';
import {
  ChevronRight,
  HardDriveUpload,
  Info,
  KeyRound,
  Save,
  Settings as SettingsIcon,
  Shield,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  AUTO_LOCK_OPTIONS,
  CLIPBOARD_CLEAR_OPTIONS,
  LOGIN_ATTEMPT_OPTIONS,
} from '../utils/vaultUtils';
import { VaultXCircleEmblem } from '../components/BrandingMarks';
import {
  PasswordStrengthBar,
  VaultXCard,
  VaultXDangerOutlinedButton,
  VaultXDropdownField,
  VaultXOutlinedButton,
  VaultXPrimaryButton,
  VaultXScreenHeader,
  VaultXTextField,
} from '../components/VaultCommon';

function ToggleSwitch({ checked, onChange, testId, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-testid={testId}
      onClick={() => onChange(!checked)}
      className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center ${
        checked ? 'bg-vault-royalBright justify-end' : 'bg-vault-borderInput justify-start'
      }`}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
    </button>
  );
}

/**
 * Settings screen (General Profile, Change Master Password w/ DEK Rotation, Security, Clear Vault, About).
 */
export function SettingsScreen({
  settings,
  userEmail = '',
  passwordHint,
  activeTab,
  onSelectTab,
  onOpenBackupScreen,
  onSaveSecurity,
  onSaveGeneral,
  onChangeMasterPassword,
  onClearAllRecords,
}) {
  const [autoLockEnabled, setAutoLockEnabled] = useState(Boolean(settings.autoLockEnabled));
  const [autoLockMinutes, setAutoLockMinutes] = useState(String(settings.autoLockMinutes ?? 5));
  const [loginAttemptsLimit, setLoginAttemptsLimit] = useState(
    String(settings.loginAttemptsLimit ?? 5),
  );
  const [clearClipboardSeconds, setClearClipboardSeconds] = useState(
    String(settings.clearClipboardSeconds ?? 60),
  );
  const [strongPasswordEnabled, setStrongPasswordEnabled] = useState(
    Boolean(settings.strongPasswordEnabled),
  );

  const [profileName, setProfileName] = useState(settings.profileName || 'Glophins Admin');
  const [hintInput, setHintInput] = useState(passwordHint || '');

  // Master password change form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showChangePasswords, setShowChangePasswords] = useState(false);
  const [changePwError, setChangePwError] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  // Clear all vault records modal
  const [showClearModal, setShowClearModal] = useState(false);
  const [clearPassword, setClearPassword] = useState('');
  const [clearError, setClearError] = useState('');
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    setAutoLockEnabled(Boolean(settings.autoLockEnabled));
    setAutoLockMinutes(String(settings.autoLockMinutes ?? 5));
    setLoginAttemptsLimit(String(settings.loginAttemptsLimit ?? 5));
    setClearClipboardSeconds(String(settings.clearClipboardSeconds ?? 60));
    setStrongPasswordEnabled(Boolean(settings.strongPasswordEnabled));
    setProfileName(settings.profileName || 'Glophins Admin');
  }, [settings]);

  useEffect(() => {
    setHintInput(passwordHint || '');
  }, [passwordHint]);

  const handlePasswordChangeSubmit = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      setChangePwError('Enter your current Master Password.');
      return;
    }
    if (newPassword.length < 8) {
      setChangePwError('New Master Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setChangePwError('New Master Passwords do not match.');
      return;
    }
    setChangingPw(true);
    setChangePwError('');
    try {
      const res = await onChangeMasterPassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      if (res?.ok) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
      } else {
        setChangePwError(res?.error || 'Unable to update Master Password.');
      }
    } finally {
      setChangingPw(false);
    }
  };

  const handleClearVaultSubmit = async (e) => {
    e.preventDefault();
    if (!clearPassword) {
      setClearError('Enter your Master Password to confirm clearing all vault entries.');
      return;
    }
    setClearing(true);
    setClearError('');
    try {
      const res = await onClearAllRecords(clearPassword);
      if (res?.ok) {
        setShowClearModal(false);
        setClearPassword('');
      } else {
        setClearError(res?.error || 'Incorrect Master Password.');
      }
    } finally {
      setClearing(false);
    }
  };

  const subNavItems = [
    { id: 'general', label: 'General', icon: SlidersHorizontal, testId: 'settings-tab-general' },
    { id: 'security', label: 'Security', icon: Shield, testId: 'settings-tab-security' },
    {
      id: 'backup_shortcut',
      label: 'Backup & Recovery',
      icon: HardDriveUpload,
      testId: 'settings-tab-backup',
    },
    { id: 'about', label: 'About', icon: Info, testId: 'settings-tab-about' },
  ];

  return (
    <div className="space-y-5">
      <VaultXScreenHeader title="Settings" icon={SettingsIcon} />

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        <VaultXCard className="md:col-span-4 lg:col-span-3 p-2.5 flex md:flex-col gap-1 overflow-x-auto">
          {subNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={item.testId}
                onClick={() => {
                  if (item.id === 'backup_shortcut') {
                    onOpenBackupScreen();
                  } else {
                    onSelectTab(item.id);
                  }
                }}
                className={`min-h-[48px] px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-sm whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-vault-subNavActive text-vault-royalBright font-semibold'
                    : 'text-vault-navyHeading hover:bg-vault-rowHighlight font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-vault-royalBright' : 'text-vault-royalStart'
                  }`}
                />
                <span className="flex-1 text-left">{item.label}</span>
                {active && <ChevronRight className="w-4 h-4 hidden md:block text-vault-royalBright" />}
              </button>
            );
          })}
        </VaultXCard>

        <div className="md:col-span-8 lg:col-span-9 space-y-4">
          {activeTab === 'security' && (
            <>
              <VaultXCard className="p-6">
                <h2 className="font-display text-xl font-bold text-vault-navyHeading pb-3.5 border-b border-vault-dividerSoft">
                  Security Settings
                </h2>

                <div className="divide-y divide-vault-dividerSoft">
                  <div className="py-4 flex items-center justify-between gap-4">
                    <span className="text-[15px] font-semibold text-vault-navyHeading">
                      Auto Lock After Inactivity
                    </span>
                    <ToggleSwitch
                      checked={autoLockEnabled}
                      onChange={setAutoLockEnabled}
                      label="Auto Lock After Inactivity"
                      testId="switch-auto-lock"
                    />
                  </div>

                  {autoLockEnabled && (
                    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-[15px] font-semibold text-vault-navyHeading">
                        Inactivity Timeout
                      </span>
                      <VaultXDropdownField
                        value={autoLockMinutes}
                        options={AUTO_LOCK_OPTIONS}
                        onSelect={setAutoLockMinutes}
                        className="w-full sm:w-52"
                        testId="select-auto-lock-minutes"
                      />
                    </div>
                  )}

                  <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-[15px] font-semibold text-vault-navyHeading">
                      Login Attempts Limit
                    </span>
                    <VaultXDropdownField
                      value={loginAttemptsLimit}
                      options={LOGIN_ATTEMPT_OPTIONS}
                      onSelect={setLoginAttemptsLimit}
                      className="w-full sm:w-52"
                      testId="select-login-attempts"
                    />
                  </div>

                  <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-[15px] font-semibold text-vault-navyHeading">
                      Clear Clipboard After
                    </span>
                    <VaultXDropdownField
                      value={clearClipboardSeconds}
                      options={CLIPBOARD_CLEAR_OPTIONS}
                      onSelect={setClearClipboardSeconds}
                      className="w-full sm:w-52"
                      testId="select-clipboard-clear"
                    />
                  </div>

                  <div className="py-4 flex items-center justify-between gap-4">
                    <span className="text-[15px] font-semibold text-vault-navyHeading">
                      Enable Strong Password
                    </span>
                    <ToggleSwitch
                      checked={strongPasswordEnabled}
                      onChange={setStrongPasswordEnabled}
                      label="Enable Strong Password"
                      testId="switch-strong-password"
                    />
                  </div>
                </div>
              </VaultXCard>

              <VaultXCard className="p-4">
                <VaultXPrimaryButton
                  bright
                  leadingIcon={Save}
                  onClick={() =>
                    onSaveSecurity({
                      autoLockEnabled,
                      autoLockMinutes: Number(autoLockMinutes),
                      loginAttemptsLimit: Number(loginAttemptsLimit),
                      clearClipboardSeconds: Number(clearClipboardSeconds),
                      strongPasswordEnabled,
                    })
                  }
                  testId="save-settings-button"
                >
                  Save Settings
                </VaultXPrimaryButton>
              </VaultXCard>
            </>
          )}

          {activeTab === 'general' && (
            <>
              <VaultXCard className="p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-vault-navyHeading">
                    General Profile
                  </h2>
                  {userEmail && (
                    <span className="px-3 py-1 rounded-full bg-vault-infoBadgeBg text-xs font-medium text-vault-royalStart">
                      {userEmail}
                    </span>
                  )}
                </div>
                <VaultXTextField
                  label="Display Name"
                  value={profileName}
                  onChange={setProfileName}
                  placeholder="e.g. Glophins Admin"
                  testId="settings-profile-name-input"
                />
                <VaultXTextField
                  label="Master Password Hint (Optional)"
                  value={hintInput}
                  onChange={setHintInput}
                  placeholder="Stored privately for your unlocked profile"
                  testId="settings-hint-input"
                />
                <VaultXPrimaryButton
                  bright
                  leadingIcon={Save}
                  onClick={() => onSaveGeneral(profileName, hintInput)}
                  testId="save-general-button"
                >
                  Save Profile
                </VaultXPrimaryButton>
              </VaultXCard>

              <VaultXCard className="p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-5 h-5 text-vault-royalIcon" />
                  <h3 className="font-display text-lg font-bold text-vault-navyHeading">
                    Change Master Password
                  </h3>
                </div>
                <p className="text-xs text-vault-slateBlue leading-relaxed">
                  Generates a fresh 256-bit Data Encryption Key (DEK), re-encrypts every record in your cloud vault with new random IVs, and revokes any other active web sessions.
                </p>
                <form onSubmit={handlePasswordChangeSubmit} className="space-y-3.5">
                  <VaultXTextField
                    label="Current Master Password"
                    value={currentPassword}
                    onChange={(v) => {
                      setCurrentPassword(v);
                      if (changePwError) setChangePwError('');
                    }}
                    placeholder="Enter current Master Password"
                    isPassword
                    passwordVisible={showChangePasswords}
                    onTogglePasswordVisibility={() => setShowChangePasswords((p) => !p)}
                    testId="change-pw-current-input"
                  />
                  <VaultXTextField
                    label="New Master Password"
                    value={newPassword}
                    onChange={(v) => {
                      setNewPassword(v);
                      if (changePwError) setChangePwError('');
                    }}
                    placeholder="Minimum 8 characters"
                    isPassword
                    passwordVisible={showChangePasswords}
                    testId="change-pw-new-input"
                  />
                  {newPassword && <PasswordStrengthBar password={newPassword} />}
                  <VaultXTextField
                    label="Confirm New Master Password"
                    value={confirmNewPassword}
                    onChange={(v) => {
                      setConfirmNewPassword(v);
                      if (changePwError) setChangePwError('');
                    }}
                    placeholder="Re-enter new Master Password"
                    isPassword
                    passwordVisible={showChangePasswords}
                    errorText={changePwError}
                    testId="change-pw-confirm-input"
                  />
                  <VaultXPrimaryButton
                    type="submit"
                    bright
                    disabled={changingPw}
                    leadingIcon={KeyRound}
                    testId="change-pw-submit-button"
                  >
                    {changingPw
                      ? 'Rotating Keys & Re-encrypting…'
                      : 'Update Master Password'}
                  </VaultXPrimaryButton>
                </form>
              </VaultXCard>

              <VaultXCard className="p-6 space-y-3 border-vault-dangerBorder/60">
                <h3 className="font-display text-base font-bold text-vault-navyHeading">
                  Clear Entire Vault Entries
                </h3>
                <p className="text-xs text-vault-slateBlue leading-relaxed">
                  Deletes all saved passwords, bank accounts, domains, and notes from your encrypted web vault while keeping your account intact.
                </p>
                <div>
                  <VaultXDangerOutlinedButton
                    leadingIcon={Trash2}
                    onClick={() => setShowClearModal(true)}
                    testId="open-clear-vault-button"
                  >
                    Clear Vault Entries
                  </VaultXDangerOutlinedButton>
                </div>
              </VaultXCard>
            </>
          )}

          {activeTab === 'about' && (
            <VaultXCard className="p-6 space-y-4">
              <div className="flex items-center gap-4 pb-4 border-b border-vault-dividerSoft">
                <VaultXCircleEmblem className="w-14 h-14" />
                <div>
                  <h2 className="font-display text-xl font-bold text-vault-navyHeading">
                    VaultX by Glophins
                  </h2>
                  <p className="text-xs text-vault-slateBlue">
                    Web Edition &bull; Version 1.0 (Encrypted Multi-User Vault)
                  </p>
                </div>
              </div>
              <p className="text-sm text-vault-navyHeading leading-relaxed">
                VaultX Web Edition is Glophins&rsquo; browser-accessible encrypted password and confidential records manager, engineered with strict per-user tenant isolation, memory-only Bearer sessions, and zero-plaintext persistence.
              </p>
              <div className="rounded-xl bg-vault-infoBadgeBg p-4 space-y-1.5">
                <div className="text-xs font-bold text-vault-royalStart">
                  Verified Web Security Architecture
                </div>
                <ul className="text-xs text-vault-navyHeading space-y-1 leading-relaxed">
                  <li>&bull; Key Derivation: PBKDF2-HMAC-SHA256 (600,000 iterations) with domain-separated KEK &amp; verifier keys.</li>
                  <li>&bull; Record Encryption: AES-256-GCM authenticated encryption with fresh 96-bit random IV per write.</li>
                  <li>&bull; Session Isolation: Per-session wrapped DEK strictly in server memory; opaque Bearer token never written to browser storage.</li>
                  <li>&bull; Cross-Platform Backups: VAULTX_ENC_V1 .vaultx format compatible with Android and Windows Desktop editions.</li>
                </ul>
              </div>
            </VaultXCard>
          )}
        </div>
      </div>

      {showClearModal && (
        <div
          className="fixed inset-0 z-50 bg-[#061942]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="clear-vault-modal"
          onClick={() => !clearing && setShowClearModal(false)}
        >
          <div
            className="bg-white rounded-[22px] shadow-modal max-w-md w-full p-6 border border-vault-borderCard space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display text-lg font-bold text-vault-navyHeading">
              Confirm Clear Vault Entries
            </h3>
            <p className="text-xs text-vault-slateBlue leading-relaxed">
              Enter your Master Password to permanently delete all encrypted records from your account. Create a backup first if needed.
            </p>
            <form onSubmit={handleClearVaultSubmit} className="space-y-3">
              <VaultXTextField
                label="Master Password"
                value={clearPassword}
                onChange={(v) => {
                  setClearPassword(v);
                  if (clearError) setClearError('');
                }}
                isPassword
                placeholder="Enter Master Password"
                errorText={clearError}
                testId="clear-vault-password-input"
              />
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <VaultXOutlinedButton
                  onClick={() => {
                    setShowClearModal(false);
                    setClearPassword('');
                    setClearError('');
                  }}
                >
                  Cancel
                </VaultXOutlinedButton>
                <VaultXDangerOutlinedButton type="submit" testId="confirm-clear-vault-button">
                  {clearing ? 'Clearing…' : 'Clear All Entries'}
                </VaultXDangerOutlinedButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
