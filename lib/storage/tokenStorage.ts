import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { AuthUser } from '@tshots/shared/auth';

const TOKEN_KEY = 'tmaps.auth.tokens';
const isWeb = Platform.OS === 'web';

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: number;
  refreshTokenExpiresAt: number;
  user?: AuthUser | null;
};

export async function saveTokens(tokens: StoredTokens) {
  if (isWeb) {
    return;
  }
  const payload = JSON.stringify(tokens);
  await SecureStore.setItemAsync(TOKEN_KEY, payload);
}

export async function readTokens(): Promise<StoredTokens | null> {
  if (isWeb) {
    return null;
  }
  const raw = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as StoredTokens;
  } catch {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return null;
  }
}

export async function clearTokens() {
  if (isWeb) {
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
