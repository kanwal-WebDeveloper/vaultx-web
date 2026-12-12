export const PASSWORD_CATEGORIES = [
  'Website',
  'Social Media',
  'Email',
  'Company',
  'Finance',
  'Other',
];

export const BANK_ACCOUNT_TYPES = [
  'Checking',
  'Savings',
  'Business',
  'Debit / Credit Card',
];

export const NOTE_CATEGORIES = [
  'Company',
  'Personal',
  'Legal',
  'Recovery',
  'Other',
];

export const LOGIN_ATTEMPT_OPTIONS = [
  { value: 3, label: '3 Attempts' },
  { value: 5, label: '5 Attempts' },
  { value: 10, label: '10 Attempts' },
  { value: 0, label: 'Unlimited' },
];

export const CLIPBOARD_CLEAR_OPTIONS = [
  { value: 30, label: '30 Seconds' },
  { value: 60, label: '1 Minute' },
  { value: 300, label: '5 Minutes' },
  { value: 0, label: 'Never' },
];

export const AUTO_LOCK_OPTIONS = [
  { value: 1, label: '1 Minute' },
  { value: 5, label: '5 Minutes' },
  { value: 15, label: '15 Minutes' },
  { value: 30, label: '30 Minutes' },
];

export const DEFAULT_SETTINGS = {
  profileName: 'Glophins Admin',
  profileInitial: 'G',
  autoLockEnabled: true,
  autoLockMinutes: 5,
  loginAttemptsLimit: 5,
  clearClipboardSeconds: 60,
  strongPasswordEnabled: true,
};

export function evaluatePasswordStrength(password) {
  const value = password || '';
  if (!value) {
    return {
      score: 0,
      label: '',
      hasLength: false,
      hasUpper: false,
      hasDigit: false,
      hasSymbol: false,
    };
  }
  const hasLength = value.length >= 10;
  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasDigit = /[0-9]/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);

  let points = 0;
  if (value.length >= 8) points += 1;
  if (hasLength) points += 1;
  if (hasUpper && hasLower) points += 1;
  if (hasDigit) points += 1;
  if (hasSymbol) points += 1;

  if (points <= 2) {
    return { score: 0.3, label: 'Weak', hasLength, hasUpper, hasDigit, hasSymbol };
  }
  if (points === 3) {
    return { score: 0.62, label: 'Moderate', hasLength, hasUpper, hasDigit, hasSymbol };
  }
  if (points === 4) {
    return { score: 0.84, label: 'Strong', hasLength, hasUpper, hasDigit, hasSymbol };
  }
  return { score: 1.0, label: 'Very Strong', hasLength, hasUpper, hasDigit, hasSymbol };
}

export function generateStrongPassword(length = 16) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*?-_';
  const all = upper + lower + digits + symbols;

  const nextRandom = (max) => {
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      // Rejection sampling to avoid modulo bias
      const limit = Math.floor(0x100000000 / max) * max;
      const arr = new Uint32Array(1);
      let val;
      do {
        window.crypto.getRandomValues(arr);
        val = arr[0];
      } while (val >= limit);
      return val % max;
    }
    throw new Error('Secure random number generator is unavailable in this environment.');
  };

  const chars = [
    upper[nextRandom(upper.length)],
    lower[nextRandom(lower.length)],
    digits[nextRandom(digits.length)],
    symbols[nextRandom(symbols.length)],
  ];

  while (chars.length < length) {
    chars.push(all[nextRandom(all.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = nextRandom(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

export function maskSensitive(value, visibleTail = 4) {
  const cleaned = (value || '').trim();
  if (!cleaned) return '••••••••';
  if (cleaned.length <= visibleTail) return '••••••••';
  return `•••• •••• ${cleaned.slice(-visibleTail)}`;
}

export function extractDomainFromUrl(rawUrl, fallbackSite = '') {
  const cleaned = (rawUrl || '').trim();
  if (!cleaned) {
    const slug = (fallbackSite || 'account').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${slug || 'vault'}.com`;
  }
  return cleaned
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split('/')[0]
    .toLowerCase();
}

export function safeExternalHref(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function formatLastAccess(epochMs) {
  if (!epochMs) return 'First Session';
  try {
    const date = new Date(epochMs);
    const now = new Date();
    const sameDay =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    const timeStr = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
    if (sameDay) return `Today, ${timeStr}`;
    return `${date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${timeStr}`;
  } catch {
    return 'Recent';
  }
}

export function formatShortDate(value) {
  if (!value) return 'Today';
  try {
    return new Date(value).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Today';
  }
}
