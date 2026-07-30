import { ActivityIndicator, View } from 'react-native';
import { useEffect } from 'react';

import AccountDetails from '../../components/Account';
import { useAuth } from '@/hooks/useAuth';
import { useLoginRedirect } from '@/hooks/useLoginRedirect';
import { useAppTheme } from '@/hooks/useAppTheme';
import { customersApi } from '@/lib/api/customers';
import { usersApi } from '@/lib/api/users';

export default function AccountPage() {
  const { palette } = useAppTheme();
  const { status, user, logout, accessToken, refreshCustomerData, refreshSession } = useAuth();
  const { replaceLogin } = useLoginRedirect();

  useEffect(() => {
    if (status === 'unauthenticated') {
      replaceLogin();
    }
  }, [replaceLogin, status]);

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.background }}>
        <ActivityIndicator size="large" color={palette.accent} />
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
    />
  );
}
