import React from 'react';
import {
  ArrowRight,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Menu,
  Search,
  X,
} from 'lucide-react';
import { evaluatePasswordStrength } from '../utils/vaultUtils';

export function VaultXCard({
  children,
  className = '',
  onClick,
  testId,
}) {
  const interactive = typeof onClick === 'function';
  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        data-testid={testId}
        className={`bg-white border border-vault-borderCard rounded-[18px] shadow-card text-left hover:border-vault-royalBright/35 hover:shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-vault-royalBright/40 ${className}`}
      >
        {children}
      </button>
    );
  }
  return (
    <div
      data-testid={testId}
      className={`bg-white border border-vault-borderCard rounded-[18px] shadow-card ${className}`}
    >
      {children}
    </div>
  );
}

export function VaultXPrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled = false,
  bright = false,
  showArrow = false,
  leadingIcon: LeadingIcon = null,
  className = '',
  testId,
}) {
  const gradientClass = disabled
    ? 'bg-vault-placeholder cursor-not-allowed'
    : bright
      ? 'bg-gradient-to-r from-vault-royalBright to-vault-royalIcon hover:brightness-105 active:scale-[0.99]'
      : 'bg-gradient-to-r from-vault-royalStart to-vault-royalEnd hover:brightness-110 active:scale-[0.99]';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`min-h-[48px] px-5 py-2.5 rounded-xl text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-vault-royalBright/50 ${gradientClass} ${className}`}
    >
      {LeadingIcon && <LeadingIcon className="w-4 h-4 shrink-0" />}
      <span className="truncate">{children}</span>
      {showArrow && <ArrowRight className="w-4 h-4 shrink-0" />}
    </button>
  );
}

export function VaultXOutlinedButton({
  children,
  onClick,
  type = 'button',
  leadingIcon: LeadingIcon = null,
  className = '',
  testId,
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      data-testid={testId}
      className={`min-h-[48px] px-5 py-2.5 rounded-xl bg-white border border-vault-borderInput text-vault-royalStart font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-vault-rowHighlight transition-colors focus:outline-none focus:ring-2 focus:ring-vault-royalBright/40 ${className}`}
    >
      {LeadingIcon && <LeadingIcon className="w-4 h-4 shrink-0" />}
      <span>{children}</span>
    </button>
  );
}

export function VaultXDangerOutlinedButton({
  children,
  onClick,
  type = 'button',
  leadingIcon: LeadingIcon = null,
  className = '',
  testId,
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      data-testid={testId}
      className={`min-h-[48px] px-5 py-2.5 rounded-xl bg-white border border-vault-dangerBorder text-vault-dangerRed font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-vault-dangerSurface transition-colors focus:outline-none focus:ring-2 focus:ring-vault-dangerRed/40 ${className}`}
    >
      {LeadingIcon && <LeadingIcon className="w-4 h-4 shrink-0" />}
      <span>{children}</span>
    </button>
  );
}

export function VaultXTextField({
  label,
  value,
  onChange,
  placeholder = '',
  leadingIcon: LeadingIcon = null,
  isPassword = false,
  passwordVisible = false,
  onTogglePasswordVisibility,
  errorText = '',
  multiline = false,
  rows = 3,
  type = 'text',
  id,
  testId,
  autoFocus = false,
  autoComplete = 'off',
}) {
  const inputType = isPassword ? (passwordVisible ? 'text' : 'password') : type;
  const baseInputClass = `w-full bg-white border rounded-xl text-sm text-vault-navyHeading placeholder:text-vault-placeholder focus:outline-none focus:ring-2 transition-colors ${
    errorText
      ? 'border-vault-dangerRed focus:ring-vault-dangerRed/25'
      : 'border-vault-borderInput focus:border-vault-royalBright focus:ring-vault-royalBright/20'
  }`;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-[13px] font-semibold text-vault-navyHeading mb-1.5"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {LeadingIcon && !multiline && (
          <LeadingIcon className="w-[18px] h-[18px] text-vault-royalStart absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
        {multiline ? (
          <textarea
            id={id}
            data-testid={testId}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={`${baseInputClass} px-3.5 py-3 resize-y`}
          />
        ) : (
          <input
            id={id}
            data-testid={testId}
            type={inputType}
            value={value}
            autoFocus={autoFocus}
            autoComplete={autoComplete}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={`${baseInputClass} h-12 ${
              LeadingIcon ? 'pl-10' : 'pl-3.5'
            } ${isPassword ? 'pr-12' : 'pr-3.5'}`}
          />
        )}
        {isPassword && onTogglePasswordVisibility && (
          <button
            type="button"
            onClick={onTogglePasswordVisibility}
            aria-label={passwordVisible ? 'Hide password' : 'Show password'}
            className="w-11 h-11 absolute right-0.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-vault-navyHeading/75 hover:text-vault-royalBright rounded-lg"
          >
            {passwordVisible ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
          </button>
        )}
      </div>
      {errorText && (
        <p className="mt-1 text-xs font-medium text-vault-dangerRed">{errorText}</p>
      )}
    </div>
  );
}

export function VaultXSearchField({
  value,
  onChange,
  placeholder = 'Search…',
  className = '',
  testId,
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="w-4 h-4 text-vault-slateBlue absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        value={value}
        data-testid={testId}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full h-11 bg-white border border-vault-borderInput rounded-xl pl-10 pr-9 text-sm text-vault-navyHeading placeholder:text-vault-placeholder focus:outline-none focus:border-vault-royalBright focus:ring-2 focus:ring-vault-royalBright/20"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="w-8 h-8 absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-vault-slateBlue hover:text-vault-navyHeading rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

export function VaultXDropdownField({
  label,
  value,
  options,
  onSelect,
  placeholder = 'Select option',
  className = '',
  testId,
}) {
  return (
    <div className={className}>
      {label && (
        <label className="block text-[13px] font-semibold text-vault-navyHeading mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          value={value}
          data-testid={testId}
          onChange={(e) => onSelect(e.target.value)}
          className="w-full h-12 appearance-none bg-white border border-vault-borderInput rounded-xl pl-3.5 pr-10 text-sm text-vault-navyHeading focus:outline-none focus:border-vault-royalBright focus:ring-2 focus:ring-vault-royalBright/20"
        >
          {placeholder && !value && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => {
            const val = typeof opt === 'string' ? opt : String(opt.value);
            const text = typeof opt === 'string' ? opt : opt.label;
            return (
              <option key={val} value={val}>
                {text}
              </option>
            );
          })}
        </select>
        <ChevronDown className="w-4 h-4 text-vault-royalStart absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
    </div>
  );
}

export function VaultXScreenHeader({
  title,
  icon: Icon,
  subtitle = '',
  showMenuButton = false,
  onOpenMenu,
  actions = null,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        {showMenuButton && (
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="w-11 h-11 -ml-2 rounded-xl flex items-center justify-center text-vault-navyHeading hover:bg-vault-surfaceTint lg:hidden"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && <Icon className="w-6 h-6 text-vault-royalIcon shrink-0" />}
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-vault-navyHeading tracking-tight truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-vault-slateBlue mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
        </div>
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}

export function PasswordStrengthBar({ password }) {
  if (!password) return null;
  const result = evaluatePasswordStrength(password);
  const colorClass =
    result.score < 0.45
      ? 'bg-vault-dangerRed'
      : result.score < 0.75
        ? 'bg-vault-warningAmber'
        : 'bg-vault-successGreen';
  const textClass =
    result.score < 0.45
      ? 'text-vault-dangerRed'
      : result.score < 0.75
        ? 'text-vault-warningAmber'
        : 'text-vault-successGreen';

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-vault-slateBlue">Strength</span>
        <span className={`font-semibold ${textClass}`}>{result.label}</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-vault-surfaceTint overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-200 ${colorClass}`}
          style={{ width: `${Math.round(result.score * 100)}%` }}
        />
      </div>
    </div>
  );
}

export function DetailValueRow({
  label,
  value,
  onCopy,
  isMaskedSecret = false,
  secretVisible = false,
  onToggleSecret,
  copyTestId,
  toggleTestId,
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3.5 border-b border-vault-dividerSoft last:border-b-0">
      <div className="sm:w-44 shrink-0 text-sm font-medium text-vault-slateBlue">
        {label}
      </div>
      <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
        <span
          className={`text-sm sm:text-[15px] text-vault-navyHeading break-all ${
            isMaskedSecret && !secretVisible ? 'font-bold tracking-widest' : 'font-medium'
          }`}
        >
          {value || '—'}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {isMaskedSecret && onToggleSecret && (
            <button
              type="button"
              onClick={onToggleSecret}
              data-testid={toggleTestId}
              aria-label={secretVisible ? 'Hide secret' : 'Show secret'}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-vault-royalStart hover:bg-vault-surfaceTint transition-colors"
            >
              {secretVisible ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
            </button>
          )}
          {onCopy && value && (
            <button
              type="button"
              onClick={onCopy}
              data-testid={copyTestId}
              aria-label={`Copy ${label}`}
              className="w-10 h-10 rounded-lg flex items-center justify-center text-vault-royalStart hover:bg-vault-surfaceTint transition-colors"
            >
              <Copy className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function VaultXEmptyState({
  icon: Icon,
  title,
  subtitle,
  actionLabel,
  onAction,
}) {
  return (
    <VaultXCard className="p-9 text-center flex flex-col items-center">
      <div className="w-14 h-14 rounded-2xl bg-vault-surfaceTint flex items-center justify-center mb-3.5">
        <Icon className="w-7 h-7 text-vault-royalIcon" />
      </div>
      <h3 className="font-display text-base font-bold text-vault-navyHeading">{title}</h3>
      <p className="text-sm text-vault-slateBlue mt-1 max-w-md">{subtitle}</p>
      {actionLabel && onAction && (
        <VaultXPrimaryButton onClick={onAction} bright className="mt-5">
          {actionLabel}
        </VaultXPrimaryButton>
      )}
    </VaultXCard>
  );
}

export function ConfirmDeleteDialog({ itemTitle, onConfirm, onCancel }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-[#061942]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-[20px] shadow-modal max-w-md w-full p-6 border border-vault-borderCard">
        <h3 className="font-display text-lg font-bold text-vault-navyHeading">Delete Vault Record?</h3>
        <p className="text-sm text-vault-slateBlue mt-2">
          Permanently delete <span className="font-semibold text-vault-navyHeading">&ldquo;{itemTitle}&rdquo;</span> from your encrypted VaultX database? This action cannot be undone.
        </p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <VaultXOutlinedButton onClick={onCancel}>Cancel</VaultXOutlinedButton>
          <VaultXDangerOutlinedButton onClick={onConfirm} testId="confirm-delete-button">
            Delete
          </VaultXDangerOutlinedButton>
        </div>
      </div>
    </div>
  );
}
