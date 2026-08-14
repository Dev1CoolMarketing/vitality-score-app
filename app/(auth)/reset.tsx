import { useLocalSearchParams, Link } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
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
import * as Linking from 'expo-linking';
import { VITALITY_AUTH_BRAND_METADATA } from '@/lib/authEmailBrand';
import {
  getSupabaseClient,
  getSupabaseInitErrorMessage,
  getSupabaseUserFacingErrorMessage,
} from '@/lib/supabase';
import { recordStartupTrace } from '@/lib/startupTrace';
import { TRADEMARK_NAME } from '@/lib/branding';

function resolveResetErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message.trim();
    }
  }
  return 'Unable to update password. Please request a new reset link.';
}

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{
    token?: string;
    token_hash?: string;
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_code?: string;
    error_description?: string;
  }>();
  const initialAccessToken = useMemo(() => {
    if (typeof params.access_token === 'string') {
      return params.access_token;
    }
    if (typeof params.token === 'string') {
      return params.token;
    }
    return '';
  }, [params.access_token, params.token]);
  const initialRefreshToken = useMemo(
    () => (typeof params.refresh_token === 'string' ? params.refresh_token : ''),
    [params.refresh_token],
  );
  const [accessToken, setAccessToken] = useState(initialAccessToken);
  const [refreshToken, setRefreshToken] = useState(initialRefreshToken);
  const [tokenHash, setTokenHash] = useState(
    typeof params.token_hash === 'string' ? params.token_hash : '',
  );
  const [linkErrorCode, setLinkErrorCode] = useState<string>('');
  const [linkErrorDescription, setLinkErrorDescription] = useState<string>('');
  const [recoverySessionReady, setRecoverySessionReady] = useState(false);
  const [verifyingLink, setVerifyingLink] = useState(false);
  const verifyAttemptedRef = useRef(false);
  const url = Linking.useURL();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!url) {
      return;
    }
    const hash = url.split('#')[1] ?? '';
    if (!hash) {
      return;
    }
    if (typeof URLSearchParams === 'undefined') {
      return;
    }
    const hashParams = new URLSearchParams(hash);
    const accessFromUrl = hashParams.get('access_token') ?? '';
    const refreshFromUrl = hashParams.get('refresh_token') ?? '';
    const tokenHashFromUrl = hashParams.get('token_hash') ?? '';
    const errorCode = hashParams.get('error_code') ?? '';
    const errorDescription = hashParams.get('error_description') ?? '';
    if (accessFromUrl) {
      setAccessToken(accessFromUrl);
    }
    if (refreshFromUrl) {
      setRefreshToken(refreshFromUrl);
    }
    if (tokenHashFromUrl) {
      setTokenHash(tokenHashFromUrl);
    }
    if (errorCode) {
      setLinkErrorCode(errorCode);
    }
    if (errorDescription) {
      setLinkErrorDescription(errorDescription);
    }
  }, [url]);

  // Recovery via token_hash + verifyOtp establishes the session without a PKCE
  // code verifier, so it works on any device/browser (and when the email link is
  // opened on the web fallback rather than deep-linking into the app). The
  // send-email hook issues recovery links in exactly this shape.
  useEffect(() => {
    const hash = tokenHash.trim();
    if (!hash || verifyAttemptedRef.current) {
      return;
    }
    // The token is single-use, so this must fire exactly once even though the
    // effect re-runs when the deep-link URL resolves.
    verifyAttemptedRef.current = true;
    let cancelled = false;
    (async () => {
      setVerifyingLink(true);
      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          recordStartupTrace('reset_password_missing_supabase', {
            reason: getSupabaseInitErrorMessage(),
          });
          throw new Error(getSupabaseUserFacingErrorMessage());
        }
        const { error: verifyError } = await supabase.auth.verifyOtp({
          type: 'recovery',
          token_hash: hash,
        });
        if (verifyError) {
          throw verifyError;
        }
        if (!cancelled) {
          setRecoverySessionReady(true);
        }
      } catch {
        if (!cancelled) {
          // Surface as an expired link so the UI offers a fresh reset.
          setLinkErrorCode('otp_expired');
        }
      } finally {
        if (!cancelled) {
          setVerifyingLink(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tokenHash]);

  const tokensValid = accessToken.trim().length > 0 && refreshToken.trim().length > 0;
  const hasRecoveryAccess = recoverySessionReady || tokensValid;
  const isExpired =
    (linkErrorCode || params.error_code || '').toLowerCase() === 'otp_expired' ||
    ((linkErrorDescription || params.error_description || '').toLowerCase().includes('expired'));
  const passwordValid = password.length >= 8;
  const passwordsMatch = password && password === confirmPassword;
  const disabled =
    loading || verifyingLink || isExpired || !hasRecoveryAccess || !passwordValid || !passwordsMatch;

  const handleSubmit = async () => {
    if (isExpired) {
      setError('Reset link has expired. Please request a new one.');
      return;
    }
    if (!hasRecoveryAccess) {
      setError('Reset link has expired. Please request a new one.');
      return;
    }
    if (!passwordValid) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (!passwordsMatch) {
      setError('Passwords must match.');
      return;
    }
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        recordStartupTrace('reset_password_missing_supabase', {
          reason: getSupabaseInitErrorMessage(),
        });
        throw new Error(getSupabaseUserFacingErrorMessage());
      }
      // token_hash links already established the recovery session via verifyOtp;
      // only the implicit access_token/refresh_token links need setSession here.
      if (!recoverySessionReady) {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: accessToken.trim(),
          refresh_token: refreshToken.trim(),
        });
        if (sessionError) {
          throw sessionError;
        }
      }
      const { error: updateError } = await supabase.auth.updateUser({
        password,
        data: VITALITY_AUTH_BRAND_METADATA,
      });
      if (updateError) {
        throw updateError;
      }
      setSuccess('Password updated. You can sign in now.');
    } catch (err) {
      setError(resolveResetErrorMessage(err));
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
            <Text style={styles.title}>Reset password</Text>
            <Text style={styles.subtitle}>Use the link from your email to set a new password.</Text>
          </View>

          <View style={styles.card}>
            {verifyingLink ? (
              <View style={styles.fieldBlock}>
                <ActivityIndicator color="#3C6B3C" />
                <Text style={styles.subtitle}>Verifying your reset link…</Text>
              </View>
            ) : isExpired || !hasRecoveryAccess ? (
              <View style={styles.fieldBlock}>
                <Text style={styles.errorText}>
                  Reset link has expired. Please request a new one.
                </Text>
                <Link href="/(auth)/forgot">
                  <Text style={styles.footerLink}>Request new reset link</Text>
                </Link>
              </View>
            ) : (
              <>
                <View style={styles.fieldBlock}>
                  <Text style={styles.label}>New password</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="••••••••"
                    placeholderTextColor="#5F695C"
                    autoCapitalize="none"
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                  />
                  {!passwordValid && password.length > 0 ? (
                    <Text style={styles.errorText}>Password must be at least 8 characters.</Text>
                  ) : null}
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={styles.label}>Confirm password</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="••••••••"
                    placeholderTextColor="#5F695C"
                    autoCapitalize="none"
                    secureTextEntry
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                  {!passwordsMatch && confirmPassword.length > 0 ? (
                    <Text style={styles.errorText}>Passwords must match.</Text>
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
                    <Text style={styles.primaryButtonLabel}>Update password</Text>
                  )}
                </Pressable>
              </>
            )}
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Ready to sign in?</Text>
            <Link href="/(auth)/login">
              <Text style={styles.footerLink}>Back to login</Text>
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
});
