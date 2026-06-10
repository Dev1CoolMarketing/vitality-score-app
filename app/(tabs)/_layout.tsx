import { Tabs, usePathname, useRouter } from 'expo-router';
import React, { useEffect, useMemo } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HapticTab } from '@/components/HapticTab';
import { IconSymbol } from '@/components/ui/IconSymbol';
import TabBarBackground from '@/components/ui/TabBarBackground';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';

export default function TabLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { status, user } = useAuth();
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
  const requiresCustomerOnboarding =
    status === 'authenticated' && user?.role !== 'vendor' && !user?.customerProfile;

  useEffect(() => {
    if (requiresCustomerOnboarding) {
      router.replace(onboardingHref as any);
    }
  }, [onboardingHref, requiresCustomerOnboarding, router]);
  const isWebMobile = Platform.OS === 'web' && width < 768;
  const showTabLabels = Platform.OS !== 'web' || isWebMobile;
  const iosBottomPadding = Math.max(2, insets.bottom - 1);
  const baseTabBarStyle = {
    backgroundColor: '#fff',
    borderTopColor: '#D7D1C2',
    minHeight: 68,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? iosBottomPadding : 8,
    paddingTop: Platform.OS === 'ios' ? 4 : 5,
    shadowColor: '#0F140E',
    shadowOpacity: 0.06,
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
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#3C6B3C',
        tabBarActiveBackgroundColor: undefined,
        tabBarInactiveTintColor: '#5F695C',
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
            <IconSymbol size={28} name="waveform.path.ecg" color={focused ? '#3C6B3C' : color} />
          ),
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
            backgroundColor: '#8A3220',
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
      <Tabs.Screen name="delete-account" options={hiddenTabOptions} />
      <Tabs.Screen name="notifications" options={hiddenTabOptions} />
    </Tabs>
  );
}
