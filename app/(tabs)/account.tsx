import { ActivityIndicator, Alert, Platform, Share, View } from 'react-native';
import { useEffect } from 'react';

import AccountDetails from '../../components/Account';
import { useAuth } from '@/hooks/useAuth';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { customersApi } from '@/lib/api/customers';
import { usersApi } from '@/lib/api/users';

export default function AccountPage() {
  const { status, user, logout, accessToken, refreshCustomerData, refreshSession } = useAuth();
  const { replaceLogin } = useLoginRedirect();

  useEffect(() => {
    if (status === 'unauthenticated') {
      replaceLogin();
    }
  }, [replaceLogin, status]);

  if (status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-white">
        <ActivityIndicator size="large" color="#0F140E" />
      </View>
    );
  }

  if (status !== 'authenticated' || !user) {
    return null;
  }

  return (
    <AccountDetails
      user={user}
      onLogout={logout}
      onSaveAccountDetails={async (payload) => {
        if (!accessToken) return;
        await customersApi.saveProfile(accessToken, {
          name: payload.name,
          birthYear: payload.birthYear,
          username: payload.username,
        });
        await refreshCustomerData();
        if (payload.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) {
          const response = await usersApi.updateEmail(accessToken, {
            email: payload.email.trim().toLowerCase(),
          });
          try {
            await refreshSession();
          } catch {
            // Let the confirmation flow succeed even if the refreshed session lags behind.
          }
          return {
            emailChangeRequested: true,
            message: response.message,
          };
        }
        return {
          emailChangeRequested: false,
          message: 'Account details updated.',
        };
      }}
      onRegenerateGeneratedName={async () => {
        if (!accessToken) return;
        await customersApi.regenerateUsername(accessToken);
        await refreshCustomerData();
      }}
      onDeleteAccount={async () => {
        if (!accessToken) return;
        await usersApi.deleteMe(accessToken);
        await logout();
        replaceLogin();
      }}
      onExportData={async () => {
        if (!accessToken) return;
        try {
          const data = await usersApi.exportMe(accessToken);
          const filename = `vitality-score-data-export-${new Date().toISOString().slice(0, 10)}.json`;
          if (Platform.OS === 'web' && typeof document !== 'undefined') {
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = filename;
            anchor.click();
            URL.revokeObjectURL(url);
          } else {
            await Share.share({ message: JSON.stringify(data, null, 2) });
          }
        } catch {
          Alert.alert('Export failed', 'We could not prepare your export right now. Please try again.');
        }
      }}
    />
  );
}
