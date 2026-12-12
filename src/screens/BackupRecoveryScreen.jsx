import React, { useRef, useState } from 'react';
import { CheckCircle2, CloudUpload, FileCheck2, Lock, RotateCcw, ShieldAlert } from 'lucide-react';
import {
  PasswordStrengthBar,
  VaultXCard,
  VaultXOutlinedButton,
  VaultXPrimaryButton,
  VaultXScreenHeader,
  VaultXTextField,
} from '../components/VaultCommon';
import { formatShortDate } from '../utils/vaultUtils';

/**
 * Backup & Recovery Screen — VAULTX_ENC_V1 (.vaultx) Encrypted Backup & Restore
 * Fully cross-platform compatible with VaultX Android and Windows Desktop editions.
 */
export function BackupRecoveryScreen({
  totalRecords,
  lastBackupEpochMs,
  onExportBackup,
  onInspectBackupContent,
  onPreviewRestore,
  onConfirmRestore,
}) {
  const fileInputRef = useRef(null);

  const [showExportModal, setShowExportModal] = useState(false);
  const [exportPass, setExportPass] = useState('');
  const [exportConfirm, setExportConfirm] = useState('');
  const [showExportPass, setShowExportPass] = useState(false);
  const [exportError, setExportError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [restoreDraft, setRestoreDraft] = useState(null);
  const [restorePass, setRestorePass] = useState('');
  const [showRestorePass, setShowRestorePass] = useState(false);
  const [restoreMode, setRestoreMode] = useState('merge');
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(false);

  const handleExportSubmit = async (e) => {
    e.preventDefault();
    if (exportPass.length < 8) {
      setExportError('Backup passphrase must be at least 8 characters.');
      return;
    }
    if (exportPass !== exportConfirm) {
      setExportError('Backup passphrases do not match.');
      return;
    }
    setExporting(true);
    setExportError('');
    try {
      const res = await onExportBackup(exportPass);
      if (res?.ok) {
        setShowExportModal(false);
        setExportPass('');
        setExportConfirm('');
      } else {
        setExportError(res?.error || 'Failed to create encrypted backup.');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleChooseRestoreClick = () => {
    setRestoreError('');
    fileInputRef.current?.click();
  };

  const handleBrowserFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const rawContent = await file.text();
    const res = await onInspectBackupContent(rawContent);
    if (!res?.ok) {
      setRestoreDraft({
        fileName: file.name,
        rawContent: '',
        inspection: null,
        counts: null,
        inspectError: res?.error || 'Invalid or corrupted .vaultx backup file.',
      });
      return;
    }
    setRestoreDraft({
      fileName: file.name,
      rawContent,
      inspection: res.inspection,
      counts: null,
    });
    setRestorePass('');
    setRestoreError('');
    setRestoreMode('merge');
  };

  const handleDecryptPreview = async (e) => {
    e.preventDefault();
    if (!restoreDraft?.rawContent) return;
    if (!restorePass) {
      setRestoreError('Enter the backup passphrase to verify and decrypt this archive.');
      return;
    }
    setRestoring(true);
    setRestoreError('');
    try {
      const res = await onPreviewRestore(restoreDraft.rawContent, restorePass);
      if (!res?.ok) {
        setRestoreError(res?.error || 'Wrong passphrase or tampered backup file.');
        return;
      }
      setRestoreDraft((prev) => (prev ? { ...prev, counts: res.counts } : null));
    } finally {
      setRestoring(false);
    }
  };

  const handleExecuteRestore = async () => {
    if (!restoreDraft?.rawContent || !restorePass) return;
    setRestoring(true);
    setRestoreError('');
    try {
      const res = await onConfirmRestore({
        rawContent: restoreDraft.rawContent,
        passphrase: restorePass,
        mode: restoreMode,
      });
      if (res?.ok) {
        setRestoreDraft(null);
        setRestorePass('');
      } else {
        setRestoreError(res?.error || 'Restore failed.');
      }
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <VaultXScreenHeader title="Backup & Recovery" icon={CloudUpload} />

      <input
        ref={fileInputRef}
        type="file"
        accept=".vaultx,.txt,.json"
        onChange={handleBrowserFileSelected}
        data-testid="backup-file-input"
        className="hidden"
      />

      <VaultXCard className="px-6 py-10 text-center flex flex-col items-center">
        <CloudUpload className="w-20 h-20 text-vault-royalIcon" strokeWidth={1.6} />
        <h2 className="mt-4 font-display text-2xl font-bold text-vault-navyHeading">
          Backup Your Vault
        </h2>
        <p className="mt-1.5 text-sm text-vault-slateBlue">
          Download an encrypted archive portable across Android, Desktop, and Web
        </p>

        <div className="mt-3 px-3.5 py-1.5 rounded-full bg-vault-infoBadgeBg text-xs font-medium text-vault-royalStart">
          VAULTX_ENC_V1 (AES-256-GCM) &bull; Android, Desktop &amp; Web Compatible
        </div>

        <VaultXPrimaryButton
          bright
          onClick={() => {
            setExportPass('');
            setExportConfirm('');
            setExportError('');
            setShowExportModal(true);
          }}
          className="mt-6 min-w-[260px]"
          testId="create-backup-button"
        >
          Create Encrypted Backup
        </VaultXPrimaryButton>

        <p className="mt-3.5 text-xs text-vault-slateBlue">
          {totalRecords} encrypted record(s) in vault
          {lastBackupEpochMs ? ` • Last backup: ${formatShortDate(lastBackupEpochMs)}` : ''}
        </p>
      </VaultXCard>

      <VaultXCard className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl font-bold text-vault-navyHeading">
            Restore Backup
          </h3>
          <p className="mt-1 text-sm text-vault-slateBlue">
            Upload a .vaultx backup file exported from Android, Windows Desktop, or Web
          </p>
          {restoreError && !restoreDraft && (
            <p className="mt-1.5 text-xs font-medium text-vault-dangerRed">{restoreError}</p>
          )}
        </div>
        <VaultXOutlinedButton
          leadingIcon={RotateCcw}
          onClick={handleChooseRestoreClick}
          className="min-w-[148px]"
          testId="restore-backup-button"
        >
          Restore
        </VaultXOutlinedButton>
      </VaultXCard>

      {showExportModal && (
        <div
          className="fixed inset-0 z-50 bg-[#061942]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="export-backup-modal"
          onClick={() => !exporting && setShowExportModal(false)}
        >
          <div
            className="bg-white rounded-[22px] shadow-modal max-w-md w-full p-6 border border-vault-borderCard space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-vault-surfaceTint flex items-center justify-center">
                <Lock className="w-5 h-5 text-vault-royalBright" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-vault-navyHeading">
                  Encrypt .vaultx Backup
                </h3>
                <p className="text-xs text-vault-slateBlue">
                  Protected with PBKDF2 (600k) + AES-256-GCM
                </p>
              </div>
            </div>

            <form onSubmit={handleExportSubmit} className="space-y-3">
              <VaultXTextField
                label="Backup Passphrase"
                value={exportPass}
                onChange={(v) => {
                  setExportPass(v);
                  if (exportError) setExportError('');
                }}
                placeholder="Minimum 8 characters"
                isPassword
                passwordVisible={showExportPass}
                onTogglePasswordVisibility={() => setShowExportPass((p) => !p)}
                autoFocus
                testId="export-passphrase-input"
              />
              {exportPass && <PasswordStrengthBar password={exportPass} />}
              <VaultXTextField
                label="Confirm Backup Passphrase"
                value={exportConfirm}
                onChange={(v) => {
                  setExportConfirm(v);
                  if (exportError) setExportError('');
                }}
                placeholder="Re-enter passphrase"
                isPassword
                passwordVisible={showExportPass}
                errorText={exportError}
                testId="export-confirm-input"
              />

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <VaultXOutlinedButton onClick={() => setShowExportModal(false)}>
                  Cancel
                </VaultXOutlinedButton>
                <VaultXPrimaryButton
                  type="submit"
                  bright
                  disabled={exporting}
                  testId="confirm-export-backup-button"
                >
                  {exporting ? 'Encrypting…' : 'Download .vaultx File'}
                </VaultXPrimaryButton>
              </div>
            </form>
          </div>
        </div>
      )}

      {restoreDraft && (
        <div
          className="fixed inset-0 z-50 bg-[#061942]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="restore-backup-modal"
          onClick={() => !restoring && setRestoreDraft(null)}
        >
          <div
            className="bg-white rounded-[22px] shadow-modal max-w-md w-full p-6 border border-vault-borderCard space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {restoreDraft.inspectError ? (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-vault-dangerSurface flex items-center justify-center">
                    <ShieldAlert className="w-5 h-5 text-vault-dangerRed" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-vault-navyHeading">
                    Invalid Backup File
                  </h3>
                </div>
                <p className="text-sm text-vault-dangerRed">{restoreDraft.inspectError}</p>
                <div className="flex justify-end">
                  <VaultXPrimaryButton bright onClick={() => setRestoreDraft(null)}>
                    Close
                  </VaultXPrimaryButton>
                </div>
              </>
            ) : !restoreDraft.counts ? (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-vault-surfaceTint flex items-center justify-center">
                    <FileCheck2 className="w-5 h-5 text-vault-royalBright" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-vault-navyHeading">
                      Decrypt Backup Archive
                    </h3>
                    <p className="text-xs text-vault-slateBlue truncate max-w-[280px]">
                      {restoreDraft.fileName} &bull; {restoreDraft.inspection?.format}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleDecryptPreview} className="space-y-3">
                  <VaultXTextField
                    label="Backup Passphrase"
                    value={restorePass}
                    onChange={(v) => {
                      setRestorePass(v);
                      if (restoreError) setRestoreError('');
                    }}
                    placeholder="Enter archive passphrase"
                    isPassword
                    passwordVisible={showRestorePass}
                    onTogglePasswordVisibility={() => setShowRestorePass((p) => !p)}
                    errorText={restoreError}
                    autoFocus
                    testId="restore-passphrase-input"
                  />
                  <div className="flex items-center justify-end gap-2.5 pt-2">
                    <VaultXOutlinedButton onClick={() => setRestoreDraft(null)}>
                      Cancel
                    </VaultXOutlinedButton>
                    <VaultXPrimaryButton
                      type="submit"
                      bright
                      disabled={restoring}
                      testId="verify-backup-button"
                    >
                      {restoring ? 'Verifying…' : 'Verify & Decrypt'}
                    </VaultXPrimaryButton>
                  </div>
                </form>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-vault-surfaceTint flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5 text-vault-successGreen" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-vault-navyHeading">
                      Backup Verified
                    </h3>
                    <p className="text-xs text-vault-slateBlue">
                      {restoreDraft.counts.totalCount} total records ready to import
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-vault-infoBadgeBg rounded-xl p-3.5 text-vault-navyHeading">
                  <div>Passwords: <span className="font-bold">{restoreDraft.counts.passwords}</span></div>
                  <div>Banks: <span className="font-bold">{restoreDraft.counts.bankAccounts}</span></div>
                  <div>Domains: <span className="font-bold">{restoreDraft.counts.domains}</span></div>
                  <div>Notes: <span className="font-bold">{restoreDraft.counts.notes}</span></div>
                </div>

                <div className="space-y-2 text-left">
                  <div className="text-xs font-semibold text-vault-navyHeading">Restore Mode</div>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-vault-borderCard cursor-pointer hover:bg-vault-rowHighlight">
                    <input
                      type="radio"
                      name="restoreMode"
                      value="merge"
                      checked={restoreMode === 'merge'}
                      onChange={() => setRestoreMode('merge')}
                      data-testid="restore-mode-merge"
                      className="mt-0.5"
                    />
                    <div>
                      <div className="text-xs font-bold text-vault-navyHeading">Merge with Existing Vault</div>
                      <div className="text-[11px] text-vault-slateBlue">Keeps current records and adds non-duplicate entries.</div>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-xl border border-vault-borderCard cursor-pointer hover:bg-vault-rowHighlight">
                    <input
                      type="radio"
                      name="restoreMode"
                      value="replace"
                      checked={restoreMode === 'replace'}
                      onChange={() => setRestoreMode('replace')}
                      data-testid="restore-mode-replace"
                      className="mt-0.5"
                    />
                    <div>
                      <div className="text-xs font-bold text-vault-dangerRed">Replace All Existing Records</div>
                      <div className="text-[11px] text-vault-slateBlue">Wipes current vault entries and restores only this backup.</div>
                    </div>
                  </label>
                </div>

                {restoreError && (
                  <p className="text-xs font-medium text-vault-dangerRed">{restoreError}</p>
                )}

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <VaultXOutlinedButton onClick={() => setRestoreDraft(null)}>
                    Cancel
                  </VaultXOutlinedButton>
                  <VaultXPrimaryButton
                    bright
                    disabled={restoring}
                    onClick={handleExecuteRestore}
                    testId="confirm-restore-button"
                  >
                    {restoring ? 'Importing…' : 'Confirm Restore'}
                  </VaultXPrimaryButton>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
