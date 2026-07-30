import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import { StyleSheet } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';

export default function BlurTabBarBackground() {
  const { palette, resolvedTheme } = useAppTheme();

  return (
    <BlurView
      // System chrome material automatically adapts to the system's theme
      // and matches the native tab bar appearance on iOS.
      tint={resolvedTheme === 'dark' ? 'dark' : 'light'}
      intensity={90}
      style={[StyleSheet.absoluteFill, { backgroundColor: palette.backgroundElevated }]}
    />
  );
}

export function useBottomTabOverflow() {
  return useBottomTabBarHeight();
}
