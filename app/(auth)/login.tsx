import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Link, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Eye, EyeOff } from 'lucide-react-native';
import { useAuth } from '@/hooks/useAuth';
import { toUserFacingError } from '@/lib/api/client';
import { resolveReturnTo } from '@/lib/returnTo';
import { CustomerProfileRequiredError } from '@/providers/AuthProvider';
import { BRAND_DISPLAY_NAME, TRADEMARK_NAME } from '@/lib/branding';
import { SocialSignInButtons } from '@/components/auth/SocialSignInButtons';
import { SocialSignInCancelledError, type SocialProvider } from '@/lib/auth/socialSignIn';
import { handleSocialSignInFailure } from '@/lib/auth/socialSignInErrors';

export default function LoginScreen() {
  const router = useRouter();
  const { status, user, login, signInWithSocial } = useAuth();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  // Sign-up-first: new visitors see the create-account welcome view; existing
  // users tap "Sign In" to reveal the credentials form.
  const [mode, setMode] = useState<'welcome' | 'signin'>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  // Supabase rejects an unconfirmed address with "Email not confirmed".
  const needsVerification = /not confirmed|unverified/i.test(error);

  const safeReturnTo = useMemo(() => resolveReturnTo(params.returnTo), [params.returnTo]);
  const onboardingHref = useMemo(
    () => ({
      pathname: '/(auth)/onboarding' as const,
      params: { returnTo: safeReturnTo },
    }),
    [safeReturnTo],
  );

  if (status === 'authenticated' && user?.role !== 'vendor' && !user?.customerProfile) {
    return <Redirect href={onboardingHref} />;
  }

  if (status === 'authenticated') {
    return <Redirect href={safeReturnTo as any} />;
  }

  const disabled = loading;

  const handleSubmit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError('Email is required.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await login({ email: normalizedEmail, password });
      router.replace(safeReturnTo as any);
    } catch (err) {
      const message = toUserFacingError(err, 'Unable to sign in right now.');
      const isProfileError =
        err instanceof CustomerProfileRequiredError ||
        (err instanceof Error && err.message?.toLowerCase().includes('customer profile required'));
      if (isProfileError) {
        router.replace(onboardingHref as any);
        return;
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSocialSignIn = async (provider: SocialProvider) => {
    setError('');
    try {
      await signInWithSocial(provider);
      router.replace(safeReturnTo as any);
    } catch (err) {
      // Backing out of the provider sheet is a deliberate choice, not a failure. This has
      // to be handled here rather than only in SocialSignInButtons, because this catch
      // swallows the error before the component ever sees it.
      if (err instanceof SocialSignInCancelledError) {
        return;
      }
      // A provider gives us no birth year, so first-time users land on onboarding
      // exactly as they would after an email sign-up.
      const isProfileError =
        err instanceof CustomerProfileRequiredError ||
        (err instanceof Error && err.message?.toLowerCase().includes('customer profile required'));
      if (isProfileError) {
        router.replace(onboardingHref as any);
        return;
      }
      // Show plain language; send the real cause (e.g. "Unacceptable audience in
      // id_token") to the backend log, where it is actionable, instead of to the user.
      setError(handleSocialSignInFailure(err, provider));
    }
  };

  const title = status === 'loading' ? 'Checking session…' : 'Welcome Back';

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <View style={styles.closeRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/(tabs)')}
            hitSlop={12}
            style={styles.closeButton}
          >
            <Text style={styles.closeLink}>×</Text>
          </Pressable>
        </View>
        <View style={styles.centerWrap}>
        {mode === 'welcome' ? (
          <View style={styles.cardShell}>
            <View style={styles.headingBlock}>
              <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
              <Text style={styles.title}>{`First ${BRAND_DISPLAY_NAME}?`}</Text>
            </View>

            <View style={[styles.card, styles.welcomeCard]}>
              <Link href="/(auth)/register" asChild>
                <Pressable
                  accessibilityRole="button"
                  style={styles.primaryButton}
                  testID="login-welcome-register"
                >
                  <Text style={styles.primaryButtonLabel}>{`Create a ${TRADEMARK_NAME} account`}</Text>
                </Pressable>
              </Link>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerLabel}>OR</Text>
                <View style={styles.dividerLine} />
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => setMode('signin')}
                style={styles.secondaryButton}
                testID="login-welcome-signin"
              >
                <Text style={styles.secondaryButtonLabel}>Sign In</Text>
              </Pressable>

              <SocialSignInButtons
                onSignIn={handleSocialSignIn}
                onError={setError}
                disabled={disabled}
                // This screen renders a fixed light card, regardless of the OS theme.
                surface="light"
              />

              {/*
                The social buttons live in the welcome view, but the only <Text> bound to
                `error` used to sit in the sign-in form below. A failed provider sign-in
                therefore set the message and rendered nothing at all -- it looked like the
                button did nothing. Surface it where the buttons actually are.
              */}
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
            </View>
          </View>
        ) : (
        <View style={styles.cardShell}>
          <View style={styles.headingBlock}>
            <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
            <Text style={styles.title}>{title}</Text>
            {status === 'loading' ? (
              <Text style={styles.subtitle}>Checking your session…</Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                accessibilityLabel="Email"
                style={styles.input}
                placeholder="email@address.com"
                placeholderTextColor="#5F695C"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                textContentType="emailAddress"
              />
            </View>

            <View style={styles.fieldBlock}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.label}>Password</Text>
                <Link href="/(auth)/forgot" asChild>
                  <Pressable accessibilityRole="link" style={styles.helperLinkTarget}>
                    <Text style={styles.helperLink}>Forgot password?</Text>
                  </Pressable>
                </Link>
              </View>
              <View style={styles.passwordInputRow}>
                <TextInput
                  accessibilityLabel="Password"
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#5F695C"
                  autoCapitalize="none"
                  secureTextEntry={!passwordVisible}
                  value={password}
                  onChangeText={setPassword}
                  textContentType="password"
                />
                <Pressable
                  testID="login-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
                  hitSlop={8}
                  onPress={() => setPasswordVisible((current) => !current)}
                  style={styles.passwordToggle}
                >
                  {passwordVisible ? (
                    <EyeOff size={20} color="#5F695C" />
                  ) : (
                    <Eye size={20} color="#5F695C" />
                  )}
                </Pressable>
              </View>
            </View>

            {error ? (
              <Text accessibilityLiveRegion="polite" role="alert" style={styles.errorText}>
                {error}
              </Text>
            ) : null}
            {/* The standing resend link moved off this screen; bring it back only
                when it's the fix for the error the user just hit. */}
            {needsVerification ? (
              <Link
                href={{
                  pathname: '/(auth)/resend-verification',
                  params: email.trim() ? { email: email.trim().toLowerCase() } : undefined,
                }}
                asChild
              >
                <Pressable
                  accessibilityRole="link"
                  style={styles.helperLinkTarget}
                  testID="login-resend-verification"
                >
                  <Text style={styles.helperLink}>Resend verification email</Text>
                </Pressable>
              </Link>
            ) : null}

            <Pressable
              disabled={disabled}
              onPress={handleSubmit}
              accessibilityRole="button"
              accessibilityState={{ disabled }}
              focusable={!disabled}
              style={[styles.primaryButton, disabled && styles.primaryButtonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonLabel}>Sign in</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.footerStack}>
            <Link href="/(auth)/register" asChild>
              <Pressable accessibilityRole="button" style={styles.secondaryButton}>
                <Text style={styles.secondaryButtonLabel}>Create an account</Text>
              </Pressable>
            </Link>
          </View>
        </View>
        )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F2EEE3',
    paddingHorizontal: 24,
    paddingVertical: 32,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 32,
  },
  closeRow: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    alignItems: 'flex-end',
    marginBottom: 8,
  },
  closeButton: {
    padding: 10,
  },
  closeLink: {
    color: '#3C6B3C',
    fontWeight: '700',
    fontSize: 28,
    lineHeight: 28,
  },
  centerWrap: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardShell: {
    width: '100%',
    maxWidth: 420,
    gap: 20,
  },
  headingBlock: {
    alignItems: 'center',
    gap: 6,
  },
  kicker: {
    fontSize: 16,
    letterSpacing: 3,
    textTransform: 'uppercase',
    fontWeight: '700',
    color: '#5F695C',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#3C6B3C',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#5F695C',
    textAlign: 'center',
  },
  card: {
    gap: 14,
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    shadowColor: '#0F140E',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  fieldBlock: {
    gap: 6,
  },
  fieldLabelRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  input: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#857B66',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F140E',
  },
  passwordInputRow: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#857B66',
    backgroundColor: '#fff',
    paddingLeft: 16,
    paddingRight: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#0F140E',
  },
  passwordToggle: {
    paddingVertical: 8,
    paddingLeft: 12,
  },
  // Padding on nested link text is ignored on native, so the 44pt tap target
  // comes from a Pressable wrapper instead.
  helperLinkTarget: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  helperLink: {
    fontSize: 15,
    color: '#3C6B3C',
    fontWeight: '700',
    lineHeight: 22,
  },
  errorText: {
    fontSize: 16,
    color: '#8A3220',
  },
  noticeCard: {
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(60,107,60,0.18)',
    backgroundColor: 'rgba(60,107,60,0.06)',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  noticeCardText: {
    fontSize: 15,
    color: '#5F695C',
  },
  noticeCardEmail: {
    fontWeight: '700',
    color: '#3C6B3C',
  },
  successText: {
    fontSize: 16,
    color: '#447744',
  },
  secondaryButton: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#9DB87C',
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryButtonDisabled: {
    opacity: 0.7,
  },
  secondaryButtonLabel: {
    color: '#3C6B3C',
    fontSize: 16,
    fontWeight: '700',
  },
  primaryButton: {
    borderRadius: 16,
    backgroundColor: '#3C6B3C',
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonDisabled: {
    opacity: 0.5,
  },
  primaryButtonLabel: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  welcomeCard: {
    paddingHorizontal: 28,
    paddingVertical: 32,
    gap: 18,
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
    backgroundColor: '#C9C2B1',
  },
  dividerLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    color: '#5F695C',
  },
  footerStack: {
    gap: 10,
    alignItems: 'center',
  },
});
