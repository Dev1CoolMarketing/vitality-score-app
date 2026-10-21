import { authApi } from '@/lib/api/auth';
import { apiRequest } from '@/lib/api/client';

jest.mock('@/lib/api/client', () => ({
  apiRequest: jest.fn(),
}));

describe('authApi', () => {
  afterEach(() => {
    (apiRequest as jest.Mock).mockClear();
  });

  it('fetches the current user', () => {
    authApi.me('token');
    expect(apiRequest).toHaveBeenCalledWith('/auth/me', { token: 'token' });
  });

  it('signs in on web via the cookie endpoint', () => {
    const payload = { email: 'demo@example.com', password: 'Secret123!' };
    authApi.webLogin(payload);
    expect(apiRequest).toHaveBeenCalledWith('/auth/web/login', { method: 'POST', body: payload });
  });

  it('registers on web via the cookie endpoint', () => {
    const payload = {
      email: 'new@example.com',
      password: 'Secret123!',
      name: 'Johnny',
      birthYear: 1988,
      termsAccepted: true as const,
      termsVersion: '2026-08-01',
      redirectTo: 'https://example.com/verify',
    };
    authApi.webRegister(payload);
    expect(apiRequest).toHaveBeenCalledWith('/auth/web/register', { method: 'POST', body: payload });
  });

  it('resends verification', () => {
    authApi.webResendVerification({ email: 'new@example.com' });
    expect(apiRequest).toHaveBeenCalledWith('/auth/web/resend', {
      method: 'POST',
      body: { email: 'new@example.com' },
    });
  });

  it('reads, refreshes and ends the web session', () => {
    authApi.webSession();
    expect(apiRequest).toHaveBeenCalledWith('/auth/web/session');

    authApi.webRefresh();
    expect(apiRequest).toHaveBeenCalledWith('/auth/web/refresh', { method: 'POST' });

    authApi.webLogout();
    expect(apiRequest).toHaveBeenCalledWith('/auth/web/logout', { method: 'POST' });
  });

  it('no longer exposes the removed legacy password endpoints', () => {
    // These were deleted from the backend; a wrapper here would 404 silently.
    for (const removed of ['register', 'registerCustomer', 'login', 'refresh', 'logout', 'forgotPassword', 'resetPassword']) {
      expect(authApi).not.toHaveProperty(removed);
    }
  });
});
