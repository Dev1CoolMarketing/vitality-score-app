import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import {
  getSupabaseClient,
  getSupabaseInitErrorMessage,
  getSupabaseUserFacingErrorMessage,
} from '@/lib/supabase';
import { recordStartupTrace } from '@/lib/startupTrace';
import { TRADEMARK_NAME } from '@/lib/branding';

type VerifyStatus = 'loading' | 'success' | 'error';

type EmailOtpType = 'signup' | 'email' | 'recovery' | 'invite' | 'magiclink' | 'email_change';
const EMAIL_OTP_TYPES: readonly EmailOtpType[] = [
  'signup', 'email', 'recovery', 'invite', 'magiclink', 'email_change',
];

const normalizeOtpType = (value: string): EmailOtpType => {
  const normalized = value.trim().toLowerCase();
  return (EMAIL_OTP_TYPES as readonly string[]).includes(normalized)
    ? (normalized as EmailOtpType)
    : 'signup';
};

const resolveVerifyErrorMessage = (value: unknown) => {
  const code = typeof value === 'object' && value && 'code' in value
    ? String((value as { code?: unknown }).code ?? '').toLowerCase()
    : '';
  const text = (typeof value === 'object' && value && 'message' in value
    ? String((value as { message?: unknown }).message ?? '')
    : typeof value === 'string' ? value : '').replace(/\+/g, ' ').toLowerCase();
  return code === 'otp_expired' || text.includes('expired') || text.includes('invalid')
    ? 'This link has expired or has already been used. If you already verified your email, sign in below; otherwise request a new link.'
    : 'Verification failed. Please request a new link.';
};

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    token?: string;
    token_hash?: string;
    type?: string;
    access_token?: string;
    refresh_token?: string;
    error_description?: string;
    error_code?: string;
  }>();
  const url = Linking.useURL();
  const [status, setStatus] = useState<VerifyStatus>('loading');
  const [message, setMessage] = useState('Confirming your email…');
  const [parsedUrl, setParsedUrl] = useState(false);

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
  const verifyAttemptedRef = useRef(false);
  const mountedRef = useRef(true);
  const [tokenHash, setTokenHash] = useState(
    typeof params.token_hash === 'string' ? params.token_hash : '',
  );
  const [otpType, setOtpType] = useState(typeof params.type === 'string' ? params.type : '');
  const [authError, setAuthError] = useState(
    typeof params.error_description === 'string'
      ? params.error_description
      : typeof params.error_code === 'string' ? params.error_code : '',
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    if (url === null) {
      setParsedUrl(true);
      return;
    }
    const hash = url.split('#')[1] ?? '';
    if (hash && typeof URLSearchParams !== 'undefined') {
      const hashParams = new URLSearchParams(hash);
      const accessFromUrl = hashParams.get('access_token') ?? '';
      const refreshFromUrl = hashParams.get('refresh_token') ?? '';
      const tokenHashFromUrl = hashParams.get('token_hash') ?? '';
      const typeFromUrl = hashParams.get('type') ?? '';
      const errorFromUrl = hashParams.get('error_description') ?? hashParams.get('error_code') ?? '';
      if (accessFromUrl) {
        setAccessToken(accessFromUrl);
      }
      if (refreshFromUrl) {
        setRefreshToken(refreshFromUrl);
      }
      if (tokenHashFromUrl) setTokenHash(tokenHashFromUrl);
      if (typeFromUrl) setOtpType(typeFromUrl);
      if (errorFromUrl) setAuthError(errorFromUrl);
    }
    setParsedUrl(true);
  }, [url]);

  useEffect(() => {
    const verify = async () => {
      const code = typeof params.code === 'string' ? params.code.trim() : '';
      const hash = tokenHash.trim();
      const access = accessToken.trim();
      const refresh = refreshToken.trim();
      const error = authError.trim();

      if (!code && !hash && !error && !parsedUrl) {
        return;
      }
      if (error) {
        setStatus('error');
        setMessage(resolveVerifyErrorMessage(error));
        return;
      }
      if (!code && !hash && (!access || !refresh)) {
        setStatus('error');
        setMessage('Verification link is missing or incomplete.');
        return;
      }
      if (verifyAttemptedRef.current) return;
      verifyAttemptedRef.current = true;

      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          recordStartupTrace('verify_missing_supabase', {
            reason: getSupabaseInitErrorMessage(),
          });
          throw new Error(getSupabaseUserFacingErrorMessage());
        }
        if (hash) {
          const { error: verifyError } = await supabase.auth.verifyOtp({
            type: normalizeOtpType(otpType),
            token_hash: hash,
          });
          if (verifyError) throw verifyError;
        } else if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) throw exchangeError;
        } else {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: access,
            refresh_token: refresh,
          });
          if (sessionError) throw sessionError;
        }

        await supabase.auth.signOut();
        if (!mountedRef.current) return;
        setStatus('success');
        setMessage('Email verified. Please sign back in to continue.');
      } catch (verifyError) {
        if (!mountedRef.current) return;
        setStatus('error');
        setMessage(resolveVerifyErrorMessage(verifyError));
      }
    };

    void verify();
  }, [accessToken, authError, otpType, parsedUrl, params.code, refreshToken, tokenHash]);

  return (
    <View style={styles.page}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.cardShell}>
          <View style={styles.headingBlock}>
            <Text style={styles.kicker}>{TRADEMARK_NAME}</Text>
            <Text style={styles.title}>
              {status === 'success' ? 'Email verified' : status === 'error' ? 'Verification failed' : 'Verifying…'}
            </Text>
            <Text style={styles.subtitle}>{message}</Text>
          </View>

          {status === 'loading' ? (
            <View style={styles.card}>
              <ActivityIndicator color="#3C6B3C" />
            </View>
          ) : null}

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Ready to sign in?</Text>
            <Link href="/(auth)/login">
              <Text style={styles.footerLink}>Back to login</Text>
            </Link>
          </View>
          <View style={styles.footerRow}>
            <Link href="/(auth)/resend-verification">
              <Text style={styles.footerLink}>Resend verification email</Text>
            </Link>
          </View>
        </View>
      </ScrollView>
    </View>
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
    alignItems: 'center',
    shadowColor: '#0F140E',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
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
