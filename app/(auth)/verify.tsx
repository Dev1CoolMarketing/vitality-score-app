import { useEffect, useMemo, useState } from 'react';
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

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{
    code?: string;
    token?: string;
    access_token?: string;
    refresh_token?: string;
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
      if (accessFromUrl) {
        setAccessToken(accessFromUrl);
      }
      if (refreshFromUrl) {
        setRefreshToken(refreshFromUrl);
      }
    }
    setParsedUrl(true);
  }, [url]);

  useEffect(() => {
    let cancelled = false;
    const verify = async () => {
      const code = typeof params.code === 'string' ? params.code.trim() : '';
      const access = accessToken.trim();
      const refresh = refreshToken.trim();

      if (!code && !parsedUrl) {
        return;
      }
      if (!code && (!access || !refresh)) {
        setStatus('error');
        setMessage('Verification link is missing.');
        return;
      }

      try {
        const supabase = getSupabaseClient();
        if (!supabase) {
          recordStartupTrace('verify_missing_supabase', {
            reason: getSupabaseInitErrorMessage(),
          });
          throw new Error(getSupabaseUserFacingErrorMessage());
        }
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            throw error;
          }
        } else {
          const { error } = await supabase.auth.setSession({
            access_token: access,
            refresh_token: refresh,
          });
          if (error) {
            throw error;
          }
        }

        await supabase.auth.signOut();
        if (cancelled) {
          return;
        }
        setStatus('success');
        setMessage('Email verified! Please sign in to continue.');
      } catch {
        if (cancelled) {
          return;
        }
        setStatus('error');
        setMessage('Verification failed. Please request a new link.');
      }
    };

    verify();

    return () => {
      cancelled = true;
    };
  }, [accessToken, parsedUrl, params.code, refreshToken]);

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
