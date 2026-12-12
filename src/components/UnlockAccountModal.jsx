import React, { useEffect, useState } from 'react';
import { Lock, X } from 'lucide-react';
import { VaultXShieldPadlock } from './BrandingMarks';
import { VaultXPrimaryButton, VaultXTextField } from './VaultCommon';

/**
 * Double Lock Individual Account Unlock modal overlay.
 * Verifies the Master Password cryptographically on the web backend before decrypting any record.
 */
export function UnlockAccountModal({ request, onVerifyUnlock, onDismiss }) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    setPassword('');
    setShowPassword(false);
    setErrorText('');
    setVerifying(false);
  }, [request?.recordKey]);

  if (!request) return null;

  const isGeneric = Boolean(request.fromDashboard);
  const title = isGeneric ? 'Unlock Account' : 'Unlock This Account';
  const subtitle = isGeneric
    ? 'Enter your master password to view this account details'
    : `Enter your master password to view ${request.recordTitle} details`;
  const buttonLabel = verifying
    ? 'Verifying…'
    : isGeneric
      ? 'Verify & Unlock'
      : 'Unlock Account';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      setErrorText('Enter your Master Password to unlock this record.');
      return;
    }
    setVerifying(true);
    setErrorText('');
    try {
      const result = await onVerifyUnlock(request, password);
      if (!result?.ok) {
        setErrorText(result?.error || 'Incorrect Master Password.');
      } else {
        setPassword('');
      }
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#061942]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      data-testid="unlock-account-modal"
      onClick={() => {
        if (!verifying) onDismiss();
      }}
    >
      <div
        className="relative bg-white rounded-[22px] shadow-modal w-full max-w-[420px] p-7 sm:p-8 border border-vault-borderCard"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDismiss}
          disabled={verifying}
          aria-label="Close unlock modal"
          data-testid="unlock-modal-close"
          className="w-10 h-10 rounded-full flex items-center justify-center text-vault-navyHeading hover:bg-vault-surfaceTint absolute top-3 right-3 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <form onSubmit={handleSubmit} className="flex flex-col items-center text-center">
          <VaultXShieldPadlock className="w-20 h-20" darkVariant={false} />
          <h2 className="mt-4 font-display text-2xl font-bold text-vault-navyHeading">{title}</h2>
          <p className="mt-2 text-sm text-vault-slateBlue max-w-xs leading-relaxed">{subtitle}</p>

          <div className="w-full mt-5 text-left">
            <VaultXTextField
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
              errorText={errorText}
              autoFocus
              testId="unlock-modal-password-input"
            />
          </div>

          <VaultXPrimaryButton
            type="submit"
            disabled={verifying}
            showArrow={!verifying}
            className="w-full mt-4"
            testId="unlock-modal-submit-button"
          >
            {buttonLabel}
          </VaultXPrimaryButton>

          <p className="mt-3 text-[11px] text-vault-slateBlue/85 bg-vault-infoBadgeBg px-3 py-1.5 rounded-lg">
            Double Lock Protection &bull; Record decrypts in memory only while open
          </p>
        </form>
      </div>
    </div>
  );
}
