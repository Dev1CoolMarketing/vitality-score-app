import { authApi } from '@/lib/api/auth';
import { apiRequest } from '@/lib/api/client';

jest.mock('@/lib/api/client', () => ({
  apiRequest: jest.fn(),
}));

describe('authApi', () => {
  afterEach(() => {
    (apiRequest as jest.Mock).mockClear();
  });

  it('calls the login endpoint', () => {
    const payload = { email: 'demo@example.com', password: 'Secret123!' };
    authApi.login(payload);
    expect(apiRequest).toHaveBeenCalledWith('/auth/login', { method: 'POST', body: payload });
  });

  it('calls the customer register endpoint', () => {
    const payload = { email: 'new@example.com', password: 'Secret123!', name: 'Johnny', birthYear: 1988 };
    authApi.registerCustomer(payload);
    expect(apiRequest).toHaveBeenCalledWith('/auth/customers/register', { method: 'POST', body: payload });
  });

  it('fetches the current user', () => {
    authApi.me('token');
    expect(apiRequest).toHaveBeenCalledWith('/auth/me', { token: 'token' });
  });

  it('refreshes tokens', () => {
    authApi.refresh({ refreshToken: 'refresh-123' });
    expect(apiRequest).toHaveBeenCalledWith('/auth/refresh', { method: 'POST', body: { refreshToken: 'refresh-123' } });
  });

  it('logs out via the API', () => {
    authApi.logout('access-123', { refreshToken: 'refresh-456' });
    expect(apiRequest).toHaveBeenCalledWith('/auth/logout', {
      method: 'POST',
      body: { refreshToken: 'refresh-456' },
      token: 'access-123',
    });
  });
});
