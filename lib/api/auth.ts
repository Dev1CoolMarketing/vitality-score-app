import type {
  LoginRequest,
  RegisterCustomerRequest,
  AuthUser,
  ResendVerificationRequest,
} from '@tshots/shared/auth';
import { apiRequest } from './client';

export type WebSessionResponse = {
  user: AuthUser;
  accessTokenExpiresIn: number;
};

export type WebRegisterResponse = {
  requiresVerification: boolean;
  user?: AuthUser;
  accessTokenExpiresIn?: number;
};

/**
 * The legacy password endpoints (/auth/register, /auth/customers/register, /auth/login,
 * /auth/refresh, /auth/logout, /auth/password/*) were removed from the backend -- identity
 * is Supabase's job. Native signs in with supabase.auth.signInWithPassword and holds the
 * session itself; web goes through the /auth/web/* cookie endpoints below. Password reset
 * runs through supabase.auth.resetPasswordForEmail.
 */
export const authApi = {
  me: (token?: string) => apiRequest<AuthUser>('/auth/me', { token }),
  webLogin: (payload: LoginRequest) =>
    apiRequest<WebSessionResponse>('/auth/web/login', { method: 'POST', body: payload }),
  webRegister: (payload: RegisterCustomerRequest & { redirectTo?: string }) =>
    apiRequest<WebRegisterResponse>('/auth/web/register', { method: 'POST', body: payload }),
  webResendVerification: (payload: ResendVerificationRequest) =>
    apiRequest<{ success: true }>('/auth/web/resend', { method: 'POST', body: payload }),
  webSession: () => apiRequest<WebSessionResponse>('/auth/web/session'),
  webRefresh: () => apiRequest<WebSessionResponse>('/auth/web/refresh', { method: 'POST' }),
  webLogout: () => apiRequest<{ success: true }>('/auth/web/logout', { method: 'POST' }),
};
