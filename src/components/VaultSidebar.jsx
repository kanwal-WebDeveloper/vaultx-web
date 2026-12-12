import React from 'react';
import {
  FileText,
  Globe,
  HardDriveUpload,
  Home,
  KeyRound,
  Landmark,
  Lock,
  Settings,
  X,
} from 'lucide-react';
import { GlophinsLogoRow, VaultXCircleEmblem } from './BrandingMarks';

const PRIMARY_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: Home, testId: 'nav-dashboard' },
  { id: 'passwords', label: 'Passwords', icon: KeyRound, testId: 'nav-passwords' },
  { id: 'banks', label: 'Bank Details', icon: Landmark, testId: 'nav-banks' },
  { id: 'domains', label: 'Domains', icon: Globe, testId: 'nav-domains' },
  { id: 'notes', label: 'Notes', icon: FileText, testId: 'nav-notes' },
];

const SECONDARY_ITEMS = [
  { id: 'settings', label: 'Settings', icon: Settings, testId: 'nav-settings' },
  { id: 'backup', label: 'Backup', icon: HardDriveUpload, testId: 'nav-backup' },
];

export function VaultSidebarContent({
  activeDestination,
  onSelectDestination,
  onLockVault,
  onCloseMobile,
  showMobileClose = false,
  userEmail = '',
}) {
  return (
    <aside className="w-[236px] h-full bg-gradient-to-b from-vault-navyTop to-vault-navyBottom flex flex-col px-3.5 py-4 text-white select-none shrink-0">
      <div className="flex items-center justify-between px-1.5">
        <GlophinsLogoRow iconClass="w-6 h-6" textClass="text-[17px]" />
        {showMobileClose && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-white/80 hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="mt-5 mb-5 flex flex-col items-center text-center">
        <VaultXCircleEmblem className="w-[54px] h-[54px]" />
        <div className="mt-2.5 font-display font-bold text-xl tracking-tight text-white">
          VaultX
        </div>
        <div className="text-[10.5px] text-vault-sidebarSubtext tracking-wide">
          Web Password Manager
        </div>
        {userEmail && (
          <div className="mt-1 text-[11px] text-vault-skyLight/90 truncate max-w-[200px]" title={userEmail}>
            {userEmail}
          </div>
        )}
      </div>

      <nav className="space-y-1" aria-label="VaultX navigation">
        {PRIMARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeDestination === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={item.testId}
              onClick={() => onSelectDestination(item.id)}
              className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-[11px] flex items-center gap-3 text-sm transition-all ${
                active
                  ? 'bg-gradient-to-r from-vault-pillStart to-vault-pillEnd text-white font-semibold shadow-sm'
                  : 'text-vault-sidebarInactive hover:bg-white/10 font-medium'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="my-3.5 mx-2 h-px bg-white/20" />

      <nav className="space-y-1" aria-label="VaultX secondary navigation">
        {SECONDARY_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeDestination === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={item.testId}
              onClick={() => onSelectDestination(item.id)}
              className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-[11px] flex items-center gap-3 text-sm transition-all ${
                active
                  ? 'bg-gradient-to-r from-vault-pillStart to-vault-pillEnd text-white font-semibold shadow-sm'
                  : 'text-vault-sidebarInactive hover:bg-white/10 font-medium'
              }`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          data-testid="nav-lock-vault"
          onClick={onLockVault}
          className="w-full min-h-[48px] px-3.5 py-2.5 rounded-[11px] flex items-center gap-3 text-sm text-vault-sidebarInactive hover:bg-white/10 font-medium transition-all"
        >
          <Lock className="w-[18px] h-[18px] shrink-0" />
          <span className="truncate">Lock Vault</span>
        </button>
      </nav>

      <div className="mt-auto pt-4 text-center">
        <span className="inline-block text-[11px] font-medium text-vault-sidebarSubtext/85 px-2.5 py-1 rounded-full bg-white/10">
          AES-256-GCM Encrypted
        </span>
      </div>
    </aside>
  );
}

export function VaultMobileBottomBar({ activeDestination, onSelectDestination }) {
  return (
    <div className="lg:hidden border-t border-vault-borderCard bg-white px-2 py-1.5 flex items-center justify-around shrink-0">
      {PRIMARY_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeDestination === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectDestination(item.id)}
            className={`flex flex-col items-center justify-center px-2.5 py-1.5 rounded-xl min-w-[56px] min-h-[48px] text-[11px] font-medium transition-colors ${
              active
                ? 'bg-vault-subNavActive text-vault-royalBright font-semibold'
                : 'text-vault-slateBlue hover:bg-vault-rowHighlight'
            }`}
          >
            <Icon className="w-4 h-4 mb-0.5" />
            <span className="truncate">{item.label === 'Bank Details' ? 'Banks' : item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
