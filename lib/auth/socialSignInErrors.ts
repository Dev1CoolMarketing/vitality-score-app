import { Platform } from 'react-native';

import { ApiError } from '@/lib/api/client';
import { reportClientError } from '@/lib/api/diagnostics';
import type { SocialProvider } from '@/lib/auth/socialSignIn';

const PROVIDER_LABEL: Record<SocialProvider, string> = {
  apple: 'Apple',
  google: 'Google',
};

/**
 * Classify a provider sign-in failure into a stable code.
 *
 * The codes are what you alert on; the raw text is only ever for a human reading the log.
 * Matching is on substrings because these strings come from three different systems
 * (the native SDK, Supabase/GoTrue, and our own API) and none of them expose error codes.
 */
export function classifySocialSignInError(message: string): string {
  const m = message.toLowerCase();
  // Supabase rejects the id_token's audience when a platform's client id is not listed
  // under the provider's Client IDs. The most common misconfiguration by far.
  if (m.includes('audience')) return 'audience_rejected';
  if (m.includes('is not enabled') || m.includes('provider')) return 'provider_disabled';
  if (m.includes('nonce')) return 'nonce_mismatch';
  if (m.includes('bad id token') || m.includes('invalid') || m.includes('malformed')) {
    return 'invalid_token';
  }
  if (m.includes('network')) return 'network';
  if (m.includes('identity token') || m.includes('did not return')) return 'no_id_token';
  return 'unknown';
}

/**
 * What the user reads. Never the provider's own wording -- "Unacceptable audience in
 * id_token" is a configuration bug, and telling someone that helps them not at all.
 */
export function friendlySocialSignInMessage(code: string, provider: SocialProvider): string {
  const name = PROVIDER_LABEL[provider];
  switch (code) {
    case 'network':
      return 'We could not reach the server. Check your connection and try again.';
    case 'api_unauthorized':
      return `We could not finish signing you in with ${name}. Please try again, or sign in with your email.`;
    default:
      // Every remaining case is a misconfiguration the user cannot act on, so they all get
      // the same honest, non-blaming message with a route forward.
      return `${name} sign-in is unavailable right now. Please try again, or sign in with your email.`;
  }
}

/**
 * Turn a raw failure into user-facing copy, and send the real cause to the backend.
 */
export function handleSocialSignInFailure(
  error: unknown,
  provider: SocialProvider,
  appVersion?: string,
): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  // Our own API failures carry a status, which is more reliable than string matching:
  // a 401 here is a backend rejection (e.g. "Supabase user mismatch"), and status 0 is a
  // transport failure. Fall back to text matching for provider/Supabase errors, which
  // arrive as plain Errors with no status at all.
  let code: string;
  if (error instanceof ApiError) {
    code = error.status === 0 ? 'network' : error.status === 401 || error.status === 403
      ? 'api_unauthorized'
      : `api_${error.status}`;
  } else {
    code = classifySocialSignInError(raw);
  }

  reportClientError({
    scope: 'social_signin',
    code,
    message: raw,
    provider,
    platform: Platform.OS === 'web' ? 'web' : Platform.OS === 'android' ? 'android' : 'ios',
    appVersion,
  });

  return friendlySocialSignInMessage(code, provider);
}
