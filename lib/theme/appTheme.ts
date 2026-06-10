import { brandPalette } from '@tshots/design-system';

import type { AppThemeMode } from '@/lib/storage/themePreference';

// Dark mode is temporarily disabled app-wide until the full screen-by-screen
// color migration is done. Flip this to `true` to re-enable it everywhere.
export const DARK_MODE_ENABLED = false;

export type AppPalette = typeof lightPalette;

export const lightPalette = {
  ...brandPalette,
  background: '#F2EEE3',
  backgroundElevated: '#FFFFFF',
  overlay: 'rgba(15, 20, 14, 0.55)',
  headerGradientStart: '#2E5530',
  headerGradientEnd: '#447744',
  switchTrack: '#C9C2B1',
  switchThumb: '#FFFFFF',
};

export const darkPalette: AppPalette = {
  primary: '#E9E3D3',
  primaryMuted: '#9DB87C',
  accent: '#7CC07C',
  surface: '#18211A',
  surfaceMuted: '#1A201A',
  border: '#33422E',
  text: '#F2EEE3',
  textMuted: '#B6BEAB',
  success: '#7CC07C',
  warning: '#B7791F',
  danger: '#C05621',
  background: '#0F140E',
  backgroundElevated: '#18211A',
  overlay: 'rgba(15, 20, 14, 0.76)',
  headerGradientStart: '#18211A',
  headerGradientEnd: '#2E5530',
  switchTrack: '#3B4B39',
  switchThumb: '#F2EEE3',
};

export function getAppPalette(mode: AppThemeMode) {
  return mode === 'dark' ? darkPalette : lightPalette;
}
