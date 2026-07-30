import { StyleSheet, useWindowDimensions } from 'react-native';

/**
 * Width at which layout leaves the phone tier. Deliberately 768 and not 1024 —
 * every iPad in portrait (mini 744, 10.9" 820, Pro 11" 834) sits in this band,
 * and a 1024 breakpoint left all of them rendering the phone layout full-bleed.
 */
export const TABLET_BREAKPOINT = 768;

/** iPad landscape and desktop browsers. */
export const DESKTOP_BREAKPOINT = 1024;

/**
 * Pixel caps, not percentages. A percentage "max width" never actually caps
 * anything — it only adds proportional gutters, so content kept growing with
 * the viewport forever on tablet and desktop.
 *
 * A px cap is inherently responsive: below it the element is 100% wide, above
 * it the element pins and centres. No breakpoint needed.
 */

/** Single-column forms and reading copy. Standard readable measure. */
export const CONTENT_MAX_WIDTH = 720;

/** Chart- and dashboard-heavy screens that earn a little more room. */
export const WIDE_CONTENT_MAX_WIDTH = 960;

/** Modal sheets and dialogs. */
export const SHEET_MAX_WIDTH = 640;

export type LayoutTier = 'phone' | 'tablet' | 'desktop';

export function getLayoutTier(width: number): LayoutTier {
  if (width >= DESKTOP_BREAKPOINT) return 'desktop';
  if (width >= TABLET_BREAKPOINT) return 'tablet';
  return 'phone';
}

/**
 * Layout tier for the current viewport. Pass `width` to resolve against a
 * container instead of the window (e.g. a component rendered inside a
 * constrained column, where the window width is no longer representative).
 */
export function useLayoutTier(width?: number): LayoutTier {
  const { width: windowWidth } = useWindowDimensions();
  return getLayoutTier(width ?? windowWidth);
}

export const layoutStyles = StyleSheet.create({
  constrained: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  constrainedWide: {
    width: '100%',
    maxWidth: WIDE_CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  constrainedSheet: {
    width: '100%',
    maxWidth: SHEET_MAX_WIDTH,
    alignSelf: 'center',
  },
});
