import {
  classifySocialSignInError,
  friendlySocialSignInMessage,
  handleSocialSignInFailure,
} from '@/lib/auth/socialSignInErrors';
import { ApiError } from '@/lib/api/client';
import { redactErrorMessage } from '@/lib/api/diagnostics';

jest.mock('@/lib/api/client', () => {
  // Plain assignment rather than a TS parameter property: babel rejects the latter inside
  // a jest.mock factory as an out-of-scope variable reference.
  class MockApiError extends Error {
    status: number;
    constructor(status: number, message: string) {
      super(message);
      this.status = status;
    }
  }
  return { apiRequest: jest.fn().mockResolvedValue(undefined), ApiError: MockApiError };
});

describe('classifySocialSignInError', () => {
  it.each([
    ['Unacceptable audience in id_token: [123.apps.googleusercontent.com]', 'audience_rejected'],
    ['Provider (issuer "https://accounts.google.com") is not enabled', 'provider_disabled'],
    ['Passed nonce and nonce in id_token should either both be empty', 'nonce_mismatch'],
    ['Bad ID token', 'invalid_token'],
    ['Network request failed', 'network'],
    ['Google did not return an identity token.', 'no_id_token'],
    ['something nobody anticipated', 'unknown'],
  ])('classifies %s', (message: string, expected: string) => {
    expect(classifySocialSignInError(message)).toBe(expected);
  });
});

describe('friendlySocialSignInMessage', () => {
  it('never leaks provider/config wording to the user', () => {
    for (const code of ['audience_rejected', 'provider_disabled', 'invalid_token', 'unknown']) {
      const msg = friendlySocialSignInMessage(code, 'google');
      expect(msg).toBe('Google sign-in is unavailable right now. Please try again, or sign in with your email.');
      expect(msg).not.toMatch(/audience|id_token|token|provider|nonce/i);
    }
  });

  it('keeps the network case actionable and distinct', () => {
    expect(friendlySocialSignInMessage('network', 'apple')).toMatch(/connection/i);
  });

  it('names the provider the user actually tapped', () => {
    expect(friendlySocialSignInMessage('unknown', 'apple')).toMatch(/^Apple/);
  });
});

describe('redactErrorMessage', () => {
  it('removes email addresses', () => {
    expect(redactErrorMessage('failed for someone@example.com here')).toBe(
      'failed for [email] here',
    );
  });

  it('removes JWTs', () => {
    expect(redactErrorMessage('token eyJhbGci.eyJzdWIi.sig rejected')).toBe(
      'token [token] rejected',
    );
  });

  it('caps length so a huge payload cannot flood the log', () => {
    expect(redactErrorMessage('x'.repeat(900))).toHaveLength(500);
  });
});

describe('handleSocialSignInFailure status handling', () => {
  it('classifies our own API failures by status, not by text', () => {
    // A backend 401 message ("Supabase user mismatch") shares no keywords with the
    // provider errors, so text matching alone would mislabel it as 'unknown'.
    expect(handleSocialSignInFailure(new ApiError(401, 'Supabase user mismatch'), 'google'))
      .toMatch(/could not finish signing you in with Google/i);
    expect(handleSocialSignInFailure(new ApiError(0, 'Network request failed'), 'google'))
      .toMatch(/connection/i);
  });
});

describe('redactErrorMessage — widened patterns', () => {
  it('removes opaque provider tokens and assignments', () => {
    expect(redactErrorMessage('token=ya29.a0AfH6SMC1abcXYZ rejected')).not.toMatch(/ya29/);
    expect(redactErrorMessage('access_token=abc123def456 bad')).toMatch(/access_token=\[redacted\]/);
  });

  it('removes phone numbers', () => {
    expect(redactErrorMessage('User with phone +15551234567 already registered')).toBe(
      'User with phone [phone] already registered',
    );
  });
});
