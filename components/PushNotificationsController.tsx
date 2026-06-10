import { useEffect, useRef } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { notificationsQueryKeys } from '@/hooks/useNotifications';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { getNotificationTargetFromData } from '@/lib/notificationTargets';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export function PushNotificationsController() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status, user } = useAuth();
  const { enablePush, isOptedOut, isReady, openDeviceSettings, permissionStatus } =
    usePushNotifications();
  const promptedUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const receivedListener = Notifications.addNotificationReceivedListener(() => {
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKeys.all });
    });

    const responseListener = Notifications.addNotificationResponseReceivedListener(
      (response: Notifications.NotificationResponse) => {
        void queryClient.invalidateQueries({ queryKey: notificationsQueryKeys.all });
        const target = getNotificationTargetFromData(response.notification.request.content.data);

        if (!target) {
          router.push('/notifications');
          return;
        }

        if (target.kind === 'internal') {
          router.push(target.href as never);
          return;
        }

        void Linking.openURL(target.href).catch(() => {
          router.push('/notifications');
        });
      },
    );

    return () => {
      receivedListener.remove();
      responseListener.remove();
    };
  }, [queryClient, router]);

  useEffect(() => {
    if (status === 'authenticated' || !promptedUserRef.current) {
      return;
    }
    promptedUserRef.current = null;
  }, [status]);

  useEffect(() => {
    if (
      Platform.OS === 'web' ||
      status !== 'authenticated' ||
      !user ||
      !isReady ||
      isOptedOut ||
      permissionStatus === 'granted'
    ) {
      return;
    }

    if (promptedUserRef.current === user.id) {
      return;
    }
    promptedUserRef.current = user.id;

    if (permissionStatus === 'denied') {
      Alert.alert(
        'Turn on push notifications',
        'Push notifications are currently blocked. Open device settings to receive check-in reminders.',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'Open settings',
            onPress: () => {
              void openDeviceSettings().catch(() => {
                Alert.alert('Unable to open settings', 'Please open your device settings manually.');
              });
            },
          },
        ],
      );
      return;
    }

    Alert.alert(
      'Turn on push notifications',
      `Allow push notifications so we can send check-in reminders like "It's been a while" and "Time to check in."`,
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Allow',
          onPress: () => {
            void enablePush().catch(() => {
              Alert.alert(
                'Push setup failed',
                'We could not enable push notifications right now. Please try again in account settings.',
              );
            });
          },
        },
      ],
    );
  }, [enablePush, isOptedOut, isReady, openDeviceSettings, permissionStatus, status, user]);

  return null;
}
