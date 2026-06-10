import React from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { StyleProp, ViewStyle } from 'react-native';

type BackButtonProps = {
  label?: string;
  webOnly?: boolean;
  style?: StyleProp<ViewStyle>;
  fallbackPath?: Href;
};

const BackButton: React.FC<BackButtonProps> = ({
  label = 'Back',
  webOnly = true,
  style,
  fallbackPath = '/',
}) => {
  const router = useRouter();
  const isWeb = Platform.OS === 'web';

  if (webOnly && !isWeb) {
    return null;
  }

  const handlePress = () => {
    // If there is no history (e.g., direct link), send the user to the fallback.
    if (router.canGoBack?.()) {
      router.back();
    } else {
      router.replace(fallbackPath);
    }
  };

  return (
    <Pressable
      style={[styles.backRow, style]}
      onPress={handlePress}
      accessibilityRole="button"
    >
      <Text style={styles.backLabel}>← {label}</Text>
    </Pressable>
  );
};

export default BackButton;

const styles = StyleSheet.create({
  backRow: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
  },
  backLabel: {
    fontSize: 16,
    color: '#3C6B3C',
    fontWeight: '700',
    marginBottom: 4,
  },
});
