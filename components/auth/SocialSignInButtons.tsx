import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  getAppleButton,
  getAvailableProviders,
  SocialSignInCancelledError,
  type SocialProvider,
} from '@/lib/auth/socialSignIn';

type Props = {
  onSignIn: (provider: SocialProvider) => Promise<void>;
  onError: (message: string) => void;
  disabled?: boolean;
  /**
   * Appearance of the surface these buttons sit on -- NOT the device colour scheme.
   * Both login screens render a fixed palette (t-maps always dark, vitality always
   * light) and deliberately ignore the OS setting, so `useColorScheme()` would pick the
   * wrong contrast: a black Apple button on a near-black card, or a white one on white.
   */
  surface: 'light' | 'dark';
};

const BUTTON_HEIGHT = 48;
const CORNER_RADIUS = 16;

// Muted text has to clear 4.5:1 against the surface it actually sits on. #94A3B8 is ~7.4:1
// on the dark login card but only ~2.6:1 on a white one, so each surface gets its own.
const MUTED_ON_DARK = '#94A3B8';
const MUTED_ON_LIGHT = '#5F695C';

/**
 * Google's official "G" mark. Google's branding guidelines allow a custom button so long as
 * the mark, its colors, and the clear space around it are unaltered -- unlike Apple, which
 * mandates its own component.
 */
function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 18 18">
      <Path
        fill="#4285F4"
        d="M17.64 9.2045c0-.6381-.0573-1.2518-.1636-1.8409H9v3.4814h4.8436c-.2086 1.125-.8427 2.0782-1.7959 2.7164v2.2581h2.9087c1.7018-1.5668 2.6836-3.874 2.6836-6.615z"
      />
      <Path
        fill="#34A853"
        d="M9 18c2.43 0 4.4673-.806 5.9564-2.1805l-2.9087-2.2581c-.8059.54-1.8368.859-3.0477.859-2.344 0-4.3282-1.5831-5.036-3.7104H.9574v2.3318C2.4382 15.9832 5.4818 18 9 18z"
      />
      <Path
        fill="#FBBC05"
        d="M3.964 10.71c-.18-.54-.2822-1.1168-.2822-1.71s.1023-1.17.2823-1.71V4.9582H.9573A8.9965 8.9965 0 0 0 0 9c0 1.4523.3477 2.8268.9573 4.0418L3.964 10.71z"
      />
      <Path
        fill="#EA4335"
        d="M9 3.5795c1.3214 0 2.5077.4541 3.4405 1.346l2.5813-2.5814C13.4632.8918 11.426 0 9 0 5.4818 0 2.4382 2.0168.9573 4.9582L3.964 7.29C4.6718 5.1627 6.656 3.5795 9 3.5795z"
      />
    </Svg>
  );
}

/**
 * Renders whichever providers this build can actually use.
 *
 * Nothing renders when none are configured, so a build without provider credentials shows
 * the plain email form rather than buttons that fail on tap. Apple is iOS-only.
 */
export function SocialSignInButtons({ onSignIn, onError, disabled, surface }: Props) {
  const [providers, setProviders] = useState<SocialProvider[]>([]);
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [pressed, setPressed] = useState(false);
  const onDark = surface === 'dark';
  const mutedColor = onDark ? MUTED_ON_DARK : MUTED_ON_LIGHT;

  useEffect(() => {
    let active = true;
    getAvailableProviders()
      .then((available) => {
        if (active) setProviders(available);
      })
      .catch(() => {
        if (active) setProviders([]);
      });
    return () => {
      active = false;
    };
  }, []);

  if (providers.length === 0) {
    return null;
  }

  const isBusy = pending !== null;
  const isDisabled = Boolean(disabled) || isBusy;

  const run = (provider: SocialProvider) => {
    if (isDisabled) return;
    setPending(provider);
    onSignIn(provider)
      .catch((error: unknown) => {
        // Backing out of the provider sheet is a choice, not a failure.
        if (error instanceof SocialSignInCancelledError) return;
        // Deliberately generic. Callers are expected to classify and report via
        // handleSocialSignInFailure; this is only a backstop for a caller that lets an
        // error propagate, and it must never put raw provider text on screen.
        onError('Sign-in is unavailable right now. Please try again.');
      })
      .finally(() => setPending(null));
  };

  const apple = providers.includes('apple') ? getAppleButton() : null;

  return (
    <View style={styles.stack}>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={[styles.dividerLabel, { color: mutedColor }]}>OR</Text>
        <View style={styles.dividerLine} />
      </View>

      {apple ? (
        // Apple's own component is required by the App Store Guidelines -- a custom button
        // is a review risk. Its background and corner radius must come from buttonStyle /
        // cornerRadius rather than `style`, and it needs an explicit height to render.
        <View style={[styles.appleWrapper, isDisabled && styles.disabled]}>
          {pending === 'apple' ? (
            <View
              style={[
                styles.pendingOverlay,
                onDark ? styles.pendingOnDark : styles.pendingOnLight,
              ]}
            >
              <ActivityIndicator color={onDark ? '#000' : '#fff'} />
            </View>
          ) : (
            <apple.Button
              buttonType={apple.Type.CONTINUE}
              buttonStyle={onDark ? apple.Style.WHITE : apple.Style.BLACK}
              cornerRadius={CORNER_RADIUS}
              style={styles.appleButton}
              onPress={() => run('apple')}
            />
          )}
        </View>
      ) : null}

      {providers.includes('google') ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          accessibilityState={{ disabled: isDisabled, busy: pending === 'google' }}
          disabled={isDisabled}
          onPress={() => run('google')}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          // NOTE: array form, not `style={({ pressed }) => [...]}`. The function form
          // silently applied no style at all on this RN/Fabric setup -- the button
          // rendered with no background, no height and column-stacked children, which on
          // a dark card looked like unreadable text. Static checks all passed because the
          // StyleSheet itself was fine. Track the pressed state ourselves instead.
          style={[
            styles.googleButton,
            isDisabled && styles.disabled,
            pressed && styles.pressed,
          ]}
          testID="social-signin-google"
        >
          {pending === 'google' ? (
            <ActivityIndicator color="#1F1F1F" />
          ) : (
            <>
              <GoogleMark />
              <Text style={styles.googleLabel}>Continue with Google</Text>
            </>
          )}
        </Pressable>
      ) : null}

      {/*
        A provider sheet collects no terms consent, so state it here. The backend records
        this as the accepted version when the account is first provisioned.
      */}
      <Text style={[styles.termsNote, { color: mutedColor }]}>
        By continuing, you agree to our Terms of Service and Privacy Policy.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 10,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(148, 163, 184, 0.35)',
  },
  dividerLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
  },
  appleWrapper: {
    height: BUTTON_HEIGHT,
    width: '100%',
  },
  appleButton: {
    height: BUTTON_HEIGHT,
    width: '100%',
  },
  pendingOverlay: {
    height: BUTTON_HEIGHT,
    width: '100%',
    borderRadius: CORNER_RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Matches the Apple button being swapped out: BLACK on light surfaces, WHITE on dark.
  pendingOnLight: {
    backgroundColor: '#000',
  },
  pendingOnDark: {
    backgroundColor: '#fff',
  },
  googleButton: {
    height: BUTTON_HEIGHT,
    borderRadius: CORNER_RADIUS,
    backgroundColor: '#fff',
    borderWidth: 1,
    // Google's guidelines specify this stroke for the light button.
    borderColor: '#747775',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingHorizontal: 18,
  },
  googleLabel: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: Platform.OS === 'ios' ? 0.8 : 1,
  },
  termsNote: {
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    paddingTop: 2,
  },
});
