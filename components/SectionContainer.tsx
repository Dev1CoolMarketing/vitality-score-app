import type { ReactNode } from 'react';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { CONTENT_MAX_WIDTH, layoutStyles } from '@/styles/layout';

type SectionContainerProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  fullBleed?: boolean;
  maxWidth?: DimensionValue;
};

export function SectionContainer({ children, style, fullBleed = false, maxWidth }: SectionContainerProps) {
  const { width } = useWindowDimensions();
  const isLargeScreen = width >= 1024;
  const useFullBleed = fullBleed && !isLargeScreen;
  const resolvedMaxWidth = useFullBleed ? '100%' : maxWidth ?? CONTENT_MAX_WIDTH;

  return (
    <View
      style={[
        layoutStyles.constrained,
        styles.base,
        isLargeScreen ? styles.half : styles.full,
        useFullBleed ? styles.fullBleed : undefined,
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
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: 8,
  },
  fullBleed: {
    maxWidth: '100%',
    width: '100%',
    paddingHorizontal: 12,
  },
  half: {
    width: '50%',
    maxWidth: CONTENT_MAX_WIDTH,
  },
  full: {
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
  },
});
