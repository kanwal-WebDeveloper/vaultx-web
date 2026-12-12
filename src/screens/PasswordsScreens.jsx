import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Circle,
  Edit3,
  KeyRound,
  LayoutGrid,
  Lock,
  Plus,
  ShieldPlus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  PASSWORD_CATEGORIES,
  evaluatePasswordStrength,
  extractDomainFromUrl,
  generateStrongPassword,
} from '../utils/vaultUtils';
import { ServiceBrandBadge, VaultXUploadShield } from '../components/BrandingMarks';
import {
  ConfirmDeleteDialog,
  DetailValueRow,
  PasswordStrengthBar,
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

export function AllPasswordsScreen({
  passwords,
  searchQuery,
  selectedCategory,
  onSearchChange,
  onCategoryChange,
  onSelectPassword,
  onAddNew,
}) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = passwords.filter((item) => {
    const matchesCat =
      selectedCategory === 'All' ||
      item.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesQuery =
      !q ||
      item.siteName.toLowerCase().includes(q) ||
      item.domain.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div className="space-y-4">
      <VaultXScreenHeader
        title="All Passwords"
        icon={LayoutGrid}
        actions={
          <>
            <VaultXSearchField
              value={searchQuery}
              onChange={onSearchChange}
              placeholder="Search accounts..."
              className="w-full sm:w-60"
              testId="passwords-search-input"
            />
            <VaultXPrimaryButton
              leadingIcon={Plus}
              onClick={onAddNew}
              testId="add-password-button"
            >
              Add New
            </VaultXPrimaryButton>
          </>
        }
      />

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {['All', ...PASSWORD_CATEGORIES].map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`px-3.5 py-1.5 rounded-[10px] text-xs font-semibold border whitespace-nowrap transition-colors ${
                active
                  ? 'bg-vault-subNavActive text-vault-royalStart border-vault-royalBright/40'
                  : 'bg-white text-vault-slateBlue border-vault-borderCard hover:bg-vault-rowHighlight'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <VaultXEmptyState
          icon={KeyRound}
          title={passwords.length === 0 ? 'No passwords stored' : 'No matching accounts'}
          subtitle={
            passwords.length === 0
              ? 'Save your first website, email, or social login.'
              : 'Try clearing your search or category filter.'
          }
          actionLabel={passwords.length === 0 ? 'Add New Password' : 'Reset Filters'}
          onAction={() => {
            if (passwords.length === 0) {
              onAddNew();
            } else {
              onSearchChange('');
              onCategoryChange('All');
            }
          }}
        />
      ) : (
        <VaultXCard className="p-2 divide-y divide-vault-dividerSoft">
          {filtered.map((entry, idx) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelectPassword(entry)}
              data-testid={`password-row-${entry.id}`}
              className={`w-full px-3.5 py-3.5 rounded-xl flex items-center gap-3.5 text-left hover:bg-vault-rowHighlight transition-colors ${
                idx === 0 ? 'bg-vault-rowHighlight' : ''
              }`}
            >
              <ServiceBrandBadge name={entry.siteName} sizeClass="w-10 h-10" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[15px] font-bold text-vault-navyHeading truncate">
                    {entry.siteName}
                  </span>
                  {entry.isFavorite && (
                    <Star className="w-3.5 h-3.5 fill-vault-starGold text-vault-starGold shrink-0" />
                  )}
                </div>
                <div className="text-xs text-vault-slateBlue truncate">{entry.domain}</div>
              </div>
              <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-vault-surfaceTint text-[11px] font-semibold text-vault-royalStart">
                {entry.category}
              </span>
              <Lock className="w-[18px] h-[18px] text-vault-royalStart shrink-0" />
              <ChevronRight className="w-5 h-5 text-vault-royalStart shrink-0" />
            </button>
          ))}
        </VaultXCard>
      )}
    </div>
  );
}

export function PasswordDetailsScreen({
  entry,
  onBack,
  onToggleFavorite,
  onCopy,
  onEdit,
  onDelete,
}) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    setPasswordVisible(false);
    setShowDeleteConfirm(false);
  }, [entry?.id]);

  if (!entry) {
    return (
      <VaultXEmptyState
        icon={KeyRound}
        title="Account not found"
        subtitle="This password record may have been removed."
        actionLabel="Go Back"
        onAction={onBack}
      />
    );
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <button
        type="button"
        onClick={onBack}
        data-testid="password-details-back"
        className="inline-flex items-center gap-2 text-sm font-semibold text-vault-royalStart hover:underline px-2 py-1.5 rounded-lg"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </button>

      <VaultXCard className="p-6 sm:p-7">
        <div className="flex items-center gap-4">
          <ServiceBrandBadge name={entry.siteName} sizeClass="w-14 h-14" textClass="text-xl" />
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-2xl font-bold text-vault-navyHeading truncate">
              {entry.siteName}
            </h2>
            <p className="text-sm text-vault-slateBlue truncate">{entry.domain}</p>
          </div>
          <button
            type="button"
            onClick={() => onToggleFavorite(entry.id)}
            data-testid="password-favorite-button"
            aria-label="Toggle favorite"
            aria-pressed={Boolean(entry.isFavorite)}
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
            Account Details
          </h3>
          <DetailValueRow
            label="Username / Email:"
            value={entry.username}
            onCopy={() => onCopy('Username / Email', entry.username)}
            copyTestId="copy-username-button"
          />
          <DetailValueRow
            label="Password:"
            value={passwordVisible ? entry.password : '••••••••••••'}
            isMaskedSecret
            secretVisible={passwordVisible}
            onToggleSecret={() => setPasswordVisible((prev) => !prev)}
            onCopy={() => onCopy('Password', entry.password)}
            copyTestId="copy-password-button"
            toggleTestId="toggle-password-detail-button"
          />
          <DetailValueRow
            label="Website:"
            value={entry.url}
            onCopy={() => onCopy('Website URL', entry.url)}
            copyTestId="copy-website-button"
          />
          <DetailValueRow label="Category:" value={entry.category} />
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
            testId="edit-password-button"
          >
            Edit
          </VaultXOutlinedButton>
          <VaultXDangerOutlinedButton
            leadingIcon={Trash2}
            onClick={() => setShowDeleteConfirm(true)}
            className="min-w-[136px]"
            testId="delete-password-button"
          >
            Delete
          </VaultXDangerOutlinedButton>
        </div>
      </VaultXCard>

      {showDeleteConfirm && (
        <ConfirmDeleteDialog
          itemTitle={entry.siteName}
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

export function PasswordFormScreen({
  existing,
  strongPasswordEnabled,
  onSave,
  onCancel,
}) {
  const isEdit = Boolean(existing);
  const [siteName, setSiteName] = useState(existing?.siteName || '');
  const [url, setUrl] = useState(existing?.url || '');
  const [username, setUsername] = useState(existing?.username || '');
  const [password, setPassword] = useState(existing?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [category, setCategory] = useState(existing?.category || '');
  const [notes, setNotes] = useState(existing?.notes || '');

  const [errors, setErrors] = useState({});
  const strength = evaluatePasswordStrength(password);

  const handleGenerate = () => {
    const generated = generateStrongPassword(16);
    setPassword(generated);
    setShowPassword(true);
    setErrors((prev) => ({ ...prev, password: '' }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!siteName.trim()) nextErrors.siteName = 'Website name is required.';
    if (!username.trim()) nextErrors.username = 'Username or email is required.';
    if (!password) {
      nextErrors.password = 'Password is required.';
    } else if (strongPasswordEnabled && strength.score < 0.6) {
      nextErrors.password = 'Use a stronger password or click Generate.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const trimmedSite = siteName.trim();
    const normalizedUrl = url.trim()
      ? url.trim()
      : `https://${extractDomainFromUrl('', trimmedSite)}`;

    onSave({
      id: existing?.id || null,
      siteName: trimmedSite,
      domain: extractDomainFromUrl(normalizedUrl, trimmedSite),
      url: normalizedUrl,
      username: username.trim(),
      password,
      category: category || 'Website',
      notes: notes.trim(),
      isFavorite: existing?.isFavorite || false,
    });
  };

  const rules = [
    { label: 'At least 10 characters', met: strength.hasLength },
    { label: 'Uppercase letter (A-Z)', met: strength.hasUpper },
    { label: 'Includes a number (0-9)', met: strength.hasDigit },
    { label: 'Includes a symbol (!@#$)', met: strength.hasSymbol },
  ];

  return (
    <div className="space-y-5">
      <VaultXScreenHeader
        title={isEdit ? 'Edit Password' : 'Add New Password'}
        icon={ShieldPlus}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-4">
          <VaultXTextField
            label="Website Name"
            value={siteName}
            onChange={(val) => {
              setSiteName(val);
              if (errors.siteName) setErrors((p) => ({ ...p, siteName: '' }));
            }}
            placeholder="e.g. Google"
            errorText={errors.siteName}
            testId="form-site-name-input"
          />

          <VaultXTextField
            label="Website URL"
            value={url}
            onChange={setUrl}
            placeholder="https://example.com"
            testId="form-site-url-input"
          />

          <VaultXTextField
            label="Username / Email"
            value={username}
            onChange={(val) => {
              setUsername(val);
              if (errors.username) setErrors((p) => ({ ...p, username: '' }));
            }}
            placeholder="Enter username"
            errorText={errors.username}
            testId="form-username-input"
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-semibold text-vault-navyHeading">
                Password
              </label>
              <button
                type="button"
                onClick={handleGenerate}
                data-testid="form-generate-password-button"
                className="inline-flex items-center gap-1 text-xs font-semibold text-vault-royalBright hover:underline px-2 py-1 rounded"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>
            </div>
            <VaultXTextField
              value={password}
              onChange={(val) => {
                setPassword(val);
                if (errors.password) setErrors((p) => ({ ...p, password: '' }));
              }}
              placeholder="Enter password"
              isPassword
              passwordVisible={showPassword}
              onTogglePasswordVisibility={() => setShowPassword((prev) => !prev)}
              errorText={errors.password}
              testId="form-password-input"
            />
            {password && <PasswordStrengthBar password={password} />}
          </div>

          <VaultXDropdownField
            label="Category"
            value={category}
            options={PASSWORD_CATEGORIES}
            onSelect={setCategory}
            placeholder="Select Category"
            testId="form-category-dropdown"
          />

          <VaultXTextField
            label="Notes (Optional)"
            value={notes}
            onChange={setNotes}
            placeholder="Add recovery hints or internal notes"
            multiline
            rows={2}
            testId="form-notes-input"
          />

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <VaultXPrimaryButton
              type="submit"
              showArrow
              className="flex-1 min-w-[190px]"
              testId="form-save-password-button"
            >
              {isEdit ? 'Update Password' : 'Save Password'}
            </VaultXPrimaryButton>
            <VaultXOutlinedButton onClick={onCancel} testId="form-cancel-button">
              Cancel
            </VaultXOutlinedButton>
          </div>
        </form>

        <div className="lg:col-span-5 rounded-[18px] bg-vault-surfaceTint border border-vault-borderCard px-6 py-7 flex flex-col items-center text-center">
          <VaultXUploadShield className="w-[76px] h-[76px]" />
          <h3 className="mt-4 font-display text-xl font-bold text-vault-navyHeading leading-snug">
            Use a Strong
            <br />
            Password
          </h3>
          <p className="mt-1.5 text-sm text-vault-royalIcon leading-snug">
            Keep your account
            <br />
            more secure.
          </p>

          <div className="w-full mt-5 space-y-2 text-left">
            {rules.map((rule) => (
              <div key={rule.label} className="flex items-center gap-2 text-xs">
                {rule.met ? (
                  <CheckCircle2 className="w-4 h-4 text-vault-successGreen shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-vault-slateBlue/50 shrink-0" />
                )}
                <span
                  className={
                    rule.met
                      ? 'text-vault-navyHeading font-medium'
                      : 'text-vault-slateBlue'
                  }
                >
                  {rule.label}
                </span>
              </div>
            ))}
          </div>

          <VaultXOutlinedButton
            leadingIcon={Sparkles}
            onClick={handleGenerate}
            className="w-full mt-5"
          >
            Generate Strong Password
          </VaultXOutlinedButton>
        </div>
      </div>
    </div>
  );
}
