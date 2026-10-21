import { Tabs, usePathname, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import React, { useEffect, useMemo } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TrendingUp } from 'lucide-react-native';

import { HapticTab } from '@/components/HapticTab';
import { NavBar } from '@/components/NavBar';
import { IconSymbol } from '@/components/ui/IconSymbol';
import TabBarBackground from '@/components/ui/TabBarBackground';
import { useAuth } from '@/hooks/useAuth';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useNotifications } from '@/hooks/useNotifications';
import { hormoneLogsApi } from '@/lib/api/hormoneLogs';
import { getCompletedVitalityScore } from '@/lib/trackingOverview';

export default function TabLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { accessToken, status, user } = useAuth();
  const { palette } = useAppTheme();
  const { unreadCount } = useNotifications();
  const onboardingHref = useMemo(
    () => ({
      pathname: '/(auth)/onboarding',
      params: { returnTo: pathname.startsWith('/') ? pathname : '/(tabs)' },
    }),
    [pathname],
  );
  const unreadBadgeLabel = unreadCount > 99 ? '99+' : String(unreadCount);
  const moreTabBadge =
    status === 'authenticated' && unreadCount > 0 ? unreadBadgeLabel : undefined;
  const shouldCheckOnboarding =
    status === 'authenticated' &&
    user?.role !== 'vendor' &&
    Boolean(user?.customerProfile) &&
    Boolean(accessToken);
  const onboardingLogsQuery = useQuery({
    // Same key and fetcher as Home and Trends, so launch downloads the log history once.
    queryKey: ['vitality-logs', accessToken],
    enabled: shouldCheckOnboarding,
    queryFn: () => hormoneLogsApi.listMineAll(accessToken as string),
    staleTime: 30_000,
  });
  const hasCompletedFirstAssessment = Boolean(
    onboardingLogsQuery.data?.some((log) => getCompletedVitalityScore(log) !== null),
  );
  const isAssessmentRoute = pathname === '/t-log';
  const requiresCustomerOnboarding =
    status === 'authenticated' &&
    user?.role !== 'vendor' &&
    (!user?.customerProfile ||
      (onboardingLogsQuery.isSuccess && !hasCompletedFirstAssessment));

  useEffect(() => {
    if (requiresCustomerOnboarding && !isAssessmentRoute) {
      router.replace(onboardingHref as any);
    }
  }, [isAssessmentRoute, onboardingHref, requiresCustomerOnboarding, router]);
  const isWebMobile = Platform.OS === 'web' && width < 768;
  const showTabLabels = Platform.OS !== 'web' || isWebMobile;
  const iosBottomPadding = Math.max(2, insets.bottom - 1);
  // Edge-to-edge Android draws under the system nav bar (permanent with 3-button
  // navigation); a flat 8 left the tab labels beneath it, so pad the full inset.
  const androidBottomPadding = Math.max(8, insets.bottom);
  const baseTabBarStyle = {
    backgroundColor: palette.backgroundElevated,
    borderTopColor: palette.border,
    minHeight: 68,
    paddingHorizontal: 16,
    paddingBottom: Platform.select({ ios: iosBottomPadding, android: androidBottomPadding, default: 8 }),
    paddingTop: Platform.OS === 'ios' ? 4 : 5,
    shadowColor: palette.shadow,
    shadowOpacity: 0.24,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
    elevation: 6,
  } as const;
  const hiddenTabOptions = {
    href: null,
  } as const;
  const tabBarStyle = Platform.select<any>({
    web: isWebMobile
      ? {
          ...baseTabBarStyle,
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
        }
      : { display: 'none' },
    ios: {
      // Use a transparent background on iOS to show the blur effect
      ...baseTabBarStyle,
    },
    default: {
      ...baseTabBarStyle,
    },
  });

  return (
    <View style={{ flex: 1, backgroundColor: palette.background }}>
      {/* Rendered here rather than as the Stack's `header`, which only showed on web. */}
      <NavBar />
      <Tabs
      screenOptions={{
        // Hidden tabs stay mounted; freezing them stops off-screen re-renders
        // (T-Log, Home) on every auth, theme or query-cache update.
        freezeOnBlur: true,
        tabBarActiveTintColor: palette.accent,
        tabBarActiveBackgroundColor: undefined,
        tabBarInactiveTintColor: palette.textMuted,
        headerShown: false,
        tabBarShowLabel: showTabLabels,
        tabBarBackground: TabBarBackground,
        tabBarItemStyle: {
          paddingVertical: 0,
          paddingHorizontal: 0,
          margin: 0,
          marginTop: Platform.OS === 'ios' ? 2 : 0,
        },
        tabBarStyle,
        tabBarLabelStyle: {
          fontSize: 12,
          lineHeight: 14,
          fontWeight: '600',
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          headerShown: false,
          title: 'Home',
          tabBarButton: HapticTab,
          tabBarAccessibilityLabel: 'Home tab',
          tabBarIcon: ({ color }) => <IconSymbol size={26} name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="t-log"
        options={{
          title: 'Track',
          tabBarLabel: 'Track',
          tabBarButton: HapticTab,
          tabBarAccessibilityLabel: 'Track tab',
          tabBarIcon: ({ color, focused }) => (
            <IconSymbol size={28} name="waveform.path.ecg" color={focused ? palette.accent : color} />
          ),
        }}
      />
      <Tabs.Screen
        name="trends"
        options={{
          title: 'Trends',
          tabBarLabel: 'Trends',
          tabBarButton: HapticTab,
          tabBarAccessibilityLabel: 'Trends tab',
          tabBarIcon: ({ color }) => <TrendingUp color={color} size={26} />,
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'Settings',
          tabBarButton: HapticTab,
          tabBarAccessibilityLabel: 'Settings tab',
          tabBarBadge: moreTabBadge,
          tabBarBadgeStyle: {
            backgroundColor: palette.danger,
            color: '#FFFFFF',
            fontSize: 11,
            fontWeight: '800',
            minWidth: 18,
          },
          tabBarIcon: ({ color }) => <IconSymbol size={24} name="gearshape.fill" color={color} />,
        }}
      />
      <Tabs.Screen name="account" options={hiddenTabOptions} />
      <Tabs.Screen name="terms-and-services" options={hiddenTabOptions} />
      <Tabs.Screen name="terms-of-use" options={hiddenTabOptions} />
      <Tabs.Screen name="privacy-policy" options={hiddenTabOptions} />
      <Tabs.Screen name="privacy-choices" options={hiddenTabOptions} />
      <Tabs.Screen name="accessibility" options={hiddenTabOptions} />
      <Tabs.Screen name="medical-disclaimer" options={hiddenTabOptions} />
      <Tabs.Screen name="assessment-summary" options={hiddenTabOptions} />
      <Tabs.Screen name="delete-account" options={hiddenTabOptions} />
      <Tabs.Screen name="notifications" options={hiddenTabOptions} />
      </Tabs>
    </View>
  );
}
