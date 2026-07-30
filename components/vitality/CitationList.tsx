import { useMemo } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import InlineFormattedText from '@/components/vitality/InlineFormattedText';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';

type CitationListProps = {
  citations?: string[];
};

/**
 * Builds a PubMed search URL from a free-text citation. We deliberately search
 * (rather than link to an exact DOI) so every citation resolves to a real,
 * verifiable source with zero risk of pointing at the wrong paper. The query is
 * the "authors. title. journal year" portion: we drop markdown bold, the
 * trailing parenthetical commentary, and the volume/issue/page tail.
 */
export const buildSourceSearchUrl = (citation: string): string => {
  const query = citation
    .replace(/\*\*/g, '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .split(';')[0]
    .replace(/\s+/g, ' ')
    .trim();
  return `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(query)}`;
};

export default function CitationList({ citations }: CitationListProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  if (!citations?.length) {
    return null;
  }

  return (
    <View style={styles.list}>
      {citations.map((citation, index) => (
        <View key={`citation-${index}`} style={styles.row}>
          <Text style={styles.glyph}>•</Text>
          <View style={styles.body}>
            <InlineFormattedText
              boldStyle={styles.inlineBold}
              style={styles.text}
              text={citation}
            />
            <Pressable
              accessibilityRole="link"
              hitSlop={8}
              onPress={() => {
                void Linking.openURL(buildSourceSearchUrl(citation));
              }}
            >
              <Text style={styles.link}>View source ↗</Text>
            </Pressable>
          </View>
        </View>
      ))}
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    list: {
      gap: 10,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
    },
    glyph: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    body: {
      flex: 1,
      gap: 4,
    },
    text: {
      color: palette.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    inlineBold: {
      fontWeight: '700',
    },
    link: {
      alignSelf: 'flex-start',
      color: palette.accent,
      fontSize: 13,
      fontWeight: '700',
    },
  });
