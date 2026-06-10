import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import LottieView from 'lottie-react-native';

export function TShotsLoader() {
  const disableLoader = process.env.EXPO_PUBLIC_DISABLE_LOADER === 'true';

  const [dotCount, setDotCount] = useState(0);

  useEffect(() => {
    if (disableLoader) {
      return;
    }
    const interval = setInterval(() => {
      setDotCount((prev) => (prev + 1) % 4);
    }, 450);
    return () => clearInterval(interval);
  }, [disableLoader]);

  // Allow disabling the loader entirely (useful for E2E/Playwright runs)
  if (disableLoader) {
    return null;
  }

  const dots = '.'.repeat(dotCount);

  return (
    <View style={styles.container} accessibilityRole="progressbar">
      <LottieView
        source={require('../assets/lottie/tshots-loading.json')}
        autoPlay
        loop
        style={styles.lottie}
      />
      <Text style={styles.loadingText}>
        Loading
        <Text style={styles.loadingDots}>{dots}</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  lottie: {
    width: 160,
    height: 160,
  },
  loadingText: {
    marginTop: 4,
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    color: '#0F140E',
  },
  loadingDots: {
    minWidth: 18,
    textAlign: 'left',
  },
});
