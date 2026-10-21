import { Platform } from 'react-native';

const mockIsAvailableAsync = jest.fn();

jest.mock('expo-apple-authentication', () => ({
  isAvailableAsync: (...args: unknown[]) => mockIsAvailableAsync(...args),
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signIn: jest.fn(), signOut: jest.fn() },
  isSuccessResponse: jest.fn(),
  isCancelledResponse: jest.fn(),
}));

jest.mock('@/lib/supabase', () => ({ requireSupabaseClient: jest.fn() }));

function loadModule() {
  let mod: typeof import('@/lib/auth/socialSignIn');
  jest.isolateModules(() => {
    mod = require('@/lib/auth/socialSignIn');
  });
  return mod!;
}

function setPlatform(os: 'ios' | 'android' | 'web') {
  Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true });
}

describe('getAvailableProviders', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    jest.clearAllMocks();
    mockIsAvailableAsync.mockResolvedValue(true);
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it('offers nothing on web, which uses the cookie endpoints instead', async () => {
    setPlatform('web');
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-id';
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-id';
    await expect(loadModule().getAvailableProviders()).resolves.toEqual([]);
  });

  it('offers nothing when no google ids are configured and apple is unavailable', async () => {
    setPlatform('android');
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    // An unconfigured build must render no buttons rather than ones that fail on tap.
    await expect(loadModule().getAvailableProviders()).resolves.toEqual([]);
  });

  it('does not offer apple on android', async () => {
    setPlatform('android');
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-id';
    delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    const providers = await loadModule().getAvailableProviders();
    expect(providers).toEqual(['google']);
    expect(mockIsAvailableAsync).not.toHaveBeenCalled();
  });

  it('requires the ios client id before offering google on ios', async () => {
    setPlatform('ios');
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-id';
    delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
    await expect(loadModule().getAvailableProviders()).resolves.toEqual(['apple']);
  });

  it('offers both on a fully configured ios build', async () => {
    setPlatform('ios');
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-id';
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-id';
    await expect(loadModule().getAvailableProviders()).resolves.toEqual(['apple', 'google']);
  });

  it('treats an apple availability probe failure as unavailable', async () => {
    setPlatform('ios');
    mockIsAvailableAsync.mockRejectedValue(new Error('boom'));
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'web-id';
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = 'ios-id';
    // A probe failure must never block the login screen.
    await expect(loadModule().getAvailableProviders()).resolves.toEqual(['google']);
  });
});
