import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useColorScheme } from '@/hooks/useColorScheme';
import { readThemePreference, writeThemePreference, type AppThemeMode } from '@/lib/storage/themePreference';
import { DARK_MODE_ENABLED, getAppPalette, type AppPalette } from '@/lib/theme/appTheme';

type AppThemeContextValue = {
  palette: AppPalette;
  resolvedTheme: AppThemeMode;
  setThemeMode: (mode: AppThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
};

const defaultTheme: AppThemeMode = 'light';

export const AppThemeContext = createContext<AppThemeContextValue>({
  palette: getAppPalette(defaultTheme),
  resolvedTheme: defaultTheme,
  setThemeMode: async () => undefined,
  toggleTheme: async () => undefined,
});

type AppThemeProviderProps = {
  children: ReactNode;
};

export default function AppThemeProvider({ children }: AppThemeProviderProps) {
  const systemColorScheme = useColorScheme();
  const systemTheme: AppThemeMode = systemColorScheme === 'dark' ? 'dark' : 'light';
  const [resolvedTheme, setResolvedTheme] = useState<AppThemeMode>(systemTheme);
  const [hasStoredPreference, setHasStoredPreference] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const storedPreference = await readThemePreference();
        if (!active) return;
        if (storedPreference) {
          setResolvedTheme(storedPreference);
          setHasStoredPreference(true);
          return;
        }
        setResolvedTheme(systemTheme);
      } catch {
        if (!active) return;
        setResolvedTheme(systemTheme);
      }
    })();

    return () => {
      active = false;
    };
  }, [systemTheme]);

  useEffect(() => {
    if (hasStoredPreference) return;
    setResolvedTheme(systemTheme);
  }, [hasStoredPreference, systemTheme]);

  const setThemeMode = useCallback(async (mode: AppThemeMode) => {
    setResolvedTheme(mode);
    setHasStoredPreference(true);
    try {
      await writeThemePreference(mode);
    } catch {
      // Ignore persistence failures and keep the in-memory selection.
    }
  }, []);

  const toggleTheme = useCallback(async () => {
    await setThemeMode(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setThemeMode]);

  // While dark mode is disabled, always present the light theme to the app
  // regardless of system setting or any stored preference.
  const effectiveTheme: AppThemeMode = DARK_MODE_ENABLED ? resolvedTheme : 'light';

  const value = useMemo(
    () => ({
      palette: getAppPalette(effectiveTheme),
      resolvedTheme: effectiveTheme,
      setThemeMode,
      toggleTheme,
    }),
    [effectiveTheme, setThemeMode, toggleTheme],
  );

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}
