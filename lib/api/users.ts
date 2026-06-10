import { apiRequest } from './client';

export const usersApi = {
  updateEmail: (token: string, payload: { email: string }) =>
    apiRequest<{ success: true; message: string }>('/users/me/email', {
      method: 'PATCH',
      token,
      body: payload,
    }),
  deleteMe: (token: string) => apiRequest<{ success: true }>('/users/me', { method: 'DELETE', token }),
  exportMe: (token: string) => apiRequest<Record<string, unknown>>('/users/me/export', { token }),
};
