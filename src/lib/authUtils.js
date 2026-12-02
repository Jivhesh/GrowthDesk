/**
 * Authentication URL, recovery token parsing, validation, and error formatting utilities.
 */

export function getAppBaseUrl() {
  if (typeof window === 'undefined') return '/';
  const origin = window.location.origin;
  const rawBase = import.meta.env?.BASE_URL || '/';
  const normalizedBase = rawBase.startsWith('/') ? rawBase : `/${rawBase}`;
  const withTrailingSlash = normalizedBase.endsWith('/')
    ? normalizedBase
    : `${normalizedBase}/`;
  return `${origin}${withTrailingSlash}`;
}

export function getAuthRedirectUrl(routePath = '') {
  const cleanPath = String(routePath || '').replace(/^\/+/, '');
  return `${getAppBaseUrl()}${cleanPath}`;
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

export function getPasswordStrength(password) {
  const pwd = String(password || '');
  const checks = {
    minLength: pwd.length >= 6,
    goodLength: pwd.length >= 8,
    hasUpperAndLower: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd),
    hasNumberOrSymbol: /[\d\W_]/.test(pwd)
  };

  if (!pwd) {
    return { score: 0, label: '', tone: 'muted', checks };
  }

  let score = 0;
  if (checks.minLength) score += 1;
  if (checks.goodLength) score += 1;
  if (checks.hasUpperAndLower) score += 1;
  if (checks.hasNumberOrSymbol) score += 1;

  if (!checks.minLength) {
    return { score: 1, label: 'Too short (min 6 chars)', tone: 'danger', checks };
  }
  if (score <= 2) {
    return { score: 2, label: 'Fair', tone: 'warning', checks };
  }
  if (score === 3) {
    return { score: 3, label: 'Good', tone: 'primary', checks };
  }
  return { score: 4, label: 'Strong', tone: 'success', checks };
}

export function formatAuthError(errorOrMessage) {
  const raw =
    typeof errorOrMessage === 'string'
      ? errorOrMessage
      : errorOrMessage?.message || errorOrMessage?.error_description || '';

  const code =
    typeof errorOrMessage === 'object' && errorOrMessage !== null
      ? String(errorOrMessage.code || errorOrMessage.error_code || '').toLowerCase()
      : '';

  if (!raw && !code) {
    return 'Authentication failed. Please try again.';
  }

  const lower = raw.toLowerCase();

  if (code === 'invalid_credentials' || lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Use the eye icon to check your password, or use "Forgot password?" to reset it.';
  }
  if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return 'Your email is not verified yet. Check your inbox or click "Resend verification email" below.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('security purposes, you can only request this after')
  ) {
    return 'Too many verification emails requested recently. Supabase free tier limits auth emails (~2/hour). Please wait a bit before trying again.';
  }
  if (
    code === 'otp_expired' ||
    lower.includes('expired') ||
    lower.includes('invalid or has expired')
  ) {
    return 'This verification or reset link has expired or was already used. Please request a fresh one.';
  }
  if (code === 'same_password' || lower.includes('different from the old password')) {
    return 'Please choose a new password that is different from your current password.';
  }
  if (code === 'user_already_exists' || lower.includes('already registered')) {
    return 'An account with this email already exists. Try signing in or resetting your password.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Unable to reach the authentication server. Please check your internet connection and try again.';
  }

  return raw;
}

/**
 * Synchronously inspects window.location BEFORE Supabase GoTrueClient._initialize()
 * clears window.location.hash or emits PASSWORD_RECOVERY on a later microtask/timer.
 */
export function captureInitialAuthParams() {
  const empty = {
    hasRecoveryToken: false,
    hasVerificationToken: false,
    hasPkceCode: false,
    redirectType: '',
    urlError: '',
    urlErrorCode: '',
    urlErrorDescription: ''
  };

  if (typeof window === 'undefined') return empty;

  const rawHash = window.location.hash ? window.location.hash.replace(/^#/, '') : '';
  const rawSearch = window.location.search ? window.location.search.replace(/^\?/, '') : '';

  const hashParams = new URLSearchParams(rawHash);
  const searchParams = new URLSearchParams(rawSearch);

  const accessToken = hashParams.get('access_token') || '';
  const redirectType = hashParams.get('type') || searchParams.get('type') || '';
  const code = searchParams.get('code') || '';
  const urlError = hashParams.get('error') || searchParams.get('error') || '';
  const urlErrorCode = hashParams.get('error_code') || searchParams.get('error_code') || '';
  const urlErrorDescription =
    hashParams.get('error_description') || searchParams.get('error_description') || '';

  return {
    hasRecoveryToken: Boolean(accessToken && redirectType === 'recovery'),
    hasVerificationToken: Boolean(
      accessToken &&
        (redirectType === 'signup' || redirectType === 'email' || redirectType === 'magiclink')
    ),
    hasPkceCode: Boolean(code),
    redirectType,
    urlError,
    urlErrorCode,
    urlErrorDescription
  };
}

export function cleanAuthErrorFromUrl() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    let changed = false;

    const hashRaw = url.hash.replace(/^#/, '');
    if (hashRaw) {
      const hashParams = new URLSearchParams(hashRaw);
      if (
        hashParams.has('error') ||
        hashParams.has('error_code') ||
        hashParams.has('error_description')
      ) {
        url.hash = '';
        changed = true;
      }
    }

    ['error', 'error_code', 'error_description'].forEach((key) => {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    });

    if (changed) {
      window.history.replaceState(window.history.state, '', url.toString());
    }
  } catch {
    // Ignore URL mutation errors in restricted browser environments
  }
}

/**
 * Parses a pasted recovery URL (including broken http://localhost:3000/#access_token=... redirects),
 * a hash fragment, a query token_hash, or a 6-8 digit email OTP code.
 */
export function parseRecoveryInput(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return {
      kind: 'error',
      message: 'Paste the full recovery URL from your browser or enter your 6-digit email code.'
    };
  }

  if (/^\d{6,8}$/.test(trimmed)) {
    return { kind: 'otp', token: trimmed };
  }

  // Detect unclicked Supabase /auth/v1/verify links before redirect
  if (/\/auth\/v1\/verify\b/i.test(trimmed)) {
    return {
      kind: 'error',
      message:
        'That is the raw email link before redirect. Click the link in your email first — if your browser opens a broken localhost page, copy the full URL from that browser address bar (with #access_token=...) and paste it here.'
    };
  }

  let hashPart = '';
  let searchPart = '';

  try {
    const normalized =
      /^https?:\/\//i.test(trimmed)
        ? trimmed
        : trimmed.includes('://')
        ? trimmed
        : trimmed.startsWith('localhost') || /^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)
        ? `https://${trimmed}`
        : null;

    if (normalized) {
      const parsed = new URL(normalized);
      hashPart = parsed.hash.replace(/^#/, '');
      searchPart = parsed.search.replace(/^\?/, '');
    } else {
      const [beforeHash, afterHash = ''] = trimmed.split('#');
      const [, afterQuery = ''] = beforeHash.split('?');
      hashPart = afterHash || (trimmed.includes('access_token=') ? trimmed.replace(/^#/, '') : '');
      searchPart = afterQuery || (!hashPart && trimmed.includes('=') ? trimmed.replace(/^\?/, '') : '');
    }
  } catch {
    return {
      kind: 'error',
      message: 'Could not recognize that link or code. Copy the full URL from your browser address bar or enter the 6-digit code.'
    };
  }

  const hashParams = new URLSearchParams(hashPart);
  const searchParams = new URLSearchParams(searchPart);

  const error = hashParams.get('error') || searchParams.get('error');
  const errorCode = hashParams.get('error_code') || searchParams.get('error_code');
  const errorDescription =
    hashParams.get('error_description') || searchParams.get('error_description');

  if (error || errorCode || errorDescription) {
    return {
      kind: 'error',
      message: formatAuthError({
        code: errorCode || error,
        message: errorDescription || error || 'The pasted link contains an error.'
      })
    };
  }

  const accessToken = hashParams.get('access_token') || searchParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token') || searchParams.get('refresh_token');
  const type = hashParams.get('type') || searchParams.get('type') || 'recovery';

  if (accessToken && refreshToken) {
    return {
      kind: 'session',
      accessToken,
      refreshToken,
      type
    };
  }

  if (accessToken && !refreshToken) {
    return {
      kind: 'error',
      message: 'The pasted URL is missing its refresh token. Make sure you copied the entire address bar URL.'
    };
  }

  const tokenHash = searchParams.get('token_hash') || hashParams.get('token_hash');
  if (tokenHash) {
    return {
      kind: 'token_hash',
      tokenHash,
      type
    };
  }

  const code = searchParams.get('code');
  if (code) {
    return {
      kind: 'pkce_code',
      code
    };
  }

  return {
    kind: 'error',
    message:
      'No recovery token or 6-digit code found. Paste the full URL containing #access_token=... or enter your 6-digit email code.'
  };
}
