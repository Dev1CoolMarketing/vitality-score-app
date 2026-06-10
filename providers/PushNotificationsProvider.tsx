import type { ReactNode } from 'react';
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useAuth } from '@/hooks/useAuth';
import { pushDevicesApi, type RegisterPushDevicePayload } from '@/lib/api/pushDevices';
import {
  clearCurrentPushToken,
  getCurrentPushToken,
  rememberPushToken,
} from '@/lib/pushNotificationSession';
import { readPushOptOut, writePushOptOut } from '@/lib/storage/pushNotificationPreferences';

export type PushPermissionStatus =
  | 'unsupported'
  | 'loading'
  | Notifications.PermissionStatus;

type SyncOptions = {
  requestPermission?: boolean;
};

type SyncResult = {
  permissionStatus: PushPermissionStatus;
  registered: boolean;
  optedOut: boolean;
};

interface PushNotificationsContextValue {
  isBusy: boolean;
  isOptedOut: boolean;
  isReady: boolean;
  isRegistered: boolean;
  isSupported: boolean;
  permissionStatus: PushPermissionStatus;
  disablePush: () => Promise<void>;
  enablePush: () => Promise<boolean>;
  openDeviceSettings: () => Promise<void>;
  refreshStatus: () => Promise<void>;
}

export const PushNotificationsContext =
  createContext<PushNotificationsContextValue | undefined>(undefined);

function resolveProjectId() {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return Constants.easConfig?.projectId ?? extra?.eas?.projectId ?? null;
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync('reminders', {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#3C6B3C',
  });
}

async function buildRegisterPayload(): Promise<RegisterPushDevicePayload | null> {
  if (Platform.OS === 'web') {
    return null;
  }

  const projectId = resolveProjectId();
  if (!projectId) {
    throw new Error('Expo project ID is not configured for push registration.');
  }

  const pushToken = await Notifications.getExpoPushTokenAsync({ projectId });
  return {
    token: pushToken.data,
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    appVersion: Constants.expoConfig?.version ?? null,
    projectId,
  };
}

async function resolveCurrentPushToken() {
  const currentToken = getCurrentPushToken();
  if (currentToken) {
    return currentToken;
  }

  if (Platform.OS === 'web') {
    return null;
  }

  const permissions = await Notifications.getPermissionsAsync();
  if (permissions.status !== 'granted') {
    return null;
  }

  const payload = await buildRegisterPayload();
  return payload?.token ?? null;
}

export function PushNotificationsProvider({ children }: { children: ReactNode }) {
  const { status, accessToken } = useAuth();
  const isSupported = Platform.OS !== 'web';
  const [permissionStatus, setPermissionStatus] = useState<PushPermissionStatus>(
    isSupported ? 'loading' : 'unsupported',
  );
  const [isBusy, setIsBusy] = useState(false);
  const [isReady, setIsReady] = useState(!isSupported);
  const [isRegistered, setIsRegistered] = useState(false);
  const [isOptedOut, setIsOptedOut] = useState(false);
  const registeredTokenRef = useRef<string | null>(null);

  const syncStatus = useCallback(
    async (options?: SyncOptions): Promise<SyncResult> => {
      if (!isSupported) {
        setPermissionStatus('unsupported');
        setIsReady(true);
        setIsRegistered(false);
        return { permissionStatus: 'unsupported', registered: false, optedOut: false };
      }

      setIsBusy(true);
      try {
        const optedOut = await readPushOptOut();
        setIsOptedOut(optedOut);

        await ensureAndroidChannel();

        const existingPermissions = await Notifications.getPermissionsAsync();
        let nextPermissionStatus: PushPermissionStatus = existingPermissions.status;

        if (
          nextPermissionStatus !== 'granted' &&
          options?.requestPermission &&
          nextPermissionStatus !== 'denied'
        ) {
          const requestedPermissions = await Notifications.requestPermissionsAsync();
          nextPermissionStatus = requestedPermissions.status;
        }

        setPermissionStatus(nextPermissionStatus);
        setIsReady(true);

        const canRegister =
          nextPermissionStatus === 'granted' &&
          !optedOut &&
          status === 'authenticated' &&
          Boolean(accessToken);

        if (!canRegister) {
          setIsRegistered(false);
          registeredTokenRef.current = null;
          return {
            permissionStatus: nextPermissionStatus,
            registered: false,
            optedOut,
          };
        }

        const payload = await buildRegisterPayload();
        if (!payload) {
          setIsRegistered(false);
          return {
            permissionStatus: nextPermissionStatus,
            registered: false,
            optedOut,
          };
        }

        if (registeredTokenRef.current !== payload.token) {
          await pushDevicesApi.register(accessToken!, payload);
          registeredTokenRef.current = payload.token;
          rememberPushToken(payload.token);
        }

        setIsRegistered(true);
        return {
          permissionStatus: nextPermissionStatus,
          registered: true,
          optedOut,
        };
      } finally {
        setIsBusy(false);
      }
    },
    [accessToken, isSupported, status],
  );

  const refreshStatus = useCallback(async () => {
    await syncStatus();
  }, [syncStatus]);

  const enablePush = useCallback(async () => {
    await writePushOptOut(false);
    setIsOptedOut(false);
    const result = await syncStatus({ requestPermission: true });
    return result.permissionStatus === 'granted' && result.registered;
  }, [syncStatus]);

  const disablePush = useCallback(async () => {
    if (!isSupported) {
      return;
    }

    setIsBusy(true);
    try {
      await writePushOptOut(true);
      setIsOptedOut(true);
      setIsRegistered(false);

      const pushToken = await resolveCurrentPushToken();
      if (status === 'authenticated' && accessToken && pushToken) {
        await pushDevicesApi.unregister(accessToken, { token: pushToken });
      }

      registeredTokenRef.current = null;
      clearCurrentPushToken();
    } finally {
      setIsBusy(false);
    }
  }, [accessToken, isSupported, status]);

  const openDeviceSettings = useCallback(async () => {
    await Linking.openSettings();
  }, []);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    if (status !== 'authenticated' || !accessToken) {
      registeredTokenRef.current = null;
      setIsRegistered(false);
      clearCurrentPushToken();
      return;
    }

    let cancelled = false;

    const run = async () => {
      try {
        await syncStatus();
      } catch (error) {
        if (!cancelled && __DEV__) {
          console.warn('Push setup failed', error);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, [accessToken, isSupported, status, syncStatus]);

  useEffect(() => {
    if (!isSupported) {
      return;
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' || status !== 'authenticated' || !accessToken) {
        return;
      }

      void syncStatus().catch((error) => {
        if (__DEV__) {
          console.warn('Failed to refresh push status', error);
        }
      });
    });

    return () => {
      subscription.remove();
    };
  }, [accessToken, isSupported, status, syncStatus]);

  const value = useMemo<PushNotificationsContextValue>(
    () => ({
      isBusy,
      isOptedOut,
      isReady,
      isRegistered,
      isSupported,
      permissionStatus,
      disablePush,
      enablePush,
      openDeviceSettings,
      refreshStatus,
    }),
    [
      disablePush,
      enablePush,
      isBusy,
      isOptedOut,
      isReady,
      isRegistered,
      isSupported,
      openDeviceSettings,
      permissionStatus,
      refreshStatus,
    ],
  );

  return (
    <PushNotificationsContext.Provider value={value}>
      {children}
    </PushNotificationsContext.Provider>
  );
}
