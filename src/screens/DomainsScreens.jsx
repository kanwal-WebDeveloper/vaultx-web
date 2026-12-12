import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Edit3,
  Globe,
  Lock,
  Plus,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { generateStrongPassword, safeExternalHref } from '../utils/vaultUtils';
import {
  ConfirmDeleteDialog,
  DetailValueRow,
  PasswordStrengthBar,
  VaultXCard,
  VaultXDangerOutlinedButton,
  VaultXEmptyState,
  VaultXOutlinedButton,
  VaultXPrimaryButton,
  VaultXScreenHeader,
  VaultXSearchField,
  VaultXTextField,
} from '../components/VaultCommon';

/**
 * Domain & Hosting screens (List, Detail, Form) for VaultX Web Edition.
 */
export function DomainsListScreen({
  domains,
  searchQuery,
  onSearchChange,
  onSelectDomain,
  onAddNew,
}) {
  const q = searchQuery.trim().toLowerCase();
  const filtered = domains.filter(
    (d) =>
      !q ||
      d.domainName.toLowerCase().includes(q) ||
      d.registrar.toLowerCase().includes(q) ||
      d.hostingProvider.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-4">
      <VaultXScreenHeader
        title="Domain & Hosting"
        icon={Globe}
        actions={
          <>
            <VaultXSearchField
              value={searchQuery}
              onChange={onSearchChange}
              placeholder="Search domains..."
              className="w-full sm:w-60"
              testId="domains-search-input"
            />
            <VaultXPrimaryButton
              leadingIcon={Plus}
              onClick={onAddNew}
              testId="add-domain-button"
            >
              Add Domain
            </VaultXPrimaryButton>
          </>
        }
      />

      {filtered.length === 0 ? (
        <VaultXEmptyState
          icon={Globe}
          title={domains.length === 0 ? 'No domains saved' : 'No matching domains'}
          subtitle={
            domains.length === 0
              ? 'Keep registrar logins, DNS nameservers, and hosting panels organized.'
              : 'Try adjusting your search query.'
          }
          actionLabel={domains.length === 0 ? 'Add Domain' : 'Clear Search'}
          onAction={() => (domains.length === 0 ? onAddNew() : onSearchChange(''))}
        />
      ) : (
        <VaultXCard className="p-2 divide-y divide-vault-dividerSoft">
          {filtered.map((entry, idx) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onSelectDomain(entry)}
              data-testid={`domain-row-${entry.id}`}
              className={`w-full px-3.5 py-3.5 rounded-xl flex items-center gap-3.5 text-left hover:bg-vault-rowHighlight transition-colors ${
                idx === 0 ? 'bg-vault-rowHighlight' : ''
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-vault-surfaceTint flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5 text-vault-royalIcon" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[15px] font-bold text-vault-navyHeading truncate">
                    {entry.domainName}
                  </span>
                  {entry.isFavorite && (
                    <Star className="w-3.5 h-3.5 fill-vault-starGold text-vault-starGold shrink-0" />
                  )}
                </div>
                <div className="text-xs text-vault-slateBlue truncate">
                  {entry.registrar}
                  {entry.hostingProvider ? ` • Host: ${entry.hostingProvider}` : ''}
                </div>
              </div>
              {entry.renewalDate && (
                <span className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-vault-surfaceTint text-[11px] font-semibold text-vault-royalStart">
                  Renews {entry.renewalDate}
                </span>
              )}
              <Lock className="w-[18px] h-[18px] text-vault-royalStart shrink-0" />
              <ChevronRight className="w-5 h-5 text-vault-royalStart shrink-0" />
            </button>
          ))}
        </VaultXCard>
      )}
    </div>
  );
}

export function DomainDetailViewScreen({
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
        icon={Globe}
        title="Domain record not found"
        subtitle="This record may have been removed."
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
        data-testid="domain-details-back"
        className="inline-flex items-center gap-2 text-sm font-semibold text-vault-royalStart hover:underline px-2 py-1.5 rounded-lg"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back</span>
      </button>

      <VaultXCard className="p-6 sm:p-7">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-vault-surfaceTint flex items-center justify-center shrink-0">
            <Globe className="w-7 h-7 text-vault-royalIcon" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-2xl font-bold text-vault-navyHeading truncate">
              {entry.domainName}
            </h2>
            <p className="text-sm text-vault-slateBlue truncate">
              {entry.registrar}
              {entry.hostingProvider ? ` • ${entry.hostingProvider}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleFavorite(entry.id)}
            data-testid="domain-favorite-button"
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
            Hosting &amp; DNS Credentials
          </h3>
          <DetailValueRow
            label="Registrar:"
            value={entry.registrar}
            onCopy={() => onCopy('Registrar', entry.registrar)}
          />
          <DetailValueRow
            label="Hosting Provider:"
            value={entry.hostingProvider}
            onCopy={() => onCopy('Hosting Provider', entry.hostingProvider)}
          />
          {entry.panelUrl && (
            <DetailValueRow
              label="Control Panel URL:"
              value={entry.panelUrl}
              onCopy={() => onCopy('Panel URL', entry.panelUrl)}
            />
          )}
          <DetailValueRow
            label="Username / Email:"
            value={entry.username}
            onCopy={() => onCopy('Username / Email', entry.username)}
          />
          <DetailValueRow
            label="Password:"
            value={passwordVisible ? entry.password : '••••••••••••'}
            isMaskedSecret
            secretVisible={passwordVisible}
            onToggleSecret={() => setPasswordVisible((p) => !p)}
            onCopy={() => onCopy('Password', entry.password)}
            toggleTestId="toggle-domain-password-button"
            copyTestId="copy-domain-password-button"
          />
          {entry.nameservers && (
            <DetailValueRow
              label="Nameservers:"
              value={entry.nameservers}
              onCopy={() => onCopy('Nameservers', entry.nameservers)}
            />
          )}
          {entry.renewalDate && (
            <DetailValueRow label="Renewal Date:" value={entry.renewalDate} />
          )}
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
            testId="edit-domain-button"
          >
            Edit
          </VaultXOutlinedButton>
          <VaultXDangerOutlinedButton
            leadingIcon={Trash2}
            onClick={() => setShowDeleteConfirm(true)}
            className="min-w-[136px]"
            testId="delete-domain-button"
          >
            Delete
          </VaultXDangerOutlinedButton>
        </div>
      </VaultXCard>

      {showDeleteConfirm && (
        <ConfirmDeleteDialog
          itemTitle={entry.domainName}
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

export function DomainFormScreen({ existing, onSave, onCancel }) {
  const isEdit = Boolean(existing);
  const [domainName, setDomainName] = useState(existing?.domainName || '');
  const [registrar, setRegistrar] = useState(existing?.registrar || '');
  const [hostingProvider, setHostingProvider] = useState(existing?.hostingProvider || '');
  const [panelUrl, setPanelUrl] = useState(existing?.panelUrl || '');
  const [username, setUsername] = useState(existing?.username || '');
  const [password, setPassword] = useState(existing?.password || '');
  const [showPassword, setShowPassword] = useState(false);
  const [nameservers, setNameservers] = useState(existing?.nameservers || '');
  const [renewalDate, setRenewalDate] = useState(existing?.renewalDate || '');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [domainErr, setDomainErr] = useState('');
  const [panelUrlErr, setPanelUrlErr] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!domainName.trim()) {
      setDomainErr('Domain name is required.');
      return;
    }
    const trimmedPanel = panelUrl.trim();
    if (trimmedPanel && !safeExternalHref(trimmedPanel)) {
      setPanelUrlErr('Control panel URL must start with http:// or https://.');
      return;
    }
    onSave({
      id: existing?.id || null,
      domainName: domainName.trim().toLowerCase(),
      registrar: registrar.trim() || 'Unknown Registrar',
      hostingProvider: hostingProvider.trim(),
      panelUrl: trimmedPanel,
      username: username.trim(),
      password,
      nameservers: nameservers.trim(),
      renewalDate: renewalDate.trim(),
      notes: notes.trim(),
      isFavorite: existing?.isFavorite || false,
    });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <VaultXScreenHeader
        title={isEdit ? 'Edit Domain & Hosting' : 'Add Domain & Hosting'}
        icon={Globe}
      />

      <VaultXCard className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <VaultXTextField
            label="Domain Name"
            value={domainName}
            onChange={(val) => {
              setDomainName(val);
              if (domainErr) setDomainErr('');
            }}
            placeholder="e.g. glophins.example"
            errorText={domainErr}
            testId="domain-form-name-input"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <VaultXTextField
              label="Registrar"
              value={registrar}
              onChange={setRegistrar}
              placeholder="e.g. Cloudflare"
              testId="domain-form-registrar-input"
            />
            <VaultXTextField
              label="Hosting Provider"
              value={hostingProvider}
              onChange={setHostingProvider}
              placeholder="e.g. DigitalOcean"
              testId="domain-form-hosting-input"
            />
          </div>
          <VaultXTextField
            label="Control Panel URL"
            value={panelUrl}
            onChange={(val) => {
              setPanelUrl(val);
              if (panelUrlErr) setPanelUrlErr('');
            }}
            placeholder="https://dash.cloudflare.com"
            errorText={panelUrlErr}
          />
          <VaultXTextField
            label="Username / Email"
            value={username}
            onChange={setUsername}
            placeholder="admin@glophins.example"
            testId="domain-form-username-input"
          />
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[13px] font-semibold text-vault-navyHeading">
                Panel Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setPassword(generateStrongPassword(16));
                  setShowPassword(true);
                }}
                data-testid="domain-form-generate-button"
                className="inline-flex items-center gap-1 text-xs font-semibold text-vault-royalBright hover:underline px-2 py-1 rounded"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate</span>
              </button>
            </div>
            <VaultXTextField
              value={password}
              onChange={setPassword}
              placeholder="Enter password"
              isPassword
              passwordVisible={showPassword}
              onTogglePasswordVisibility={() => setShowPassword((p) => !p)}
              testId="domain-form-password-input"
            />
            {password && <PasswordStrengthBar password={password} />}
          </div>
          <VaultXTextField
            label="Nameservers (Optional)"
            value={nameservers}
            onChange={setNameservers}
            placeholder="ns1.example.com, ns2.example.com"
          />
          <VaultXTextField
            label="Renewal Date (Optional)"
            value={renewalDate}
            onChange={setRenewalDate}
            placeholder="YYYY-MM-DD"
          />
          <VaultXTextField
            label="Notes (Optional)"
            value={notes}
            onChange={setNotes}
            placeholder="DNS records, FTP port, SSL renewal notes"
            multiline
            rows={2}
          />
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <VaultXPrimaryButton type="submit" showArrow className="flex-1 min-w-[180px]" testId="domain-form-save-button">
              {isEdit ? 'Update Domain' : 'Save Domain'}
            </VaultXPrimaryButton>
            <VaultXOutlinedButton onClick={onCancel}>Cancel</VaultXOutlinedButton>
          </div>
        </form>
      </VaultXCard>
    </div>
  );
}
