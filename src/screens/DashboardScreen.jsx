import React from 'react';
import {
  ArrowRight,
  Copy,
  FileText,
  Globe,
  Home,
  KeyRound,
  Landmark,
  Lock,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  ServiceBrandBadge,
  VaultXShieldPadlock,
  VaultXWaveOverlay,
} from '../components/BrandingMarks';
import { VaultXCard, VaultXEmptyState, VaultXScreenHeader } from '../components/VaultCommon';
import { formatLastAccess } from '../utils/vaultUtils';

/**
 * VaultX Web Dashboard with live encrypted counts, Recent Accounts, Dark Navy security card,
 * and one-time Recovery Key banner right after initial account creation.
 */
export function DashboardScreen({
  counts,
  recentAccounts,
  settings,
  lastAccessEpochMs,
  newRecoveryCode = '',
  onCopyRecoveryCode,
  onDismissRecoveryCode,
  onNavigate,
  onAccountClick,
  onAddPassword,
  onProfileClick,
}) {
  const lastAccessLabel = formatLastAccess(lastAccessEpochMs);

  const metrics = [
    {
      id: 'passwords',
      count: counts.passwords ?? 0,
      label: 'Passwords',
      icon: KeyRound,
      iconClass: 'text-vault-royalBright -rotate-45',
      testId: 'metric-card-passwords',
    },
    {
      id: 'banks',
      count: counts.banks ?? 0,
      label: 'Bank Details',
      icon: Landmark,
      iconClass: 'text-vault-royalStart',
      testId: 'metric-card-banks',
    },
    {
      id: 'domains',
      count: counts.domains ?? 0,
      label: 'Domains',
      icon: Globe,
      iconClass: 'text-vault-royalMid',
      testId: 'metric-card-domains',
    },
    {
      id: 'notes',
      count: counts.notes ?? 0,
      label: 'Notes',
      icon: FileText,
      iconClass: 'text-vault-royalIcon',
      testId: 'metric-card-notes',
    },
  ];

  return (
    <div className="space-y-5">
      <VaultXScreenHeader
        title="Dashboard"
        icon={Home}
        subtitle={`Last Access: ${lastAccessLabel}`}
        actions={
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-vault-navyHeading">
              <Lock className="w-3.5 h-3.5 text-vault-royalStart" />
              <span>Last Access: {lastAccessLabel}</span>
            </div>
            <button
              type="button"
              onClick={onProfileClick}
              data-testid="dashboard-profile-badge"
              aria-label="Open profile settings"
              className="w-10 h-10 rounded-full bg-vault-royalMid text-white font-display font-bold text-base flex items-center justify-center hover:brightness-110 transition-all shadow-sm"
            >
              {(settings.profileInitial || 'G').toUpperCase()}
            </button>
          </div>
        }
      />

      {newRecoveryCode && (
        <div
          data-testid="recovery-key-banner"
          className="rounded-[18px] bg-vault-warningSurface border border-vault-warningAmber/40 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 text-vault-warningAmber" />
            </div>
            <div>
              <div className="text-sm font-bold text-vault-navyHeading">
                Save Your One-Time Recovery Key
              </div>
              <p className="text-xs text-vault-slateBlue mt-0.5 leading-relaxed">
                Store this Recovery Key safely offline. It is shown only once and is required to authorize a vault reset if you forget your Master Password:
              </p>
              <code
                data-testid="recovery-key-value"
                className="inline-block mt-2 px-3 py-1.5 rounded-lg bg-white border border-vault-borderInput font-mono text-xs sm:text-sm font-bold text-vault-navyHeading tracking-wider select-all"
              >
                {newRecoveryCode}
              </code>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={() => onCopyRecoveryCode?.(newRecoveryCode)}
              data-testid="copy-recovery-key-button"
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-vault-borderInput text-xs font-semibold text-vault-royalStart hover:bg-vault-rowHighlight inline-flex items-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Key</span>
            </button>
            <button
              type="button"
              onClick={onDismissRecoveryCode}
              data-testid="dismiss-recovery-key-button"
              aria-label="Dismiss recovery key notice"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-vault-slateBlue hover:bg-white/70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {metrics.map((metric) => {
          const Icon = metric.icon;
          return (
            <VaultXCard
              key={metric.id}
              onClick={() => onNavigate(metric.id)}
              testId={metric.testId}
              className="px-4 py-5 flex flex-col items-center justify-center text-center"
            >
              <Icon className={`w-9 h-9 ${metric.iconClass}`} strokeWidth={2.2} />
              <div className="mt-3 font-display text-2xl font-bold text-vault-navyHeading">
                {metric.count}
              </div>
              <div className="mt-0.5 text-sm font-medium text-vault-slateBlue">
                {metric.label}
              </div>
            </VaultXCard>
          );
        })}
      </div>

      {/* Recent Accounts + Your Data is Safe */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <VaultXCard className="lg:col-span-7 overflow-hidden flex flex-col">
          <div className="px-5 py-4 flex items-center justify-between border-b border-vault-dividerSoft">
            <h2 className="font-display text-lg font-bold text-vault-navyHeading">
              Recent Accounts
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('passwords')}
              data-testid="dashboard-view-all"
              className="inline-flex items-center gap-1 text-sm font-semibold text-vault-royalBright hover:underline px-2 py-1 rounded-lg"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {recentAccounts.length === 0 ? (
            <div className="p-5">
              <VaultXEmptyState
                icon={KeyRound}
                title="No saved accounts yet"
                subtitle="Add your first encrypted password record to populate Recent Accounts."
                actionLabel="Add Password"
                onAction={onAddPassword}
              />
            </div>
          ) : (
            <div className="divide-y divide-vault-dividerSoft flex-1">
              {recentAccounts.map((entry, idx) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onAccountClick(entry)}
                  data-testid={`recent-account-row-${entry.id}`}
                  className={`w-full px-5 py-3.5 flex items-center gap-3.5 text-left hover:bg-vault-rowHighlight transition-colors ${
                    idx === 0 ? 'bg-vault-rowHighlight/60' : ''
                  }`}
                >
                  <ServiceBrandBadge name={entry.siteName} sizeClass="w-10 h-10" />
                  <div className="flex-1 min-w-0">
                    <div className="font-display text-[15px] font-bold text-vault-navyHeading truncate">
                      {entry.siteName}
                    </div>
                    <div className="text-xs text-vault-slateBlue truncate">{entry.domain}</div>
                  </div>
                  <Lock
                    className="w-[18px] h-[18px] text-vault-royalStart shrink-0"
                    aria-label="Locked account"
                  />
                </button>
              ))}
            </div>
          )}
        </VaultXCard>

        {/* Dark Navy Security Status Card */}
        <div className="lg:col-span-5 relative rounded-[18px] overflow-hidden bg-gradient-to-b from-vault-navyTop to-vault-navyDeep text-white shadow-card min-h-[290px] flex flex-col items-center justify-center text-center px-6 py-8">
          <VaultXWaveOverlay />
          <div className="relative z-10 flex flex-col items-center">
            <VaultXShieldPadlock className="w-[88px] h-[88px]" darkVariant />
            <h2 className="mt-4 font-display text-xl font-bold text-white">
              Your Data is Safe
            </h2>
            <p className="mt-2 text-[13px] text-vault-sidebarSubtext max-w-[240px] leading-relaxed">
              VaultX encrypts every secret with AES-256-GCM before persisting to your private web vault.
            </p>
            <span className="mt-4 inline-block text-[11px] font-medium px-3 py-1 rounded-full bg-white/15 text-white">
              AES-256-GCM &bull; Double Lock
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
