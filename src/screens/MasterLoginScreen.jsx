import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Database,
  Info,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  GlophinsLogoRow,
  VaultXShieldPadlock,
  VaultXWaveOverlay,
} from '../components/BrandingMarks';
import {
  PasswordStrengthBar,
  VaultXDangerOutlinedButton,
  VaultXOutlinedButton,
  VaultXPrimaryButton,
  VaultXTextField,
} from '../components/VaultCommon';

/**
 * Web Master Login / Create Vault Account / Verified Recovery Reset screen.
 * Preserves the approved Glophins split Navy Hero + Light Ice Vault Card layout.
 */
export function MasterLoginScreen({
  status,
  onRetryConnection,
  onSignupVault,
  onLoginVault,
  onResetVault,
}) {
  const [mode, setMode] = useState(status?.hasAccounts ? 'login' : 'signup');
  const [email, setEmail] = useState('');
  const [profileName, setProfileName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hintInput, setHintInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [busy, setBusy] = useState(false);

  // Forgot password & verified reset modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetRecoveryKey, setResetRecoveryKey] = useState('');
  const [eraseInput, setEraseInput] = useState('');
  const [eraseError, setEraseError] = useState('');
  const [erasing, setErasing] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  useEffect(() => {
    if (!status?.loading && status?.dbConnected) {
      setMode(status.hasAccounts ? 'login' : 'signup');
    }
  }, [status?.loading, status?.dbConnected, status?.hasAccounts]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return undefined;
    const timer = setTimeout(() => {
      setCooldownSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [cooldownSeconds]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setHintInput('');
    setErrorText('');
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorText('Enter your Vault account email.');
      return;
    }
    if (!password) {
      setErrorText('Enter your Master Password to unlock VaultX.');
      return;
    }
    setBusy(true);
    setErrorText('');
    try {
      const res = await onLoginVault({ email: email.trim(), masterPassword: password });
      if (!res?.ok) {
        if (res?.lockoutRemainingSeconds) {
          setCooldownSeconds(res.lockoutRemainingSeconds);
        }
        setErrorText(res?.error || 'Invalid email or Master Password.');
      } else {
        setPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorText('Enter a valid email address for your encrypted web vault.');
      return;
    }
    if (password.length < 8) {
      setErrorText('Master Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorText('Master passwords do not match.');
      return;
    }
    setBusy(true);
    setErrorText('');
    try {
      const res = await onSignupVault({
        email: email.trim(),
        profileName: profileName.trim(),
        masterPassword: password,
        confirmPassword,
        passwordHint: hintInput.trim(),
      });
      if (!res?.ok) {
        setErrorText(res?.error || 'Failed to create encrypted web vault.');
      } else {
        setPassword('');
        setConfirmPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEraseSubmit = async (e) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      setEraseError('Enter your Vault account email.');
      return;
    }
    if (!resetRecoveryKey.trim()) {
      setEraseError('Enter the Recovery Key issued when this vault was created.');
      return;
    }
    if (eraseInput.trim() !== 'ERASE') {
      setEraseError('Type ERASE in uppercase to confirm wiping the vault.');
      return;
    }
    setErasing(true);
    setEraseError('');
    try {
      const res = await onResetVault({
        email: resetEmail.trim(),
        recoveryCode: resetRecoveryKey.trim(),
        confirmText: 'ERASE',
      });
      if (res?.ok) {
        setShowForgotModal(false);
        setResetEmail('');
        setResetRecoveryKey('');
        setEraseInput('');
        setPassword('');
        setErrorText('');
      } else {
        setEraseError(res?.error || 'Unable to reset vault.');
      }
    } finally {
      setErasing(false);
    }
  };

  const isLoading = Boolean(status?.loading);
  const dbReady = Boolean(status?.dbConnected);

  return (
    <div className="min-h-screen w-full flex flex-col md:flex-row bg-vault-icePanel">
      {/* Left Glophins Navy Hero Panel */}
      <div className="relative md:w-[43%] bg-gradient-to-b from-vault-navyTop to-vault-navyDeep text-white overflow-hidden flex flex-col px-7 py-6 min-h-[260px] md:min-h-screen shrink-0">
        <VaultXWaveOverlay />
        <div className="relative z-10">
          <GlophinsLogoRow iconClass="w-7 h-7" textClass="text-[19px]" />
        </div>

        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center py-8">
          <VaultXShieldPadlock className="w-28 h-28 md:w-32 md:h-32" darkVariant />
          <h1 className="mt-4 font-display text-3xl md:text-[38px] font-bold tracking-tight text-white">
            VaultX
          </h1>
          <p className="mt-1.5 text-sm md:text-base text-white/90 font-normal">
            Private Password Manager &bull; Web Edition
          </p>
          <p className="mt-6 text-xs text-vault-sidebarSubtext tracking-wider">
            Private &nbsp;&bull;&nbsp; Encrypted &nbsp;&bull;&nbsp; Cross-Platform
          </p>
        </div>
      </div>

      {/* Right Light Ice Login / Create Vault Panel */}
      <div className="flex-1 flex flex-col bg-vault-icePanel">
        <div className="flex-1 flex items-center justify-center px-6 py-8 overflow-y-auto">
          <div className="w-full max-w-[408px] flex flex-col items-center text-center">
            {isLoading ? (
              <div className="space-y-3 py-8">
                <ShieldCheck className="w-12 h-12 text-vault-royalBright mx-auto animate-pulse" />
                <h2 className="font-display text-2xl font-bold text-vault-navyHeading">
                  Connecting VaultX Web…
                </h2>
                <p className="text-sm text-vault-slateBlue">
                  Verifying encrypted database connection
                </p>
              </div>
            ) : !dbReady ? (
              <div
                className="w-full bg-white rounded-[20px] border border-vault-dangerBorder p-6 text-left shadow-card space-y-4"
                data-testid="db-connection-error-card"
              >
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-vault-dangerSurface flex items-center justify-center shrink-0">
                    <Database className="w-5 h-5 text-vault-dangerRed" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-vault-navyHeading">
                      Vault Database Unavailable
                    </h2>
                    <p className="text-xs text-vault-slateBlue">
                      Backend storage service unreachable
                    </p>
                  </div>
                </div>
                <p className="text-xs text-vault-navyHeading bg-vault-dangerSurface/60 rounded-xl p-3 leading-relaxed">
                  {status?.dbError || 'Unable to connect to the VaultX Web database.'}
                </p>
                <VaultXPrimaryButton
                  bright
                  leadingIcon={RefreshCw}
                  onClick={onRetryConnection}
                  className="w-full"
                  testId="retry-db-button"
                >
                  Retry Connection
                </VaultXPrimaryButton>
              </div>
            ) : (
              <>
                {/* Mode Toggle Tabs */}
                <div className="w-full p-1 rounded-2xl bg-vault-surfaceTint border border-vault-borderCard grid grid-cols-2 gap-1 mb-5">
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    data-testid="auth-tab-login"
                    className={`min-h-[42px] rounded-xl text-sm font-semibold transition-all ${
                      mode === 'login'
                        ? 'bg-white text-vault-navyHeading shadow-sm'
                        : 'text-vault-slateBlue hover:text-vault-navyHeading'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('signup')}
                    data-testid="auth-tab-signup"
                    className={`min-h-[42px] rounded-xl text-sm font-semibold transition-all ${
                      mode === 'signup'
                        ? 'bg-white text-vault-navyHeading shadow-sm'
                        : 'text-vault-slateBlue hover:text-vault-navyHeading'
                    }`}
                  >
                    Create Vault
                  </button>
                </div>

                {mode === 'signup' ? (
                  <>
                    <h2 className="font-display text-3xl font-bold text-vault-navyHeading">
                      Create Vault Account
                    </h2>
                    <p className="mt-2 text-sm text-vault-slateBlue leading-relaxed max-w-[330px]">
                      Initialize your private AES-256-GCM encrypted vault on VaultX Web.
                    </p>

                    <div className="mt-3.5 px-3 py-1.5 rounded-full bg-vault-infoBadgeBg text-[11px] font-medium text-vault-royalStart">
                      PBKDF2-HMAC-SHA256 &bull; AES-256-GCM &bull; VAULTX_ENC_V1
                    </div>

                    <form onSubmit={handleSignupSubmit} className="w-full mt-5 space-y-3.5 text-left">
                      <VaultXTextField
                        label="Account Email"
                        type="email"
                        value={email}
                        onChange={(val) => {
                          setEmail(val);
                          if (errorText) setErrorText('');
                        }}
                        placeholder="you@glophins.com"
                        leadingIcon={Mail}
                        autoFocus
                        testId="signup-email-input"
                      />

                      <VaultXTextField
                        label="Display Name (Optional)"
                        value={profileName}
                        onChange={setProfileName}
                        placeholder="e.g. Glophins Admin"
                        leadingIcon={User}
                        testId="signup-name-input"
                      />

                      <VaultXTextField
                        label="Master Password"
                        value={password}
                        onChange={(val) => {
                          setPassword(val);
                          if (errorText) setErrorText('');
                        }}
                        placeholder="Minimum 8 characters"
                        leadingIcon={Lock}
                        isPassword
                        passwordVisible={showPassword}
                        onTogglePasswordVisibility={() => setShowPassword((prev) => !prev)}
                        testId="setup-master-password-input"
                      />
                      {password && <PasswordStrengthBar password={password} />}

                      <VaultXTextField
                        label="Confirm Master Password"
                        value={confirmPassword}
                        onChange={(val) => {
                          setConfirmPassword(val);
                          if (errorText) setErrorText('');
                        }}
                        placeholder="Re-enter Master Password"
                        leadingIcon={Lock}
                        isPassword
                        passwordVisible={showPassword}
                        errorText={errorText}
                        testId="setup-confirm-password-input"
                      />

                      <VaultXTextField
                        label="Password Hint (Optional)"
                        value={hintInput}
                        onChange={setHintInput}
                        placeholder="Private hint shown after unlock"
                        testId="setup-hint-input"
                      />

                      <VaultXPrimaryButton
                        type="submit"
                        disabled={busy}
                        showArrow={!busy}
                        className="w-full mt-2"
                        testId="create-vault-button"
                      >
                        {busy ? 'Generating Encryption Keys…' : 'Create Encrypted Vault'}
                      </VaultXPrimaryButton>
                    </form>
                  </>
                ) : (
                  <>
                    <h2 className="font-display text-3xl font-bold text-vault-navyHeading">
                      Welcome Back!
                    </h2>
                    <p className="mt-2.5 text-[15px] text-vault-slateBlue leading-relaxed max-w-[290px]">
                      Enter your account email and Master Password to unlock VaultX
                    </p>

                    <div className="mt-4 px-3 py-1.5 rounded-full bg-vault-infoBadgeBg text-[11.5px] font-medium text-vault-royalStart">
                      AES-256-GCM Encrypted &bull; Isolated Web Session
                    </div>

                    <form onSubmit={handleLoginSubmit} className="w-full mt-6 space-y-3.5 text-left">
                      <VaultXTextField
                        label="Account Email"
                        type="email"
                        value={email}
                        onChange={(val) => {
                          setEmail(val);
                          if (errorText) setErrorText('');
                        }}
                        placeholder="you@glophins.com"
                        leadingIcon={Mail}
                        autoFocus
                        testId="login-email-input"
                      />

                      <VaultXTextField
                        label="Master Password"
                        value={password}
                        onChange={(val) => {
                          setPassword(val);
                          if (errorText) setErrorText('');
                        }}
                        placeholder="Master Password"
                        leadingIcon={Lock}
                        isPassword
                        passwordVisible={showPassword}
                        onTogglePasswordVisibility={() => setShowPassword((prev) => !prev)}
                        errorText={
                          cooldownSeconds > 0
                            ? `Account temporarily locked. Wait ${cooldownSeconds}s before retrying.`
                            : errorText
                        }
                        testId="master-password-input"
                      />

                      <VaultXPrimaryButton
                        type="submit"
                        disabled={busy || cooldownSeconds > 0}
                        showArrow={!busy}
                        className="w-full mt-2"
                        testId="unlock-vault-button"
                      >
                        {busy
                          ? 'Deriving Key…'
                          : cooldownSeconds > 0
                            ? `Locked (${cooldownSeconds}s)`
                            : 'Unlock Vault'}
                      </VaultXPrimaryButton>
                    </form>

                    <button
                      type="button"
                      onClick={() => {
                        setResetEmail(email.trim());
                        setShowForgotModal(true);
                      }}
                      data-testid="forgot-password-button"
                      className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-vault-royalBright hover:underline px-3 py-2 rounded-lg"
                    >
                      <span>Forgot Password?</span>
                      <Info className="w-4 h-4" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Forgot Password & Recovery-Key Verified Erase Dialog */}
      {showForgotModal && (
        <div
          className="fixed inset-0 z-50 bg-[#061942]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="forgot-password-modal"
          onClick={() => !erasing && setShowForgotModal(false)}
        >
          <div
            className="bg-white rounded-[22px] shadow-modal max-w-md w-full p-6 border border-vault-borderCard text-left space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-vault-surfaceTint flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-vault-dangerRed" />
              </div>
              <h3 className="font-display text-lg font-bold text-vault-navyHeading">
                Master Password Recovery
              </h3>
            </div>

            <p className="text-xs text-vault-slateBlue leading-relaxed">
              VaultX uses zero-knowledge AES-256-GCM encryption. Your Master Password is never stored and cannot be recovered by support. To protect your account on the web, resetting requires the <span className="font-semibold text-vault-navyHeading">Recovery Key</span> displayed when you created the vault (plus typing <span className="font-semibold text-vault-navyHeading">ERASE</span>), or you can import a <span className="font-semibold text-vault-navyHeading">.vaultx</span> backup into a new account.
            </p>

            <form onSubmit={handleEraseSubmit} className="space-y-3 pt-1 border-t border-vault-dividerSoft">
              <VaultXTextField
                label="Account Email"
                type="email"
                value={resetEmail}
                onChange={(v) => {
                  setResetEmail(v);
                  if (eraseError) setEraseError('');
                }}
                placeholder="you@glophins.com"
                leadingIcon={Mail}
                testId="reset-email-input"
              />
              <VaultXTextField
                label="Vault Recovery Key"
                value={resetRecoveryKey}
                onChange={(v) => {
                  setResetRecoveryKey(v);
                  if (eraseError) setEraseError('');
                }}
                placeholder="XXXX-XXXX-XXXX-XXXX-XXXX"
                leadingIcon={KeyRound}
                testId="reset-recovery-key-input"
              />
              <VaultXTextField
                label="Danger Zone: Type ERASE to wipe vault"
                value={eraseInput}
                onChange={(v) => {
                  setEraseInput(v);
                  if (eraseError) setEraseError('');
                }}
                placeholder="Type ERASE"
                errorText={eraseError}
                testId="erase-confirm-input"
              />
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <VaultXOutlinedButton
                  onClick={() => {
                    setShowForgotModal(false);
                    setEraseInput('');
                    setEraseError('');
                  }}
                >
                  Cancel
                </VaultXOutlinedButton>
                <VaultXDangerOutlinedButton
                  type="submit"
                  testId="confirm-erase-button"
                >
                  {erasing ? 'Erasing…' : 'Erase Vault'}
                </VaultXDangerOutlinedButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
