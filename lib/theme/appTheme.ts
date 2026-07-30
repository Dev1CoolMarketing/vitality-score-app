import { brandPalette } from '@tshots/design-system';

import type { AppThemeMode } from '@/lib/storage/themePreference';

// Dark is the default experience, with the light theme still available from
// More -> Appearance for people who prefer it.
export const DARK_MODE_ENABLED = true;

export type AppPalette = typeof lightPalette;

export const lightPalette = {
  ...brandPalette,
  // Tone colors for text/selection that need different shades per theme to
  // stay readable (deep green/burnt orange on light, brighter on dark).
  successText: '#2E5530',
  // Deepened from the #C05621 fill tone: on the cream background that only
  // reached 3.94:1, which passed as a 36pt stat but not as body-sized text.
  dangerText: '#9C4221',
  // Text-safe ochre for caution copy (offline notices). The `warning` fill
  // (#B7791F) is tuned for chips and drops under 4.5:1 as small text on cream.
  warningText: '#7A5C1E',
  // Brand accent as text/icon (empty-state "Add" affordances). The deep green
  // already clears 4.5:1 on every light surface, so it needs no separate shade.
  accentText: brandPalette.accent,
  // Fill for solid buttons that carry a white label. Deliberately the SAME value
  // in both themes: `accent` is the bright #7CC07C on dark, where white text is
  // only 2.17:1. White on this clears 4.5:1 (5.29:1) either way.
  accentStrong: '#447744',
  selectionTint: '#EEF3E6',
  // Firmer than the #D7D1C2 brand hairline (1.51:1 on a white card), which was
  // too faint to define a card edge. 2.71:1 now draws the boundary without
  // turning the cream UI into a wireframe.
  border: '#A89C81',
  // Middle stop of the home dashboard's hero wash (green → mid → background).
  homeGradientMid: '#8FAE72',
  background: '#F2EEE3',
  backgroundElevated: '#FFFFFF',
  overlay: 'rgba(15, 20, 14, 0.55)',
  headerGradientStart: '#2E5530',
  headerGradientEnd: '#447744',
  switchTrack: '#C9C2B1',
  switchThumb: '#FFFFFF',
  surfaceRaised: '#FFFFFF',
  surfaceInset: '#EAE4D4',
  pill: '#E7EED7',
  pillMuted: '#EAE4D4',
  badgeBorder: '#FFFFFF',
  shadow: '#0F140E',
};

export const darkPalette: AppPalette = {
  successText: '#7CC07C',
  dangerText: '#E08A5A',
  warningText: '#D2B26A',
  accentText: '#7CC07C',
  accentStrong: '#447744',
  selectionTint: 'rgba(124, 192, 124, 0.18)',
  // Keep the green hero wash visibly distinct from the near-black canvas.
  homeGradientMid: '#1B2C1A',
  primary: '#E9E3D3',
  primaryMuted: '#9DB87C',
  accent: '#7CC07C',
  surface: '#243026',
  surfaceMuted: '#202B21',
  // Brightened from #33422E, which was only 1.28:1 against the card and left
  // panel edges reading as one continuous green wash. 3.32:1 clears the WCAG
  // non-text threshold, so the outline now does the work of separating cards.
  border: '#688461',
  text: '#F2EEE3',
  textMuted: '#B6BEAB',
  success: '#7CC07C',
  warning: '#B7791F',
  danger: '#C05621',
  background: '#0F140E',
  // Cards sat at 1.13:1 against the canvas, which read as flat rather than
  // raised. Lifted to 1.35:1 so panels (quick check-in, goal cards, tiles)
  // separate from the page; every text tone still clears 4.5:1 on top.
  backgroundElevated: '#243026',
  overlay: 'rgba(15, 20, 14, 0.76)',
  headerGradientStart: '#243026',
  headerGradientEnd: '#2E5530',
  switchTrack: '#3B4B39',
  switchThumb: '#F2EEE3',
  surfaceRaised: '#2A382C',
  // Lifted off the canvas too (1.05 → 1.19:1) so inset controls that sit
  // directly on the page — range dropdowns, chips, steppers — read as
  // controls, while staying recessed against the raised card above.
  surfaceInset: '#1C261D',
  pill: 'rgba(124, 192, 124, 0.16)',
  pillMuted: '#1C241B',
  badgeBorder: '#243026',
  shadow: '#000000',
};

export function getAppPalette(mode: AppThemeMode) {
  return mode === 'dark' ? darkPalette : lightPalette;
}

// Static exported images intentionally retain their light branded canvas,
// regardless of the in-app appearance preference.
export const appStaticPalette = getAppPalette('light');
