import * as SecureStore from 'expo-secure-store';

export type AppThemeMode = 'light' | 'dark';

const THEME_PREFERENCE_KEY = 'app-theme-preference';

export async function readThemePreference(): Promise<AppThemeMode | null> {
  const value = await SecureStore.getItemAsync(THEME_PREFERENCE_KEY);
  return value === 'dark' || value === 'light' ? value : null;
}

export async function writeThemePreference(mode: AppThemeMode) {
  await SecureStore.setItemAsync(THEME_PREFERENCE_KEY, mode);
}
