import { apiRequest } from './client';

export type PushDevicePlatform = 'ios' | 'android';

export type RegisterPushDevicePayload = {
  token: string;
  platform: PushDevicePlatform;
  appVersion?: string | null;
  projectId?: string | null;
};

export const pushDevicesApi = {
  register: (token: string, payload: RegisterPushDevicePayload) =>
    apiRequest<{
      id: string;
      provider: 'expo';
      platform: PushDevicePlatform;
      isActive: boolean;
      lastRegisteredAt: string;
    }>('/push-devices/register', {
      method: 'POST',
      token,
      body: payload,
    }),
  unregister: (token: string, payload: { token: string }) =>
    apiRequest<{ success: boolean }>('/push-devices/unregister', {
      method: 'POST',
      token,
      body: payload,
    }),
};
