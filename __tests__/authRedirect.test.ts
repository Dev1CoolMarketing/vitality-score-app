import { resolveAuthCallbackRedirect, resolveAuthRedirect } from '@/lib/authRedirect';

describe('resolveAuthRedirect', () => {
  it('brands fallback redirects for vitality auth emails', () => {
    expect(resolveAuthRedirect('verify')).toContain('brand=vitality');
    expect(resolveAuthRedirect('reset')).toContain('brand=vitality');
  });

  it('brands remote redirect overrides without changing the destination path', () => {
    const result = resolveAuthRedirect('verify', 'https://example.com/custom-verify?step=1');
    const parsed = new URL(result);

    expect(parsed.origin).toBe('https://example.com');
    expect(parsed.pathname).toBe('/custom-verify');
    expect(parsed.searchParams.get('step')).toBe('1');
    expect(parsed.searchParams.get('brand')).toBe('vitality');
  });
});

describe('resolveAuthCallbackRedirect', () => {
  it('routes signup callbacks at the site root to verify', () => {
    expect(
      resolveAuthCallbackRedirect(
        'https://t-shots.com#access_token=access-123&refresh_token=refresh-456&type=signup',
      ),
    ).toBe('/verify#access_token=access-123&refresh_token=refresh-456&type=signup');
  });

  it('routes recovery callbacks at the site root to reset', () => {
    expect(
      resolveAuthCallbackRedirect(
        'https://t-shots.com#error_code=otp_expired&error_description=Link%20expired&type=recovery',
      ),
    ).toBe('/reset#error_code=otp_expired&error_description=Link%20expired&type=recovery');
  });

  it('routes code-based callbacks to verify', () => {
    expect(resolveAuthCallbackRedirect('https://t-shots.com?code=pkce-code')).toBe('/verify?code=pkce-code');
  });

  it('routes token-hash callbacks to verify', () => {
    expect(resolveAuthCallbackRedirect('https://t-shots.com?token_hash=otp-hash&type=signup')).toBe(
      '/verify?token_hash=otp-hash&type=signup',
    );
  });

  it('ignores unrelated root URLs', () => {
    expect(resolveAuthCallbackRedirect('https://t-shots.com')).toBeNull();
  });
});
