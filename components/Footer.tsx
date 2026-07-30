import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';

import { LEGAL_COPYRIGHT, LEGAL_LINKS } from '@/lib/legal';
import { layoutStyles } from '@/styles/layout';
import { TRADEMARK_NAME } from '@/lib/branding';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';

export function Footer() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const styles = React.useMemo(() => createStyles(palette), [palette]);
  const { width } = useWindowDimensions();
  const isCompact = width < 1024;

  return (
    <View style={styles.wrapper}>
      <View style={[layoutStyles.constrainedWide, styles.inner]}>
        <View style={[styles.headerRow, isCompact ? styles.headerRowCompact : undefined]}>
          <View style={styles.brandBlock}>
            <Text style={styles.brand}>{TRADEMARK_NAME}™</Text>
            <Text style={styles.tagline}>
              Your map for hormone care. Information in the app is for general education and is not medical advice.
            </Text>
          </View>
          <View style={[styles.linkColumn, isCompact ? styles.linkColumnCompact : undefined]}>
            <Text style={styles.columnTitle}>Legal</Text>
            {LEGAL_LINKS.map((link) => (
              <Pressable
                key={link.label}
                accessibilityRole="button"
                onPress={() => {
                  if (link.externalUrl) {
                    void Linking.openURL(link.externalUrl);
                    return;
                  }
                  if (link.route) {
                    router.push(link.route as any);
                  }
                }}
                style={styles.linkRow}
              >
                <Text style={styles.linkLabel}>{link.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View style={styles.divider} />
        <Text style={styles.copyright}>{LEGAL_COPYRIGHT}</Text>
      </View>
    </View>
  );
}

const createStyles = (palette: AppPalette) => StyleSheet.create({
  wrapper: {
    backgroundColor: palette.surfaceInset,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingVertical: 32,
  },
  inner: {
    gap: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 24,
    alignItems: 'flex-start',
  },
  headerRowCompact: {
    flexDirection: 'column',
  },
  brandBlock: {
    flex: 1,
    gap: 8,
  },
  brand: {
    fontSize: 20,
    fontWeight: '700',
    color: palette.text,
    letterSpacing: 3,
  },
  tagline: {
    fontSize: 16,
    lineHeight: 18,
    color: palette.textMuted,
    maxWidth: 420,
  },
  linkColumn: {
    minWidth: 200,
    gap: 10,
  },
  linkColumnCompact: {
    minWidth: 0,
    width: '100%',
  },
  columnTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: palette.text,
  },
  linkRow: {
    paddingVertical: 2,
  },
  linkLabel: {
    fontSize: 16,
    color: palette.accent,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: palette.border,
  },
  copyright: {
    fontSize: 16,
    color: palette.textMuted,
    textAlign: 'center',
  },
});
