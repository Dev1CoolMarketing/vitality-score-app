import { useEffect, useState } from 'react';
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
import { Link, useLocalSearchParams } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { TRADEMARK_NAME } from '@/lib/branding';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ResendVerificationScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const { resendVerification } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const queryEmail = typeof params.email === 'string' ? params.email.trim() : '';
    if (!queryEmail) {
      return;
    }
    setEmail((current) => (current ? current : queryEmail));
  }, [params.email]);

  const trimmedEmail = email.trim().toLowerCase();
  const isValidEmail = emailRegex.test(trimmedEmail);
  const disabled = loading || !isValidEmail;

  const handleSubmit = async () => {
    if (!isValidEmail) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      await resendVerification(trimmedEmail);
      setSuccess(`Verification email sent to ${trimmedEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend verification email right now.');
    } finally {
      setLoading(false);
    }
  };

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
        <View style={styles.cardShell}>
          <View style={styles.headingBlock}>
            <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
            <Text style={styles.title}>Resend verification</Text>
            <Text style={styles.subtitle}>Enter your email and we’ll send a fresh verification link.</Text>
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
                onChangeText={setEmail}
                textContentType="emailAddress"
              />
              {!isValidEmail && email.trim().length > 0 ? (
                <Text style={styles.errorText}>Enter a valid email address.</Text>
              ) : null}
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            {success ? <Text style={styles.successText}>{success}</Text> : null}

            <Pressable
              disabled={disabled}
              onPress={handleSubmit}
              style={[styles.primaryButton, disabled && styles.primaryButtonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonLabel}>Resend verification email</Text>
              )}
            </Pressable>
          </View>

          <View style={styles.footerRow}>
            <Link href="/(auth)/login">
              <Text style={styles.footerLink}>Sign in</Text>
            </Link>
            <Text style={styles.footerDivider}>•</Text>
            <Link href="/(auth)/register">
              <Text style={styles.footerLink}>Register</Text>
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
  errorText: {
    fontSize: 16,
    color: '#8A3220',
  },
  successText: {
    fontSize: 16,
    color: '#447744',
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
  footerDivider: {
    fontSize: 16,
    color: '#5F695C',
  },
});
