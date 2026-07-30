import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Footer } from '@/components/Footer';
import { layoutStyles } from '@/styles/layout';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';

export type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

type LegalPageProps = {
  title: string;
  lastUpdated: string;
  intro?: string;
  sections: LegalSection[];
};

export function LegalPage({ title, lastUpdated, intro, sections }: LegalPageProps) {
  const { palette } = useAppTheme();
  const styles = React.useMemo(() => createStyles(palette), [palette]);
  const { refreshing, onRefresh } = usePullToRefresh();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={layoutStyles.constrained}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.updated}>Last updated: {lastUpdated}</Text>
          {intro ? <Text style={styles.intro}>{intro}</Text> : null}
        </View>
        <View style={styles.sectionGroup}>
          {sections.map((section) => (
            <View key={section.title} style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              {section.paragraphs?.map((paragraph, index) => (
                <Text
                  key={`${section.title}-p-${index}`}
                  style={[styles.paragraph, index > 0 ? styles.paragraphSpacing : null]}
                >
                  {paragraph}
                </Text>
              ))}
              {section.bullets?.map((bullet) => (
                <View key={`${section.title}-${bullet}`} style={styles.bulletRow}>
                  <View style={styles.bulletDot} />
                  <Text style={styles.bulletText}>{bullet}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      </View>
      <Footer />
    </ScrollView>
  );
}

const createStyles = (palette: AppPalette) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    padding: 20,
    paddingBottom: 48,
  },
  header: {
    gap: 8,
    marginBottom: 18,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: palette.text,
  },
  updated: {
    fontSize: 16,
    color: palette.textMuted,
  },
  intro: {
    fontSize: 16,
    color: palette.textMuted,
    lineHeight: 20,
  },
  sectionGroup: {
    gap: 14,
  },
  sectionCard: {
    backgroundColor: palette.backgroundElevated,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: palette.text,
    marginBottom: 8,
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 20,
    color: palette.textMuted,
  },
  paragraphSpacing: {
    marginTop: 8,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 6,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: palette.accent,
    marginTop: 7,
  },
  bulletText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 20,
    color: palette.textMuted,
  },
});
