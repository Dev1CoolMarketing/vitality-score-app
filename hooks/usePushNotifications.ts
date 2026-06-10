import { useContext } from 'react';
import { PushNotificationsContext } from '@/providers/PushNotificationsProvider';

export function usePushNotifications() {
  const context = useContext(PushNotificationsContext);
  if (!context) {
    throw new Error('usePushNotifications must be used within a PushNotificationsProvider');
  }
  return context;
}
