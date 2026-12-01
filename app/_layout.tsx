import { useEffect, useMemo, useRef, useState } from 'react';
import { Text, TextInput, Animated, View, Platform } from 'react-native';
import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import { VITALITY_WORD } from '@/lib/branding';
import { AppUpdateController } from '@/components/AppUpdateController';
import { PushNotificationsController } from '@/components/PushNotificationsController';
import { useAppTheme } from '@/hooks/useAppTheme';
import { AuthProvider } from '@/providers/AuthProvider';
import AppThemeProvider from '@/providers/AppThemeProvider';
import { PushNotificationsProvider } from '@/providers/PushNotificationsProvider';
import { getMissingCriticalEnvKeys, getRuntimeConfigSnapshot } from '@/lib/config';
import { installGlobalStartupErrorHandlers, recordStartupTrace } from '@/lib/startupTrace';
import MaskedView from '@react-native-masked-view/masked-view';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { NotoSans_700Bold } from '@expo-google-fonts/noto-sans';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import 'react-native-reanimated';
import './globals.css';

const defaultFontSize = 17;
const BOOT_FADE_MS = 1500;
const BOOT_LOADER_MS = 2500;
const SHIMMER_DURATION_MS = BOOT_LOADER_MS;
const BOOT_BAR_WIDTH = 220;
const BOOT_BAR_HEIGHT = 4;
// Launch-screen wordmark: "VIGOR" or "VITALITY", matching the app variant.
const BOOT_TEXT = VITALITY_WORD.toUpperCase();
const AnimatedLinearGradient = Animated.createAnimatedComponent(LinearGradient);
const TextWithDefaults = Text as typeof Text & { defaultProps?: { style?: unknown } };
const TextInputWithDefaults = TextInput as typeof TextInput & { defaultProps?: { style?: unknown } };

function applyDefaultTextStylesSafely() {
  try {
    if (!TextWithDefaults.defaultProps) {
      TextWithDefaults.defaultProps = {};
    }
    TextWithDefaults.defaultProps.style = [TextWithDefaults.defaultProps.style, { fontSize: defaultFontSize }];
    if (!TextInputWithDefaults.defaultProps) {
      TextInputWithDefaults.defaultProps = {};
    }
    TextInputWithDefaults.defaultProps.style = [
      TextInputWithDefaults.defaultProps.style,
      { fontSize: defaultFontSize },
    ];
  } catch (error) {
    recordStartupTrace('text_defaults_apply_failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

type RootLayoutContentProps = {
  bootOpacity: Animated.Value;
  bootVisible: boolean;
  loaderProgress: Animated.Value;
  queryClient: QueryClient;
  setTitleLayout: (layout: { width: number; height: number }) => void;
  shimmerTranslate: Animated.Value;
  titleLayout: { width: number; height: number };
};

function RootLayoutContent({
  bootOpacity,
  bootVisible,
  loaderProgress,
  queryClient,
  setTitleLayout,
  shimmerTranslate,
  titleLayout,
}: RootLayoutContentProps) {
  const { palette, resolvedTheme } = useAppTheme();
  const navTheme = useMemo(
    () =>
      resolvedTheme === 'dark'
        ? {
            ...DarkTheme,
            colors: {
              ...DarkTheme.colors,
              background: palette.background,
              card: palette.backgroundElevated,
              border: palette.border,
              text: palette.text,
              primary: palette.accent,
            },
          }
        : {
            ...DefaultTheme,
            colors: {
              ...DefaultTheme.colors,
              background: palette.background,
              card: palette.backgroundElevated,
              border: palette.border,
              text: palette.text,
              primary: palette.accent,
            },
          },
    [palette, resolvedTheme],
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SafeAreaView
          style={{
            flex: 1,
            paddingHorizontal: 0,
            backgroundColor: palette.background,
            paddingTop: Platform.OS === 'web' ? 16 : 0,
          }}
          edges={Platform.OS === 'web' ? [] : ['top']}
        >
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <PushNotificationsProvider>
                <ThemeProvider value={navTheme}>
                  <View style={{ flex: 1, backgroundColor: palette.background }}>
                    <Stack
                      screenOptions={{
                        // (tabs)/_layout renders <NavBar /> itself so it shows on
                        // native too; a Stack header here would duplicate it.
                        headerShown: false,
                        contentStyle: { backgroundColor: palette.background },
                      }}
                    >
                      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                      <Stack.Screen name="(tabs)" />
                      <Stack.Screen name="get-app" options={{ headerShown: false }} />
                      <Stack.Screen name="+not-found" />
                    </Stack>
                    <AppUpdateController enabled={!bootVisible} />
                    <PushNotificationsController />
                    <StatusBar style={resolvedTheme === 'dark' ? 'light' : 'dark'} />
                    {bootVisible ? (
                      <Animated.View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          right: 0,
                          bottom: 0,
                          opacity: bootOpacity,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: palette.background,
                        }}
                      >
                        <View style={{ position: 'relative' }}>
                          <Text
                            onLayout={(event) => {
                              const { width, height } = event.nativeEvent.layout;
                              setTitleLayout({ width, height });
                            }}
                            style={{
                              fontFamily: 'Inter_700Bold',
                              fontSize: 48,
                              letterSpacing: 10,
                              color: palette.text,
                            }}
                          >
                            {BOOT_TEXT}
                          </Text>
                          {titleLayout.width > 0 ? (
                            <MaskedView
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                width: titleLayout.width,
                                height: titleLayout.height,
                              }}
                              maskElement={
                                <Text
                                  style={{
                                    fontFamily: 'Inter_700Bold',
                                    fontSize: 48,
                                    letterSpacing: 10,
                                    color: '#000000',
                                  }}
                                >
                                  {BOOT_TEXT}
                                </Text>
                              }
                            >
                              <AnimatedLinearGradient
                                colors={[
                                  palette.headerGradientStart,
                                  palette.accent,
                                  palette.headerGradientStart,
                                ]}
                                start={{ x: 0, y: 0.5 }}
                                end={{ x: 1, y: 0.5 }}
                                style={{
                                  width: titleLayout.width * 2,
                                  height: titleLayout.height,
                                  transform: [{ translateX: shimmerTranslate }],
                                }}
                              />
                            </MaskedView>
                          ) : null}
                        </View>
                        <View
                          style={{
                            marginTop: 18,
                            alignItems: 'center',
                          }}
                        >
                          <View
                            style={{
                              width: BOOT_BAR_WIDTH,
                              height: BOOT_BAR_HEIGHT,
                              borderRadius: BOOT_BAR_HEIGHT / 2,
                              backgroundColor: palette.border,
                              overflow: 'hidden',
                            }}
                          >
                            <Animated.View
                              style={{
                                height: BOOT_BAR_HEIGHT,
                                width: BOOT_BAR_WIDTH,
                                // Slide a full-width fill in rather than animating width, so the bar
                                // runs on the native driver instead of competing with startup JS.
                                transform: [
                                  {
                                    translateX: loaderProgress.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [-BOOT_BAR_WIDTH, 0],
                                    }),
                                  },
                                ],
                                backgroundColor: palette.accent,
                              }}
                            />
                          </View>
                        </View>
                      </Animated.View>
                    ) : null}
                  </View>
                </ThemeProvider>
              </PushNotificationsProvider>
            </AuthProvider>
          </QueryClientProvider>
        </SafeAreaView>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const startupInitRef = useRef(false);
  const [queryClient] = useState(() => new QueryClient());
  const disableBootOverlay = process.env.EXPO_PUBLIC_DISABLE_BOOT_OVERLAY === 'true';
  const [bootVisible, setBootVisible] = useState(!disableBootOverlay);
  const bootOpacity = useRef(new Animated.Value(1)).current;
  const shimmerTranslate = useRef(new Animated.Value(0)).current;
  const loaderProgress = useRef(new Animated.Value(0)).current;
  const [titleLayout, setTitleLayout] = useState({ width: 0, height: 0 });
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    Inter_600SemiBold,
    Inter_700Bold,
    NotoSans_700Bold,
  });

  if (!startupInitRef.current) {
    startupInitRef.current = true;
    installGlobalStartupErrorHandlers();
    recordStartupTrace('root_layout_started', {
      config: getRuntimeConfigSnapshot(),
      missingCriticalEnvKeys: getMissingCriticalEnvKeys(),
      platform: Platform.OS,
    });
    applyDefaultTextStylesSafely();
  }

  useEffect(() => {
    if (!loaded || disableBootOverlay) {
      setBootVisible(false);
    }
  }, [loaded, disableBootOverlay]);

  useEffect(() => {
    recordStartupTrace('root_layout_fonts_state', {
      fontsLoaded: loaded,
      bootOverlayDisabled: disableBootOverlay,
    });
  }, [disableBootOverlay, loaded]);

  useEffect(() => {
    if (!loaded || disableBootOverlay || !bootVisible || titleLayout.width === 0) {
      return;
    }
    loaderProgress.setValue(0);
    Animated.timing(loaderProgress, {
      toValue: 1,
      duration: BOOT_LOADER_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) {
        return;
      }
      Animated.timing(bootOpacity, { toValue: 0, duration: BOOT_FADE_MS, useNativeDriver: true }).start(() =>
        setBootVisible(false),
      );
    });
    return () => {
      loaderProgress.stopAnimation?.();
      bootOpacity.stopAnimation?.();
    };
  }, [loaded, disableBootOverlay, bootVisible, titleLayout.width, loaderProgress, bootOpacity]);

  useEffect(() => {
    if (!loaded || disableBootOverlay || !bootVisible || titleLayout.width === 0) {
      return;
    }
    shimmerTranslate.setValue(-titleLayout.width);
    Animated.timing(shimmerTranslate, {
      toValue: titleLayout.width,
      duration: SHIMMER_DURATION_MS,
      useNativeDriver: true,
    }).start();
    return () => {
      shimmerTranslate.stopAnimation?.();
    };
  }, [loaded, disableBootOverlay, bootVisible, titleLayout.width, shimmerTranslate]);

  if (!loaded) {
    // Async font loading only occurs in development.
    return null;
  }

  return (
    <AppErrorBoundary>
      <AppThemeProvider>
        <RootLayoutContent
          bootOpacity={bootOpacity}
          bootVisible={bootVisible}
          loaderProgress={loaderProgress}
          queryClient={queryClient}
          setTitleLayout={setTitleLayout}
          shimmerTranslate={shimmerTranslate}
          titleLayout={titleLayout}
        />
      </AppThemeProvider>
    </AppErrorBoundary>
  );
}
