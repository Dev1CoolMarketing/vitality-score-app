import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';

import { TRADEMARK_NAME } from '@/lib/branding';

export default function VerificationSentScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const email = typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';
  const resendHref = {
    pathname: '/(auth)/resend-verification' as const,
    params: email ? { email } : undefined,
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.cardShell}>
          <View style={styles.headingBlock}>
            <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
            <Text style={styles.title}>Check your email</Text>
            <Text style={styles.subtitle}>Verification email sent to:</Text>
            <Text style={styles.email}>{email || 'your email address'}</Text>
            <Text style={styles.subtitle}>Confirm your account, then return to sign in.</Text>
          </View>
          <View style={styles.card}>
            <Link href="/(auth)/login" asChild>
              <Pressable style={styles.primaryButton}>
                <Text style={styles.primaryButtonLabel}>Back to sign in</Text>
              </Pressable>
            </Link>
            <Link href={resendHref}>
              <Text style={styles.inlineLink}>Resend verification email</Text>
            </Link>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F2EEE3', paddingHorizontal: 24, paddingVertical: 32 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  cardShell: { width: '100%', maxWidth: 420, gap: 20 },
  headingBlock: { alignItems: 'center', gap: 7 },
  kicker: { fontSize: 16, letterSpacing: 3, fontWeight: '700', color: '#5F695C' },
  title: { fontSize: 28, fontWeight: '800', color: '#3C6B3C', textAlign: 'center' },
  subtitle: { fontSize: 16, color: '#5F695C', textAlign: 'center' },
  email: { fontSize: 18, fontWeight: '800', color: '#3C6B3C', textAlign: 'center' },
  card: { gap: 16, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 24, padding: 20 },
  primaryButton: { width: '100%', borderRadius: 16, backgroundColor: '#3C6B3C', paddingVertical: 14, alignItems: 'center' },
  primaryButtonLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  inlineLink: { color: '#3C6B3C', fontSize: 14, fontWeight: '700' },
});
