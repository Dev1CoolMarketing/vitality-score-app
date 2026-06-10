import type {
  LoginRequest,
  RefreshTokenRequest,
  RegisterUserRequest,
  RegisterCustomerRequest,
  TokenResponse,
  AuthUser,
  ForgotPasswordRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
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

export const authApi = {
  register: (payload: RegisterUserRequest) =>
    apiRequest<TokenResponse>('/auth/register', { method: 'POST', body: payload }),
  registerCustomer: (payload: RegisterCustomerRequest) =>
    apiRequest<TokenResponse>('/auth/customers/register', { method: 'POST', body: payload }),
  login: (payload: LoginRequest) => apiRequest<TokenResponse>('/auth/login', { method: 'POST', body: payload }),
  me: (token?: string) => apiRequest<AuthUser>('/auth/me', { token }),
  refresh: (payload: RefreshTokenRequest) =>
    apiRequest<TokenResponse>('/auth/refresh', { method: 'POST', body: payload }),
  logout: (token: string, payload: RefreshTokenRequest) =>
    apiRequest<{ success: true }>('/auth/logout', { method: 'POST', body: payload, token }),
  forgotPassword: (payload: ForgotPasswordRequest) =>
    apiRequest<{ success: true; token?: string }>('/auth/password/forgot', { method: 'POST', body: payload }),
  resetPassword: (payload: ResetPasswordRequest) =>
    apiRequest<{ success: true }>('/auth/password/reset', { method: 'POST', body: payload }),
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
