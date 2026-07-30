import type { ReactNode } from 'react';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import { CONTENT_MAX_WIDTH, WIDE_CONTENT_MAX_WIDTH } from '@/styles/layout';

type SectionContainerProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  fullBleed?: boolean;
  maxWidth?: DimensionValue;
  /** Opt into the roomier measure for chart- or media-heavy sections. */
  wide?: boolean;
};

export function SectionContainer({
  children,
  style,
  fullBleed = false,
  maxWidth,
  wide = false,
}: SectionContainerProps) {
  // A px max-width is self-responsive: 100% below the cap, pinned and centred
  // above it. No breakpoint needed, and no snap at any particular width.
  const resolvedMaxWidth = fullBleed
    ? '100%'
    : (maxWidth ?? (wide ? WIDE_CONTENT_MAX_WIDTH : CONTENT_MAX_WIDTH));

  return (
    <View
      style={[
        styles.base,
        fullBleed ? styles.fullBleed : undefined,
        { maxWidth: resolvedMaxWidth },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 8,
  },
  fullBleed: {
    width: '100%',
    paddingHorizontal: 12,
  },
});
