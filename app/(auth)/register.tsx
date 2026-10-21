import { useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Link, Redirect, useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { TERMS_AND_SERVICES_VERSION } from '@/lib/termsAndServicesContent';
import { MINIMUM_SIGNUP_AGE, isAtLeastMinimumAge } from '@tshots/shared/auth';
import { TRADEMARK_NAME } from '@/lib/branding';

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { status, register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [birthYear, setBirthYear] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const trimmedEmail = email.trim().toLowerCase();
  const resendHref = {
    pathname: '/(auth)/resend-verification' as const,
    params: trimmedEmail ? { email: trimmedEmail } : undefined,
  };

  if (status === 'authenticated') {
    return <Redirect href="/(tabs)" />;
  }

  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const currentYear = new Date().getFullYear();
  const parsedBirthYear = Number(birthYear);
  const birthYearComplete = birthYear.length === 4;
  const birthYearValid =
    birthYearComplete && parsedBirthYear >= 1900 && parsedBirthYear <= currentYear;
  const isOldEnough = birthYearValid && isAtLeastMinimumAge(parsedBirthYear, currentYear);
  const disabled = loading;

  const handleBirthYearChange = (value: string) => {
    setBirthYear(value.replace(/[^0-9]/g, '').slice(0, 4));
    if (error) {
      setError('');
    }
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (error) {
      setError('');
    }
  };

  const handlePasswordChange = (value: string) => {
    setPassword(value);
    if (error) {
      setError('');
    }
  };

  const handleConfirmPasswordChange = (value: string) => {
    setConfirmPassword(value);
    if (error) {
      setError('');
    }
  };

  const handleSubmit = async () => {
    if (loading) {
      return;
    }
    if (!trimmedEmail) {
      setError('Email is required.');
      return;
    }
    if (!password) {
      setError('Password is required.');
      return;
    }
    if (!confirmPassword) {
      setError('Please confirm your password.');
      return;
    }
    if (!passwordsMatch) {
      setError('Passwords must match.');
      return;
    }
    if (!birthYearValid) {
      setError('Enter a valid 4-digit birth year.');
      return;
    }
    if (!isOldEnough) {
      setError(`You must be at least ${MINIMUM_SIGNUP_AGE} to create an account.`);
      return;
    }
    if (!termsAccepted) {
      setError('You must agree to the Terms and Services to create an account.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await register({
        email: trimmedEmail,
        password,
        birthYear: parsedBirthYear,
        termsAccepted: true,
        termsVersion: TERMS_AND_SERVICES_VERSION,
      });
      if (result.requiresVerification) {
        router.replace({
          pathname: '/(auth)/verification-sent',
          params: { email: trimmedEmail },
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your account right now.');
    } finally {
      setLoading(false);
    }
  };

  // iOS: the ScrollView insets itself and scrolls the focused field above the keyboard.
  // Android (edge-to-edge) ignores adjustResize, so pad instead; the offset covers the root
  // SafeAreaView's top inset, which the keyboard math otherwise misses. Edge-to-edge also
  // draws under the Android nav bar, and KAV's padding replaces the page's bottom padding,
  // so the scroll content clears the nav bar itself.
  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'android' ? 'padding' : undefined}
      keyboardVerticalOffset={insets.top}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          styles.scrollContent,
          Platform.OS === 'android' && { paddingBottom: 24 + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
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
        <View style={styles.cardShell}>
          <View style={styles.headingBlock}>
            <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>
              {status === 'loading' ? 'Checking your session…' : 'Let’s set up your secure login.'}
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                placeholder="email@address.com"
                placeholderTextColor="#5F695C"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={handleEmailChange}
                textContentType="emailAddress"
              />
              <Text style={styles.fieldHint}>
                For your privacy, use an email that doesn’t include your real name.
              </Text>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.passwordInputRow}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#5F695C"
                  autoCapitalize="none"
                  secureTextEntry={!passwordVisible}
                  value={password}
                  onChangeText={handlePasswordChange}
                  textContentType="newPassword"
                />
                <Pressable
                  testID="register-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'}
                  hitSlop={8}
                  onPress={() => setPasswordVisible((current) => !current)}
                  style={styles.passwordToggle}
                >
                  <Text style={styles.passwordToggleText}>{passwordVisible ? 'Hide' : 'Show'}</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Confirm password</Text>
              <View style={styles.passwordInputRow}>
                <TextInput
                  style={styles.passwordInput}
                  placeholder="••••••••"
                  placeholderTextColor="#5F695C"
                  autoCapitalize="none"
                  secureTextEntry={!confirmPasswordVisible}
                  value={confirmPassword}
                  onChangeText={handleConfirmPasswordChange}
                  textContentType="newPassword"
                />
                <Pressable
                  testID="register-confirm-password-toggle"
                  accessibilityRole="button"
                  accessibilityLabel={confirmPasswordVisible ? 'Hide confirm password' : 'Show confirm password'}
                  hitSlop={8}
                  onPress={() => setConfirmPasswordVisible((current) => !current)}
                  style={styles.passwordToggle}
                >
                  <Text style={styles.passwordToggleText}>{confirmPasswordVisible ? 'Hide' : 'Show'}</Text>
                </Pressable>
              </View>
              {!passwordsMatch && confirmPassword.length > 0 ? (
                <Text style={styles.errorText}>Passwords must match.</Text>
              ) : null}
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.label}>Birth year</Text>
              <TextInput
                style={styles.input}
                placeholder="YYYY"
                placeholderTextColor="#5F695C"
                keyboardType="number-pad"
                value={birthYear}
                onChangeText={handleBirthYearChange}
                maxLength={4}
              />
              <Text style={styles.noticeText}>
                You must be at least {MINIMUM_SIGNUP_AGE} to create an account.
              </Text>
              {birthYearComplete && !isOldEnough ? (
                <Text style={styles.errorText}>
                  You must be at least {MINIMUM_SIGNUP_AGE} years old.
                </Text>
              ) : null}
            </View>

            <View style={styles.termsToggle}>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: termsAccepted }}
                style={styles.termsCheckboxButton}
                onPress={() => {
                  setTermsAccepted((previous) => !previous);
                  if (error) {
                    setError('');
                  }
                }}
              >
                <View style={[styles.termsCheckbox, termsAccepted && styles.termsCheckboxChecked]}>
                  {termsAccepted ? <Text style={styles.termsCheckboxMark}>✓</Text> : null}
                </View>
              </Pressable>
              <Text style={styles.termsToggleText}>
                I agree to the{' '}
                <Link href="/terms-and-services" style={styles.termsInlineLink}>
                  Terms and Services
                </Link>{' '}
                and{' '}
                <Link href="/privacy-policy" style={styles.termsInlineLink}>
                  Privacy Policy
                </Link>
                .
              </Text>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <View style={styles.inlineLinkRow}>
              <Link href={resendHref}>
                <Text style={styles.inlineLink}>Need a new verification email?</Text>
              </Link>
            </View>

            <Pressable
              testID="register-submit"
              disabled={disabled}
              onPress={handleSubmit}
              style={[styles.primaryButton, disabled && styles.primaryButtonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonLabel}>Create account</Text>
              )}
            </Pressable>
            <Text style={styles.noticeText}>By creating an account, you confirm your agreement is recorded.</Text>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <Link href="/(auth)/login">
              <Text style={styles.footerLink}>Sign in</Text>
            </Link>
          </View>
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 24,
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
    borderColor: '#C9C2B1',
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
    borderColor: '#C9C2B1',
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
  passwordToggleText: {
    color: '#3C6B3C',
    fontSize: 14,
    fontWeight: '700',
  },
  fieldHint: {
    fontSize: 13,
    lineHeight: 18,
    color: '#5F695C',
  },
  termsToggle: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
    paddingTop: 4,
  },
  termsCheckboxButton: {
    paddingTop: 1,
  },
  termsCheckbox: {
    alignItems: 'center',
    borderColor: '#5F695C',
    borderRadius: 6,
    borderWidth: 1,
    height: 22,
    justifyContent: 'center',
    marginTop: 1,
    width: 22,
  },
  termsCheckboxChecked: {
    backgroundColor: '#3C6B3C',
    borderColor: '#3C6B3C',
  },
  termsCheckboxMark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 14,
  },
  termsToggleText: {
    color: '#5F695C',
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  termsInlineLink: {
    color: '#3C6B3C',
    fontWeight: '700',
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
  inlineLinkRow: {
    alignItems: 'center',
  },
  inlineLink: {
    color: '#3C6B3C',
    fontSize: 14,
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
  noticeText: {
    fontSize: 14,
    color: '#5F695C',
    textAlign: 'center',
    lineHeight: 20,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  footerText: {
    fontSize: 16,
    color: '#5F695C',
  },
  footerLink: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3C6B3C',
  },
});
