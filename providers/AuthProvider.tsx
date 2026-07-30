import type { ReactNode } from 'react';
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import type { AuthUser, LoginRequest, RegisterCustomerRequest } from '@tshots/shared/auth';
import { authApi } from '@/lib/api/auth';
import { pushDevicesApi } from '@/lib/api/pushDevices';
import { VITALITY_AUTH_BRAND_METADATA } from '@/lib/authEmailBrand';
import { resolveAuthRedirect } from '@/lib/authRedirect';
import { ApiError, COOKIE_AUTH_TOKEN } from '@/lib/api/client';
import {
  customersApi,
  type CustomerFavoriteStore,
  type CustomerProfileMutationResponse,
  type CustomerProfileRecord,
} from '@/lib/api/customers';
import {
  getSupabaseClient,
  getSupabaseInitErrorMessage,
  getSupabaseUserFacingErrorMessage,
} from '@/lib/supabase';
import { clearCurrentPushToken, getCurrentPushToken } from '@/lib/pushNotificationSession';
import { getTraceErrorDetails, recordStartupTrace } from '@/lib/startupTrace';
import { clearTokens, readTokens, saveTokens, StoredTokens } from '@/lib/storage/tokenStorage';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  login: (payload: LoginRequest, options?: { name?: string; birthYear?: number }) => Promise<void>;
  register: (payload: RegisterCustomerRequest) => Promise<{ requiresVerification: boolean }>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  customerFavorites: CustomerFavoriteStore[];
  toggleFavorite: (storeId: string) => Promise<void>;
  refreshCustomerData: () => Promise<void>;
  createCustomerProfile: (payload: {
    name: string;
    birthYear: number;
  }) => Promise<CustomerProfileMutationResponse>;
  regenerateCustomerUsername: () => Promise<CustomerProfileRecord>;
}

type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  accessTokenExpiresAt?: number;
  refreshTokenExpiresAt?: number;
};

const unauthenticatedState: AuthState = {
  status: 'unauthenticated',
  user: null,
  accessToken: null,
  refreshToken: null,
};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export class CustomerProfileRequiredError extends Error {
  code = 'CUSTOMER_PROFILE_REQUIRED';
  constructor() {
    super('Customer profile required');
    this.name = 'CustomerProfileRequiredError';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const isWeb = Platform.OS === 'web';
  const [state, setState] = useState<AuthState>({ ...unauthenticatedState, status: 'loading' });
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [customerFavorites, setCustomerFavorites] = useState<CustomerFavoriteStore[]>([]);

  const loadCustomerData = useCallback(
    async (accessToken: string, user?: AuthUser | null, options?: { force?: boolean }) => {
      const shouldLoad = options?.force || user?.role === 'customer' || Boolean(user?.customerProfile);
      if (!shouldLoad) {
        setCustomerFavorites([]);
        setState((prev) => (prev.user ? { ...prev, user: { ...prev.user, customerProfile: null } } : prev));
        return;
      }
      try {
        const data = await customersApi.me(accessToken);
        setCustomerFavorites(data.favorites);
        setState((prev) =>
          prev.user
            ? {
                ...prev,
                user: {
                  ...prev.user,
                  customerProfile: {
                    username: data.profile.username,
                    name: data.profile.name ?? null,
                    birthYear: data.profile.birthYear,
                    vitalityPreferences: data.profile.vitalityPreferences ?? null,
                  },
                },
              }
            : prev,
        );
      } catch {
        if (__DEV__) {
          console.warn('Failed to load customer profile');
        }
      }
    },
    [],
  );

  const applyNativeSession = useCallback(
    async (session: Session, profile: AuthUser) => {
      const accessTokenExpiresAt = session.expires_at
        ? session.expires_at * 1000
        : Date.now() + 60 * 60 * 1000;
      const tokens: StoredTokens = {
        accessToken: session.access_token,
        refreshToken: session.refresh_token ?? '',
        accessTokenExpiresAt,
        refreshTokenExpiresAt: accessTokenExpiresAt + 1000 * 60 * 60 * 24 * 30,
      };
      await saveTokens(tokens);
      setState({
        status: 'authenticated',
        user: profile,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        accessTokenExpiresAt: tokens.accessTokenExpiresAt,
        refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
      });
      await loadCustomerData(session.access_token, profile);
    },
    [loadCustomerData],
  );

  const applyWebSession = useCallback(
    async (profile: AuthUser, accessTokenExpiresIn?: number) => {
      const ttlSeconds = accessTokenExpiresIn && accessTokenExpiresIn > 0 ? accessTokenExpiresIn : 60 * 60;
      const accessTokenExpiresAt = Date.now() + ttlSeconds * 1000;
      setState({
        status: 'authenticated',
        user: profile,
        accessToken: COOKIE_AUTH_TOKEN,
        refreshToken: null,
        accessTokenExpiresAt,
        refreshTokenExpiresAt: accessTokenExpiresAt + 1000 * 60 * 60 * 24 * 30,
      });
      await loadCustomerData(COOKIE_AUTH_TOKEN, profile);
    },
    [loadCustomerData],
  );

  const clearSession = useCallback(async () => {
    if (refreshTimer.current) {
      clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
    }
    await clearTokens();
    setCustomerFavorites([]);
    setState({ ...unauthenticatedState });
  }, []);

  const refreshSession = useCallback(async () => {
    if (isWeb) {
      try {
        const session = await authApi.webRefresh();
        await applyWebSession(session.user, session.accessTokenExpiresIn);
      } catch {
        await clearSession();
      }
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      recordStartupTrace('auth_refresh_session_skipped_missing_supabase', {
        reason: getSupabaseInitErrorMessage(),
      });
      await clearSession();
      return;
    }
    if (!state.refreshToken) {
      await clearSession();
      return;
    }
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: state.refreshToken });
    if (error || !data.session) {
      await clearSession();
      return;
    }
    const profile = await authApi.me(data.session.access_token);
    await applyNativeSession(data.session, profile);
  }, [applyNativeSession, applyWebSession, clearSession, isWeb, state.refreshToken]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      recordStartupTrace('auth_bootstrap_started', { platform: isWeb ? 'web' : 'native' });
      if (isWeb) {
        try {
          const session = await authApi.webSession();
          if (!cancelled) {
            await applyWebSession(session.user, session.accessTokenExpiresIn);
          }
        } catch {
          if (!cancelled) {
            setState({ ...unauthenticatedState });
          }
        }
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        recordStartupTrace('auth_bootstrap_missing_supabase', {
          reason: getSupabaseInitErrorMessage(),
        });
        if (!cancelled) {
          setState({ ...unauthenticatedState });
        }
        return;
      }

      const stored = await readTokens();
      if (!stored || cancelled) {
        if (!cancelled) {
          setState({ ...unauthenticatedState });
        }
        return;
      }

      try {
        const profile = await authApi.me(stored.accessToken);
        if (!cancelled) {
          setState({
            status: 'authenticated',
            user: profile,
            accessToken: stored.accessToken,
            refreshToken: stored.refreshToken,
            accessTokenExpiresAt: stored.accessTokenExpiresAt,
            refreshTokenExpiresAt: stored.refreshTokenExpiresAt,
          });
          await loadCustomerData(stored.accessToken, profile);
        }
      } catch (error) {
        recordStartupTrace('auth_bootstrap_failed', {
          ...getTraceErrorDetails(error),
          hasStoredToken: Boolean(stored?.accessToken),
        });
        if (__DEV__) {
          console.warn('[Auth] Bootstrap failed, attempting refresh');
        }
        if (error instanceof ApiError && error.status === 401) {
          try {
            const { data, error: refreshError } = await supabase.auth.refreshSession({
              refresh_token: stored.refreshToken,
            });
            if (refreshError || !data.session) {
              throw refreshError ?? new Error('Refresh session unavailable');
            }
            if (!cancelled) {
              const profile = await authApi.me(data.session.access_token);
              await applyNativeSession(data.session, profile);
            }
          } catch {
            if (!cancelled) {
              if (__DEV__) {
                console.warn('[Auth] Refresh failed, clearing session');
              }
              await clearSession();
            }
          }
        } else if (!cancelled) {
          if (__DEV__) {
            console.warn('[Auth] Unexpected bootstrap error, clearing session');
          }
          await clearSession();
        }
      }
    })();

    return () => {
      cancelled = true;
      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current);
      }
    };
  }, [applyNativeSession, applyWebSession, clearSession, isWeb, loadCustomerData]);

  useEffect(() => {
    if (refreshTimer.current) {
      clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
    }

    if (state.status !== 'authenticated' || !state.accessTokenExpiresAt) {
      return;
    }

    const refreshInMs = Math.max(state.accessTokenExpiresAt - Date.now() - 30_000, 5_000);
    refreshTimer.current = setTimeout(() => {
      refreshSession().catch(() => {
        clearSession();
      });
    }, refreshInMs);

    return () => {
      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = null;
      }
    };
  }, [state.status, state.accessTokenExpiresAt, refreshSession, clearSession]);

  const login = useCallback(
    async (payload: LoginRequest, options?: { name?: string; birthYear?: number }) => {
      const normalizedPayload = {
        ...payload,
        email: payload.email.trim().toLowerCase(),
      };
      const profileInputName = options?.name?.trim();
      const profileInputBirthYear = options?.birthYear;

      if (isWeb) {
        const session = await authApi.webLogin(normalizedPayload);
        let profile = session.user;
        if (!profile.customerProfile && profileInputName && profileInputBirthYear) {
          await customersApi.createProfile(COOKIE_AUTH_TOKEN, {
            name: profileInputName,
            birthYear: profileInputBirthYear,
          });
          profile = await authApi.me(COOKIE_AUTH_TOKEN);
        }
        await applyWebSession(profile, session.accessTokenExpiresIn);
        if (!profile.customerProfile) {
          throw new CustomerProfileRequiredError();
        }
        return;
      }
      const supabase = getSupabaseClient();
      if (!supabase) {
        recordStartupTrace('auth_login_missing_supabase', {
          reason: getSupabaseInitErrorMessage(),
        });
        throw new Error(getSupabaseUserFacingErrorMessage());
      }
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedPayload.email,
        password: normalizedPayload.password,
      });
      if (error || !data.session) {
        throw new Error(error?.message ?? 'Unable to sign in');
      }

      let profile = await authApi.me(data.session.access_token);
      if (!profile.customerProfile && profileInputName && profileInputBirthYear) {
        await customersApi.createProfile(data.session.access_token, {
          name: profileInputName,
          birthYear: profileInputBirthYear,
        });
        profile = await authApi.me(data.session.access_token);
      }

      await applyNativeSession(data.session, profile);
      if (!profile.customerProfile) {
        throw new CustomerProfileRequiredError();
      }
    },
    [applyNativeSession, applyWebSession, isWeb],
  );

  const register = useCallback(
    async (payload: RegisterCustomerRequest) => {
      if (!payload.termsAccepted) {
        throw new Error('Terms agreement is required');
      }
      const normalizedPayload = {
        ...payload,
        email: payload.email.trim().toLowerCase(),
        termsVersion: payload.termsVersion.trim(),
        termsAcceptedAt: payload.termsAcceptedAt ?? new Date().toISOString(),
      };
      const redirectTo = resolveAuthRedirect('verify', process.env.EXPO_PUBLIC_REDIRECT_URL);
      if (isWeb) {
        const response = await authApi.webRegister({ ...normalizedPayload, redirectTo });
        if (response.requiresVerification) {
          return { requiresVerification: true };
        }
        const profile = response.user ?? (await authApi.me(COOKIE_AUTH_TOKEN));
        await applyWebSession(profile, response.accessTokenExpiresIn);
        return { requiresVerification: false };
      }
      const supabase = getSupabaseClient();
      if (!supabase) {
        recordStartupTrace('auth_register_missing_supabase', {
          reason: getSupabaseInitErrorMessage(),
        });
        throw new Error(getSupabaseUserFacingErrorMessage());
      }
      const { data, error } = await supabase.auth.signUp({
        email: normalizedPayload.email,
        password: normalizedPayload.password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            ...VITALITY_AUTH_BRAND_METADATA,
            role: 'customer',
            birth_year: normalizedPayload.birthYear,
            terms_accepted: true,
            terms_version: normalizedPayload.termsVersion,
            terms_accepted_at: normalizedPayload.termsAcceptedAt,
          },
        },
      });
      if (error) {
        throw new Error(error.message ?? 'Unable to create your account');
      }
      if (data.user?.identities?.length === 0) {
        throw new Error('An account with this email already exists. Try signing in instead.');
      }
      if (!data.session) {
        return { requiresVerification: true };
      }

      const profile = await authApi.me(data.session.access_token);
      await applyNativeSession(data.session, profile);
      return { requiresVerification: false };
    },
    [applyNativeSession, applyWebSession, isWeb],
  );

  const resendVerification = useCallback(
    async (email: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) {
        throw new Error('Email is required');
      }

      const redirectTo = resolveAuthRedirect('verify', process.env.EXPO_PUBLIC_REDIRECT_URL);
      if (isWeb) {
        await authApi.webResendVerification({ email: normalizedEmail, redirectTo });
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        recordStartupTrace('auth_resend_missing_supabase', {
          reason: getSupabaseInitErrorMessage(),
        });
        throw new Error(getSupabaseUserFacingErrorMessage());
      }

      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: normalizedEmail,
        options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
      });
      if (error) {
        throw new Error(error.message ?? 'Unable to resend verification email');
      }
    },
    [isWeb],
  );

  const logout = useCallback(async () => {
    const pushToken = getCurrentPushToken();

    if (isWeb) {
      try {
        await authApi.webLogout();
      } catch {
        if (__DEV__) {
          console.warn('Failed to sign out of web session');
        }
      }
      await clearSession();
      clearCurrentPushToken();
      return;
    }

    if (state.accessToken && pushToken) {
      try {
        await pushDevicesApi.unregister(state.accessToken, { token: pushToken });
      } catch {
        if (__DEV__) {
          console.warn('Failed to unregister push token');
        }
      }
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      recordStartupTrace('auth_logout_missing_supabase', {
        reason: getSupabaseInitErrorMessage(),
      });
      await clearSession();
      clearCurrentPushToken();
      return;
    }
    try {
      await supabase.auth.signOut();
    } catch {
      if (__DEV__) {
        console.warn('Failed to sign out of Supabase');
      }
    }
    await clearSession();
    clearCurrentPushToken();
  }, [clearSession, isWeb, state.accessToken]);

  const refreshCustomerData = useCallback(async () => {
    if (state.status !== 'authenticated' || !state.accessToken) {
      return;
    }
    await loadCustomerData(state.accessToken, state.user);
  }, [loadCustomerData, state.accessToken, state.status, state.user]);

  const createCustomerProfile = useCallback(
    async (payload: { name: string; birthYear: number }) => {
      if (state.status !== 'authenticated' || !state.accessToken) {
        throw new Error('Login required');
      }
      const response = await customersApi.createProfile(state.accessToken, {
        name: payload.name.trim(),
        birthYear: payload.birthYear,
      });
      await loadCustomerData(state.accessToken, state.user, { force: true });
      return response;
    },
    [loadCustomerData, state.accessToken, state.status, state.user],
  );

  const regenerateCustomerUsername = useCallback(async () => {
    if (state.status !== 'authenticated' || !state.accessToken) {
      throw new Error('Login required');
    }
    const response = await customersApi.regenerateUsername(state.accessToken);
    await loadCustomerData(state.accessToken, state.user, { force: true });
    return response;
  }, [loadCustomerData, state.accessToken, state.status, state.user]);

  const toggleFavorite = useCallback(
    async (storeId: string) => {
      if (state.status !== 'authenticated' || !state.accessToken || !state.user?.customerProfile) {
        throw new Error('Customer login required');
      }
      const isFavorite = customerFavorites.some((favorite) => favorite.id === storeId);
      const updated = isFavorite
        ? await customersApi.removeFavorite(state.accessToken, storeId)
        : await customersApi.addFavorite(state.accessToken, storeId);
      setCustomerFavorites(updated);
    },
    [customerFavorites, state.accessToken, state.status, state.user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status: state.status,
      user: state.user,
      accessToken: state.accessToken,
      login,
      register,
      resendVerification,
      logout,
      refreshSession,
      customerFavorites,
      toggleFavorite,
      refreshCustomerData,
      createCustomerProfile,
      regenerateCustomerUsername,
    }),
    [
      customerFavorites,
      login,
      logout,
      refreshCustomerData,
      refreshSession,
      resendVerification,
      state.accessToken,
      state.status,
      state.user,
      register,
      toggleFavorite,
      createCustomerProfile,
      regenerateCustomerUsername,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
