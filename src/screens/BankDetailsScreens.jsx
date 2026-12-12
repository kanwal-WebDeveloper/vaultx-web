import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  Landmark,
  Lock,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { BANK_ACCOUNT_TYPES, maskSensitive } from '../utils/vaultUtils';
import {
  ConfirmDeleteDialog,
  DetailValueRow,
  VaultXCard,
  VaultXDangerOutlinedButton,
  VaultXDropdownField,
  VaultXEmptyState,
  VaultXOutlinedButton,
  VaultXPrimaryButton,
  VaultXScreenHeader,
  VaultXSearchField,
  VaultXTextField,
} from '../components/VaultCommon';

export function BankDetailsListScreen({
  accounts,
  searchQuery,
  onSearchChange,
  onSelectAccount,
  onAddNew,
}) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = accounts.filter(
    (b) =>
      !q ||
      b.bankName.toLowerCase().includes(q) ||
      b.accountHolder.toLowerCase().includes(q) ||
      b.accountType.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-4">
      <VaultXScreenHeader
        title="Bank Details"
        icon={Landmark}
        actions={
          <>
            <VaultXSearchField
              value={searchQuery}
              onChange={onSearchChange}
              placeholder="Search bank accounts..."
              className="w-full sm:w-60"
              testId="banks-search-input"
            />
            <VaultXPrimaryButton
              leadingIcon={Plus}
              onClick={onAddNew}
              testId="add-bank-button"
            >
              Add Bank
            </VaultXPrimaryButton>
          </>
        }
      />

      {filtered.length === 0 ? (
        <VaultXEmptyState
          icon={Landmark}
          title={accounts.length === 0 ? 'No bank accounts stored' : 'No matching bank accounts'}
          subtitle={
            accounts.length === 0
              ? 'Store bank numbers, IBANs, and card details privately in your encrypted vault.'
              : 'Try adjusting your search query.'
          }
          actionLabel={accounts.length === 0 ? 'Add Bank Account' : 'Clear Search'}
          onAction={() => (accounts.length === 0 ? onAddNew() : onSearchChange(''))}
        />
      ) : (
        <VaultXCard className="p-2 divide-y divide-vault-dividerSoft">
          {filtered.map((entry, idx) => {
            const isCard = entry.accountType.toLowerCase().includes('card');
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectAccount(entry)}
                data-testid={`bank-row-${entry.id}`}
                className={`w-full px-3.5 py-3.5 rounded-xl flex items-center gap-3.5 text-left hover:bg-vault-rowHighlight transition-colors ${
                  idx === 0 ? 'bg-vault-rowHighlight' : ''
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-vault-surfaceTint flex items-center justify-center shrink-0">
                  {isCard ? (
                    <CreditCard className="w-5 h-5 text-vault-royalIcon" />
                  ) : (
                    <Landmark className="w-5 h-5 text-vault-royalIcon" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[15px] font-bold text-vault-navyHeading truncate">
                      {entry.bankName}
                    </span>
                    {entry.isFavorite && (
                      <Star className="w-3.5 h-3.5 fill-vault-starGold text-vault-starGold shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-vault-slateBlue truncate">
                    {entry.accountHolder} &bull;{' '}
                    {entry.maskedAccountNumber || maskSensitive(entry.accountNumber)}
                  </div>
                </div>
                <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-vault-surfaceTint text-[11px] font-semibold text-vault-royalStart">
                  {entry.accountType}
                </span>
                <Lock className="w-[18px] h-[18px] text-vault-royalStart shrink-0" />
                <ChevronRight className="w-5 h-5 text-vault-royalStart shrink-0" />
              </button>
            );
          })}
        </VaultXCard>
      )}
    </div>
  );
}

export function BankDetailViewScreen({
  entry,
  onBack,
  onToggleFavorite,
  onCopy,
  onEdit,
  onDelete,
}) {
  const [showAccountNum, setShowAccountNum] = useState(false);
  const [showIban, setShowIban] = useState(false);
  const [showCardNum, setShowCardNum] = useState(false);
  const [showCvv, setShowCvv] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    setShowAccountNum(false);
    setShowIban(false);
    setShowCardNum(false);
    setShowCvv(false);
    setShowDeleteConfirm(false);
  }, [entry?.id]);

  if (!entry) {
    return (
      <VaultXEmptyState
        icon={Landmark}
        title="Bank record not found"
        subtitle="This bank record may have been deleted."
        actionLabel="Go Back"
        onAction={onBack}
      />
    );
  }

  const formattedCard = (entry.cardNumber || '').replace(/(.{4})/g, '$1 ').trim();

  return (
    <div className="space-y-4 max-w-3xl">
      <button
        type="button"
        onClick={onBack}
        data-testid="bank-details-back"
        className="inline-flex items-center gap-2 text-sm font-semibold text-vault-royalStart hover:underline px-2 py-1.5 rounded-lg"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </button>

      <VaultXCard className="p-6 sm:p-7">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-vault-surfaceTint flex items-center justify-center shrink-0">
            <Landmark className="w-7 h-7 text-vault-royalIcon" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-2xl font-bold text-vault-navyHeading truncate">
              {entry.bankName}
            </h2>
            <p className="text-sm text-vault-slateBlue truncate">
              {entry.accountType} &bull; {entry.accountHolder}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleFavorite(entry.id)}
            data-testid="bank-favorite-button"
            aria-label="Toggle favorite"
            className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-vault-surfaceTint transition-colors"
          >
            <Star
              className={`w-6 h-6 ${
                entry.isFavorite
                  ? 'fill-vault-starGold text-vault-starGold'
                  : 'text-vault-slateBlue'
              }`}
            />
          </button>
        </div>

        <div className="mt-6 rounded-2xl border border-vault-borderCard bg-white p-5">
          <h3 className="font-display text-lg font-bold text-vault-navyHeading pb-3 border-b border-vault-dividerSoft">
            Financial Details
          </h3>
          <DetailValueRow
            label="Account Holder:"
            value={entry.accountHolder}
            onCopy={() => onCopy('Account Holder', entry.accountHolder)}
          />
          <DetailValueRow
            label="Account Number:"
            value={showAccountNum ? entry.accountNumber : maskSensitive(entry.accountNumber)}
            isMaskedSecret
            secretVisible={showAccountNum}
            onToggleSecret={() => setShowAccountNum((p) => !p)}
            onCopy={() => onCopy('Account Number', entry.accountNumber)}
            toggleTestId="toggle-bank-account-button"
            copyTestId="copy-bank-account-button"
          />
          {entry.ibanOrRouting && (
            <DetailValueRow
              label="IBAN / Routing:"
              value={showIban ? entry.ibanOrRouting : maskSensitive(entry.ibanOrRouting)}
              isMaskedSecret
              secretVisible={showIban}
              onToggleSecret={() => setShowIban((p) => !p)}
              onCopy={() => onCopy('IBAN / Routing', entry.ibanOrRouting)}
            />
          )}
          {entry.cardNumber && (
            <DetailValueRow
              label="Card Number:"
              value={showCardNum ? formattedCard : maskSensitive(entry.cardNumber)}
              isMaskedSecret
              secretVisible={showCardNum}
              onToggleSecret={() => setShowCardNum((p) => !p)}
              onCopy={() => onCopy('Card Number', entry.cardNumber)}
            />
          )}
          {entry.cardExpiry && (
            <DetailValueRow
              label="Expiry Date:"
              value={entry.cardExpiry}
              onCopy={() => onCopy('Expiry', entry.cardExpiry)}
            />
          )}
          {entry.cvvOrPin && (
            <DetailValueRow
              label="CVV / PIN:"
              value={showCvv ? entry.cvvOrPin : '••••'}
              isMaskedSecret
              secretVisible={showCvv}
              onToggleSecret={() => setShowCvv((p) => !p)}
              onCopy={() => onCopy('CVV / PIN', entry.cvvOrPin)}
            />
          )}
          {entry.branch && <DetailValueRow label="Branch:" value={entry.branch} />}
          {entry.notes && (
            <DetailValueRow
              label="Notes:"
              value={entry.notes}
              onCopy={() => onCopy('Notes', entry.notes)}
            />
          )}
        </div>

        <div className="mt-6 flex items-center justify-center gap-3.5">
          <VaultXOutlinedButton
            leadingIcon={Edit3}
            onClick={() => onEdit(entry.id)}
            className="min-w-[136px]"
            testId="edit-bank-button"
          >
            Edit
          </VaultXOutlinedButton>
          <VaultXDangerOutlinedButton
            leadingIcon={Trash2}
            onClick={() => setShowDeleteConfirm(true)}
            className="min-w-[136px]"
            testId="delete-bank-button"
          >
            Delete
          </VaultXDangerOutlinedButton>
        </div>
      </VaultXCard>

      {showDeleteConfirm && (
        <ConfirmDeleteDialog
          itemTitle={entry.bankName}
          onConfirm={() => {
            setShowDeleteConfirm(false);
            onDelete(entry.id);
          }}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      )}
    </div>
  );
}

export function BankFormScreen({ existing, onSave, onCancel }) {
  const isEdit = Boolean(existing);
  const [bankName, setBankName] = useState(existing?.bankName || '');
  const [accountHolder, setAccountHolder] = useState(existing?.accountHolder || '');
  const [accountType, setAccountType] = useState(existing?.accountType || 'Business');
  const [accountNumber, setAccountNumber] = useState(existing?.accountNumber || '');
  const [showAccNum, setShowAccNum] = useState(false);
  const [ibanOrRouting, setIbanOrRouting] = useState(existing?.ibanOrRouting || '');
  const [cardNumber, setCardNumber] = useState(existing?.cardNumber || '');
  const [cardExpiry, setCardExpiry] = useState(existing?.cardExpiry || '');
  const [cvvOrPin, setCvvOrPin] = useState(existing?.cvvOrPin || '');
  const [showCvv, setShowCvv] = useState(false);
  const [branch, setBranch] = useState(existing?.branch || '');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [errors, setErrors] = useState({});

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!bankName.trim()) nextErrors.bankName = 'Bank name is required.';
    if (!accountNumber.trim()) nextErrors.accountNumber = 'Account number is required.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      id: existing?.id || null,
      bankName: bankName.trim(),
      accountHolder: accountHolder.trim() || 'Account Holder',
      accountType,
      accountNumber: accountNumber.trim(),
      ibanOrRouting: ibanOrRouting.trim(),
      cardNumber: cardNumber.trim(),
      cardExpiry: cardExpiry.trim(),
      cvvOrPin: cvvOrPin.trim(),
      branch: branch.trim(),
      notes: notes.trim(),
      isFavorite: existing?.isFavorite || false,
    });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <VaultXScreenHeader
        title={isEdit ? 'Edit Bank Details' : 'Add Bank Details'}
        icon={Landmark}
      />

      <VaultXCard className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <VaultXTextField
            label="Bank / Institution Name"
            value={bankName}
            onChange={(val) => {
              setBankName(val);
              if (errors.bankName) setErrors((p) => ({ ...p, bankName: '' }));
            }}
            placeholder="e.g. First National Bank"
            errorText={errors.bankName}
            testId="bank-form-name-input"
          />
          <VaultXTextField
            label="Account Holder"
            value={accountHolder}
            onChange={setAccountHolder}
            placeholder="e.g. Glophins LLC"
          />
          <VaultXDropdownField
            label="Account Type"
            value={accountType}
            options={BANK_ACCOUNT_TYPES}
            onSelect={setAccountType}
          />
          <VaultXTextField
            label="Account Number"
            value={accountNumber}
            onChange={(val) => {
              setAccountNumber(val);
              if (errors.accountNumber) setErrors((p) => ({ ...p, accountNumber: '' }));
            }}
            placeholder="Enter account number"
            isPassword
            passwordVisible={showAccNum}
            onTogglePasswordVisibility={() => setShowAccNum((p) => !p)}
            errorText={errors.accountNumber}
            testId="bank-form-number-input"
          />
          <VaultXTextField
            label="IBAN / Routing Number"
            value={ibanOrRouting}
            onChange={setIbanOrRouting}
            placeholder="Optional routing or IBAN"
          />
          <VaultXTextField
            label="Card Number (Optional)"
            value={cardNumber}
            onChange={setCardNumber}
            placeholder="16-digit card number"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <VaultXTextField
              label="Expiry (MM/YY)"
              value={cardExpiry}
              onChange={setCardExpiry}
              placeholder="09/29"
            />
            <VaultXTextField
              label="CVV / PIN"
              value={cvvOrPin}
              onChange={setCvvOrPin}
              placeholder="•••"
              isPassword
              passwordVisible={showCvv}
              onTogglePasswordVisibility={() => setShowCvv((p) => !p)}
            />
          </div>
          <VaultXTextField
            label="Branch (Optional)"
            value={branch}
            onChange={setBranch}
            placeholder="e.g. Downtown Branch"
          />
          <VaultXTextField
            label="Notes (Optional)"
            value={notes}
            onChange={setNotes}
            placeholder="Additional instructions or reference"
            multiline
            rows={2}
          />
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <VaultXPrimaryButton type="submit" showArrow className="flex-1 min-w-[180px]" testId="bank-form-save-button">
              {isEdit ? 'Update Bank Details' : 'Save Bank Details'}
            </VaultXPrimaryButton>
            <VaultXOutlinedButton onClick={onCancel}>Cancel</VaultXOutlinedButton>
          </div>
        </form>
      </VaultXCard>
    </div>
  );
}
