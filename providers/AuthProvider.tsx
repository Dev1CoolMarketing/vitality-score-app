import type { ReactNode } from 'react';
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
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
  requireSupabaseClient,
} from '@/lib/supabase';
import { clearCurrentPushToken, getCurrentPushToken } from '@/lib/pushNotificationSession';
import { getTraceErrorDetails, recordStartupTrace } from '@/lib/startupTrace';
import { clearTokens, readTokens, saveTokens, StoredTokens } from '@/lib/storage/tokenStorage';
import {
  signInWithProvider,
  signOutFromProviders,
  type SocialProvider,
} from '@/lib/auth/socialSignIn';
import { TERMS_AND_SERVICES_VERSION } from '@/lib/termsAndServicesContent';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  accessToken: string | null;
  login: (payload: LoginRequest, options?: { name?: string; birthYear?: number }) => Promise<void>;
  register: (payload: RegisterCustomerRequest) => Promise<{ requiresVerification: boolean }>;
  signInWithSocial: (provider: SocialProvider) => Promise<void>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  customerFavorites: CustomerFavoriteStore[];
  toggleFavorite: (storeId: string) => Promise<void>;
  refreshCustomerData: () => Promise<void>;
  createCustomerProfile: (payload: {
    name: string;
    birthYear: number;
    username?: string;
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

const initialAuthState: AuthState = {
  ...unauthenticatedState,
  status: 'loading',
};

const DEFAULT_NATIVE_ACCESS_TOKEN_TTL_MS = 60 * 60 * 1000;
const DEFAULT_NATIVE_REFRESH_TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const ACCESS_TOKEN_REFRESH_BUFFER_MS = 2 * 60 * 1000;
const BOOTSTRAP_REFRESH_BUFFER_MS = 30 * 1000;

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export class CustomerProfileRequiredError extends Error {
  code = 'CUSTOMER_PROFILE_REQUIRED';
  constructor() {
    super('Customer profile required');
    this.name = 'CustomerProfileRequiredError';
  }
}

function getNativeAccessTokenExpiresAt(session: Session) {
  return session.expires_at ? session.expires_at * 1000 : Date.now() + DEFAULT_NATIVE_ACCESS_TOKEN_TTL_MS;
}

function createStoredTokens(session: Session, profile: AuthUser): StoredTokens {
  const accessTokenExpiresAt = getNativeAccessTokenExpiresAt(session);
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token ?? '',
    accessTokenExpiresAt,
    refreshTokenExpiresAt: accessTokenExpiresAt + DEFAULT_NATIVE_REFRESH_TOKEN_TTL_MS,
    user: profile,
  };
}

function createAuthenticatedState(stored: StoredTokens): AuthState {
  if (!stored.user) {
    throw new Error('Stored native session is missing a user snapshot');
  }
  return {
    status: 'authenticated',
    user: stored.user,
    accessToken: stored.accessToken,
    refreshToken: stored.refreshToken,
    accessTokenExpiresAt: stored.accessTokenExpiresAt,
    refreshTokenExpiresAt: stored.refreshTokenExpiresAt,
  };
}

function getErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object' || !('status' in error)) {
    return undefined;
  }
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : undefined;
}

function hasInvalidAuthStatus(error: unknown) {
  const status = getErrorStatus(error);
  return status === 400 || status === 401 || status === 403;
}

function isAccessTokenNearExpiry(expiresAt?: number, bufferMs = ACCESS_TOKEN_REFRESH_BUFFER_MS) {
  return !expiresAt || expiresAt - Date.now() <= bufferMs;
}

function isAccessTokenExpired(expiresAt?: number) {
  return !expiresAt || expiresAt <= Date.now();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const isWeb = Platform.OS === 'web';
  const [state, setState] = useState<AuthState>(initialAuthState);
  const stateRef = useRef<AuthState>(initialAuthState);
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshInFlight = useRef<Promise<void> | null>(null);

  const [customerFavorites, setCustomerFavorites] = useState<CustomerFavoriteStore[]>([]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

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

  const commitNativeStoredSession = useCallback(
    async (
      stored: StoredTokens,
      options?: {
        persist?: boolean;
        loadCustomerData?: boolean;
      },
    ) => {
      const nextState = createAuthenticatedState(stored);
      if (options?.persist !== false) {
        await saveTokens(stored);
      }
      stateRef.current = nextState;
      setState(nextState);
      if (options?.loadCustomerData !== false) {
        await loadCustomerData(stored.accessToken, stored.user!);
      }
    },
    [loadCustomerData],
  );

  const applyNativeSession = useCallback(
    async (
      session: Session,
      profile: AuthUser,
      options?: {
        loadCustomerData?: boolean;
      },
    ) => {
      await commitNativeStoredSession(createStoredTokens(session, profile), {
        persist: true,
        loadCustomerData: options?.loadCustomerData,
      });
    },
    [commitNativeStoredSession],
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
    refreshInFlight.current = null;
    await clearTokens();
    setCustomerFavorites([]);
    stateRef.current = { ...unauthenticatedState };
    setState({ ...unauthenticatedState });
  }, []);

  const refreshNativeSession = useCallback(
    async (options?: { reason?: string; storedTokens?: StoredTokens | null }) => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        recordStartupTrace('auth_refresh_session_skipped_missing_supabase', {
          reason: getSupabaseInitErrorMessage(),
          trigger: options?.reason ?? 'unknown',
        });
        throw new Error(getSupabaseUserFacingErrorMessage());
      }

      const stored = options?.storedTokens ?? (await readTokens());
      const currentState = stateRef.current;
      const refreshToken = currentState.refreshToken ?? stored?.refreshToken ?? null;
      const accessTokenExpiresAt = currentState.accessTokenExpiresAt ?? stored?.accessTokenExpiresAt;
      const fallbackUser = currentState.user ?? stored?.user ?? null;

      if (!refreshToken) {
        recordStartupTrace('auth_refresh_missing_refresh_token', {
          trigger: options?.reason ?? 'unknown',
          accessTokenExpired: isAccessTokenExpired(accessTokenExpiresAt),
        });
        if (isAccessTokenExpired(accessTokenExpiresAt)) {
          await clearSession();
        }
        return;
      }

      const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
      if (error || !data.session) {
        const refreshError = error ?? new Error('Refresh session unavailable');
        recordStartupTrace('auth_refresh_failed', {
          trigger: options?.reason ?? 'unknown',
          ...getTraceErrorDetails(refreshError),
        });
        // Only a rejected credential means the session is truly dead. Network or
        // server errors must not sign the user out.
        if (hasInvalidAuthStatus(refreshError)) {
          await clearSession();
        }
        throw refreshError;
      }

      try {
        const profile = await authApi.me(data.session.access_token);
        await applyNativeSession(data.session, profile);
      } catch (error) {
        recordStartupTrace('auth_refresh_profile_sync_failed', {
          trigger: options?.reason ?? 'unknown',
          ...getTraceErrorDetails(error),
        });
        if (error instanceof ApiError && error.status === 401) {
          await clearSession();
          throw error;
        }
        // The tokens refreshed fine; only the profile fetch failed. Keep the
        // refreshed session alive against the cached user snapshot.
        if (fallbackUser) {
          await applyNativeSession(data.session, fallbackUser, { loadCustomerData: false });
          return;
        }
        throw error;
      }
    },
    [applyNativeSession, clearSession],
  );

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
    // Coalesce overlapping refreshes: the scheduled timer and the foreground
    // listener can both fire at once and would otherwise race the same token.
    if (refreshInFlight.current) {
      return refreshInFlight.current;
    }
    const promise = refreshNativeSession({ reason: 'manual_refresh' }).finally(() => {
      if (refreshInFlight.current === promise) {
        refreshInFlight.current = null;
      }
    });
    refreshInFlight.current = promise;
    return promise;
  }, [applyWebSession, clearSession, isWeb, refreshNativeSession]);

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

      // Render the cached session immediately so a cold start doesn't flash the
      // login screen while authApi.me is in flight.
      if (stored.user && !cancelled) {
        await commitNativeStoredSession(stored, {
          persist: false,
          loadCustomerData: false,
        });
      }

      try {
        if (stored.refreshToken && isAccessTokenNearExpiry(stored.accessTokenExpiresAt, BOOTSTRAP_REFRESH_BUFFER_MS)) {
          await refreshNativeSession({
            reason: 'bootstrap_expiring_access_token',
            storedTokens: stored,
          });
          return;
        }
        const profile = await authApi.me(stored.accessToken);
        if (!cancelled) {
          await commitNativeStoredSession(
            {
              ...stored,
              user: profile,
            },
            { persist: true },
          );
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
            await refreshNativeSession({
              reason: 'bootstrap_unauthorized',
              storedTokens: stored,
            });
          } catch {
            // refreshNativeSession already cleared the session if the refresh
            // token itself was rejected; anything else keeps the cached session.
            if (!cancelled && __DEV__ && !stored.user) {
              console.warn('[Auth] Refresh failed and no cached user is available');
            }
          }
        } else if (!cancelled) {
          if (__DEV__) {
            console.warn('[Auth] Unexpected bootstrap error, retaining cached session');
          }
        }
      }
    })();

    return () => {
      cancelled = true;
      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current);
      }
    };
  }, [applyWebSession, clearSession, commitNativeStoredSession, isWeb, refreshNativeSession]);

  useEffect(() => {
    if (refreshTimer.current) {
      clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
    }

    if (state.status !== 'authenticated' || !state.accessTokenExpiresAt) {
      return;
    }

    const refreshInMs = Math.max(state.accessTokenExpiresAt - Date.now() - ACCESS_TOKEN_REFRESH_BUFFER_MS, 5_000);
    refreshTimer.current = setTimeout(() => {
      refreshSession().catch((error) => {
        recordStartupTrace('auth_scheduled_refresh_failed', getTraceErrorDetails(error));
      });
    }, refreshInMs);

    return () => {
      if (refreshTimer.current) {
        clearTimeout(refreshTimer.current);
        refreshTimer.current = null;
      }
    };
  }, [state.status, state.accessTokenExpiresAt, refreshSession, clearSession]);

  useEffect(() => {
    if (isWeb) {
      return;
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        return;
      }
      const currentState = stateRef.current;
      if (currentState.status !== 'authenticated') {
        return;
      }
      if (!isAccessTokenNearExpiry(currentState.accessTokenExpiresAt)) {
        return;
      }
      refreshSession().catch((error) => {
        recordStartupTrace('auth_foreground_refresh_failed', getTraceErrorDetails(error));
      });
    });

    return () => {
      subscription.remove();
    };
  }, [isWeb, refreshSession]);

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

  /**
   * Apple / Google sign-in.
   *
   * Two things this has to get right that password sign-in gets for free:
   *
   * 1. Terms acceptance. The register screen collects it; a provider sheet does not. The
   *    login screen states that continuing accepts the terms, and we record that here by
   *    writing it to the Supabase user metadata the backend already reads. The session
   *    minted by signInWithIdToken predates that write, so we refresh to get a token that
   *    actually carries it before calling /auth/me.
   * 2. Apple's name. It is returned on the FIRST authorization only -- never again -- so
   *    if we do not persist it now it is gone for good.
   */
  const signInWithSocial = useCallback(
    async (provider: SocialProvider) => {
      const { session, fullName } = await signInWithProvider(provider);

      const supabase = requireSupabaseClient();
      const metadata = (session.user?.user_metadata ?? {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = {};

      if (!metadata.terms_version || !metadata.terms_accepted_at) {
        patch.terms_version = TERMS_AND_SERVICES_VERSION;
        patch.terms_accepted_at = new Date().toISOString();
      }
      if (fullName && !metadata.full_name && !metadata.first_name) {
        patch.full_name = fullName;
      }

      let activeSession = session;
      if (Object.keys(patch).length > 0) {
        // auth-js RETURNS AuthError subclasses but THROWS on non-auth failures (network,
        // JSON). An uncaught throw here would abort a sign-in that already succeeded at
        // Supabase, leaving the user logged out with an opaque error. The metadata write
        // is best-effort; the session from signInWithIdToken is already usable.
        const { error: updateError } = await supabase.auth
          .updateUser({ data: patch })
          .catch((thrown: unknown) => ({ error: thrown as { message?: string } }));
        if (updateError) {
          // Terms acceptance is a compliance record, so a failure to write it must not be
          // silent even though it does not block sign-in.
          recordStartupTrace('social_terms_metadata_failed', {
            provider,
            reason: (updateError as { message?: string })?.message ?? 'unknown',
          });
        }
        if (!updateError) {
          const { data: refreshed } = await supabase.auth
            .refreshSession()
            .catch(() => ({ data: null }));
          if (refreshed?.session) {
            activeSession = refreshed.session;
          }
        }
      }

      const profile = await authApi.me(activeSession.access_token);
      await applyNativeSession(activeSession, profile);
      if (!profile.customerProfile) {
        throw new CustomerProfileRequiredError();
      }
    },
    [applyNativeSession],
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
    // Clear the Google session too, otherwise the next sign-in silently reuses the same
    // account instead of showing the picker -- confusing on a shared device.
    await signOutFromProviders();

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
    async (payload: { name: string; birthYear: number; username?: string }) => {
      if (state.status !== 'authenticated' || !state.accessToken) {
        throw new Error('Login required');
      }
      const response = await customersApi.createProfile(state.accessToken, {
        name: payload.name.trim(),
        birthYear: payload.birthYear,
        ...(payload.username ? { username: payload.username } : {}),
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
      signInWithSocial,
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
      signInWithSocial,
      toggleFavorite,
      createCustomerProfile,
      regenerateCustomerUsername,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
