import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { resolveAuthCallbackRedirect } from '@/lib/authRedirect';
import { recordStartupTrace } from '@/lib/startupTrace';

export default function Index() {
  const { status } = useAuth();
  const browserHref =
    Platform.OS === 'web' && typeof window !== 'undefined' && window.location
      ? window.location.href
      : null;
  const [authRedirect] = useState(() =>
    browserHref ? resolveAuthCallbackRedirect(browserHref) : null,
  );

  useEffect(() => {
    if (!authRedirect || Platform.OS !== 'web' || typeof window === 'undefined' || !window.location) {
      return;
    }
    recordStartupTrace('index_redirecting_auth_callback', { authRedirect });
    window.location.replace(authRedirect);
  }, [authRedirect]);

  if (authRedirect || status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc' }}>
        <ActivityIndicator size="large" color="#0F140E" />
      </View>
    );
  }

  return <Redirect href="/(tabs)" />;
}
