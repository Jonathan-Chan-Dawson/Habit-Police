// Pure sign-in rules, kept apart from the Supabase client so they can be tested alone.
export type AuthMode = 'signin' | 'signup';
export const passwordLength = 8;

export function checkForm(mode: AuthMode, email: string, password: string): string | undefined {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
  if (!password) return 'Enter your password.';
  // Existing accounts may have an older, shorter password.
  if (mode === 'signup' && password.length < passwordLength)
    return `Use at least ${passwordLength} characters for your password.`;
}

// Supabase's own wording changes between versions. Its error codes do not.
export function authMessage(error: unknown): string {
  const { code, status, name } = (error ?? {}) as { code?: string; status?: number; name?: string };
  switch (code) {
    case 'invalid_credentials':
      return 'That email and password do not match an account.';
    case 'email_not_confirmed':
      return 'Confirm your email first. Check your inbox for the link.';
    case 'user_already_exists':
    case 'email_exists':
      return 'That email already has an account. Sign in instead.';
    case 'weak_password':
      return 'Choose a stronger password.';
    case 'email_address_invalid':
      return 'Enter a valid email address.';
    case 'email_address_not_authorized':
      return 'The confirmation email could not be sent. Please tell the Habit Police team.';
    case 'signup_disabled':
    case 'email_provider_disabled':
      return 'New accounts are closed right now.';
  }
  if (status === 429) return 'Too many tries. Wait a few minutes, then try again.';
  if (name === 'AuthRetryableFetchError')
    return 'Could not reach the sign-in service. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

// A failed confirmation link returns to the site with the reason after the #.
export function linkError(hash: string): string | undefined {
  const values = new URLSearchParams(hash.replace(/^#/, ''));
  if (!values.get('error') && !values.get('error_code')) return;
  return values.get('error_code') === 'otp_expired'
    ? 'That email link has expired or was already used. Try signing in.'
    : 'That email link did not work. Try signing in.';
}
