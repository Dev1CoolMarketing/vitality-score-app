import { Platform } from 'react-native';

import { requireSupabaseClient } from '@/lib/supabase';

/**
 * Both providers are native modules, and `expo-apple-authentication` pulls in a native
 * view manager the moment it is imported. Loading them lazily keeps this module safe to
 * import from anywhere -- the web bundle, and the jest environment, neither of which can
 * instantiate native views. Nothing here is loaded until a button is actually rendered
 * or tapped.
 */
type AppleModule = typeof import('expo-apple-authentication');
type GoogleModule = typeof import('@react-native-google-signin/google-signin');

function loadApple(): AppleModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('expo-apple-authentication') as AppleModule;
  } catch {
    return null;
  }
}

function loadGoogle(): GoogleModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('@react-native-google-signin/google-signin') as GoogleModule;
  } catch {
    return null;
  }
}

export type SocialProvider = 'apple' | 'google';

/**
 * Raised when the person backs out of the provider sheet. Callers should treat this as a
 * no-op rather than an error -- surfacing "sign in failed" after someone deliberately hit
 * cancel is the classic OAuth papercut.
 */
export class SocialSignInCancelledError extends Error {
  constructor() {
    super('Sign-in cancelled');
    this.name = 'SocialSignInCancelledError';
  }
}

const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';

/**
 * Which buttons to render. Apple's is iOS-only (`isAvailableAsync` is false on older iOS
 * and always false on Android), and Google's is pointless without a configured client id,
 * so an unconfigured build shows no dead buttons rather than ones that error on tap.
 */
export async function getAvailableProviders(): Promise<SocialProvider[]> {
  if (Platform.OS === 'web') {
    // Web still uses the cookie endpoints; the native id-token flow does not apply.
    return [];
  }

  const providers: SocialProvider[] = [];

  if (Platform.OS === 'ios') {
    try {
      const apple = loadApple();
      if (apple && (await apple.isAvailableAsync())) {
        providers.push('apple');
      }
    } catch {
      // Treat a probe failure as "not available" -- never block the screen on it.
    }
  }

  // The web client id is what Supabase validates the id token's audience against, so it is
  // required on both platforms; the iOS client id is additionally needed on iOS.
  const googleConfigured =
    Boolean(GOOGLE_WEB_CLIENT_ID) && (Platform.OS !== 'ios' || Boolean(GOOGLE_IOS_CLIENT_ID));
  if (googleConfigured) {
    providers.push('google');
  }

  return providers;
}

/**
 * Apple's own button component, loaded lazily like the rest of the module.
 *
 * This is not a style preference: the App Store Guidelines REQUIRE this component to start
 * the Sign in with Apple flow rather than a custom button, and expo-apple-authentication's
 * own docs say so. A hand-rolled black button with a text label is a review risk.
 *
 * Returns null when the module cannot load (web, jest), so callers can fall back or render
 * nothing. Only render it when `getAvailableProviders()` includes 'apple'.
 */
export function getAppleButton(): {
  Button: AppleModule['AppleAuthenticationButton'];
  Type: AppleModule['AppleAuthenticationButtonType'];
  Style: AppleModule['AppleAuthenticationButtonStyle'];
} | null {
  const apple = loadApple();
  if (!apple?.AppleAuthenticationButton) {
    return null;
  }
  return {
    Button: apple.AppleAuthenticationButton,
    Type: apple.AppleAuthenticationButtonType,
    Style: apple.AppleAuthenticationButtonStyle,
  };
}

let googleConfigured = false;

function configureGoogle(google: GoogleModule) {
  if (googleConfigured) return;
  google.GoogleSignin.configure({
    webClientId: GOOGLE_WEB_CLIENT_ID,
    iosClientId: GOOGLE_IOS_CLIENT_ID || undefined,
    scopes: ['profile', 'email'],
  });
  googleConfigured = true;
}

type IdTokenResult = {
  idToken: string;
  /** Apple only returns the name on the FIRST authorization, so capture it there or lose it. */
  fullName?: string | null;
};

async function getAppleIdToken(): Promise<IdTokenResult> {
  const apple = loadApple();
  if (!apple) {
    throw new Error('Apple sign-in is unavailable in this build.');
  }

  let credential: Awaited<ReturnType<AppleModule['signInAsync']>>;
  try {
    credential = await apple.signInAsync({
      requestedScopes: [
        apple.AppleAuthenticationScope.FULL_NAME,
        apple.AppleAuthenticationScope.EMAIL,
      ],
    });
  } catch (error) {
    if ((error as { code?: string })?.code === 'ERR_REQUEST_CANCELED') {
      throw new SocialSignInCancelledError();
    }
    throw error;
  }

  if (!credential.identityToken) {
    throw new Error('Apple did not return an identity token.');
  }

  const name = [credential.fullName?.givenName, credential.fullName?.familyName]
    .filter(Boolean)
    .join(' ')
    .trim();

  return { idToken: credential.identityToken, fullName: name || null };
}

async function getGoogleIdToken(): Promise<IdTokenResult> {
  const google = loadGoogle();
  if (!google) {
    throw new Error('Google sign-in is unavailable in this build.');
  }

  configureGoogle(google);
  await google.GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  const response = await google.GoogleSignin.signIn();
  if (google.isCancelledResponse(response)) {
    throw new SocialSignInCancelledError();
  }
  if (!google.isSuccessResponse(response)) {
    throw new Error('Google sign-in did not complete.');
  }

  const idToken = response.data.idToken;
  if (!idToken) {
    throw new Error('Google did not return an identity token.');
  }

  const name = response.data.user?.name?.trim();
  return { idToken, fullName: name || null };
}

/**
 * Runs the provider flow and exchanges the resulting id token for a Supabase session.
 *
 * We use `signInWithIdToken` rather than `signInWithOAuth` deliberately: the Supabase
 * clients here are created with `persistSession: false` and no storage adapter, so the
 * redirect flow has nowhere to keep its PKCE verifier. Handing over a provider-issued id
 * token skips the browser round trip entirely and keeps the app in control of the session.
 */
export async function signInWithProvider(provider: SocialProvider) {
  const { idToken, fullName } =
    provider === 'apple' ? await getAppleIdToken() : await getGoogleIdToken();

  const supabase = requireSupabaseClient();
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider,
    token: idToken,
  });

  if (error || !data.session) {
    throw new Error(error?.message ?? 'Unable to complete sign-in.');
  }

  return { session: data.session, fullName };
}

/** Best-effort provider sign-out so the next attempt re-prompts for an account. */
export async function signOutFromProviders() {
  try {
    await loadGoogle()?.GoogleSignin.signOut();
  } catch {
    // Not signed in with Google, or Google not configured -- nothing to undo.
  }
}
