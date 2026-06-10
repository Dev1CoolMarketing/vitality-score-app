import React from 'react';
import { RefreshControl, ScrollView, StyleProp, StyleSheet, Text, TextStyle, View } from 'react-native';

import { Footer } from '@/components/Footer';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { TERMS_AND_SERVICES_BLOCKS, type TermsContentBlock, type TermsTextRun } from '@/lib/termsAndServicesContent';
import { layoutStyles } from '@/styles/layout';

function RichLine({ runs, style }: { runs: TermsTextRun[]; style: StyleProp<TextStyle> }) {
  return (
    <Text style={style}>
      {runs.map((run, index) => (
        <Text key={`run-${index}-${run.text.length}`} style={run.bold ? styles.bold : undefined}>
          {run.text}
        </Text>
      ))}
    </Text>
  );
}

function resolveTextStyle(block: TermsContentBlock, index: number) {
  if (index === 0) {
    return styles.documentTitle;
  }
  if (index === 1) {
    return styles.documentSubtitle;
  }
  if (index === 2 || index === 3) {
    return styles.metaLine;
  }
  if (index === 4) {
    return styles.noticeHeading;
  }
  if (index === 5) {
    return styles.noticeBody;
  }
  if (block.style === 'Heading1') {
    return styles.sectionHeading;
  }
  if (block.style === 'Heading2') {
    return styles.subheading;
  }
  return styles.paragraph;
}

function resolveBlockTopSpacing(block: TermsContentBlock, index: number) {
  if (index === 0) {
    return 0;
  }
  if (block.isBullet) {
    return 6;
  }
  if (block.style === 'Heading1') {
    return 20;
  }
  if (block.style === 'Heading2') {
    return 14;
  }
  return 10;
}

export default function TermsAndServicesScreen() {
  const { refreshing, onRefresh } = usePullToRefresh();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={layoutStyles.constrained}>
        <View style={styles.card}>
          {TERMS_AND_SERVICES_BLOCKS.map((block, index) => {
            const marginTop = resolveBlockTopSpacing(block, index);
            if (block.isBullet) {
              return (
                <View key={`block-${index}`} style={[styles.bulletRow, { marginTop }]}>
                  <Text style={styles.bulletMarker}>•</Text>
                  <RichLine runs={block.runs} style={styles.bulletText} />
                </View>
              );
            }
            return (
              <View key={`block-${index}`} style={marginTop ? { marginTop } : undefined}>
                <RichLine runs={block.runs} style={resolveTextStyle(block, index)} />
              </View>
            );
          })}
        </View>
      </View>
      <Footer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bold: {
    fontWeight: '700',
  },
  bulletMarker: {
    color: '#1A201A',
    fontSize: 18,
    lineHeight: 24,
    marginTop: 1,
    width: 14,
  },
  bulletRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    paddingRight: 2,
  },
  bulletText: {
    color: '#1A201A',
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderColor: '#D7D1C2',
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
  },
  container: {
    backgroundColor: '#F2EEE3',
    flex: 1,
  },
  content: {
    padding: 18,
    paddingBottom: 48,
  },
  documentSubtitle: {
    color: '#0F140E',
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 32,
  },
  documentTitle: {
    color: '#0F140E',
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 34,
  },
  metaLine: {
    color: '#5F695C',
    fontSize: 15,
    lineHeight: 22,
  },
  noticeBody: {
    color: '#B7791F',
    fontSize: 15,
    lineHeight: 22,
  },
  noticeHeading: {
    color: '#B7791F',
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 24,
  },
  paragraph: {
    color: '#1A201A',
    fontSize: 16,
    lineHeight: 24,
  },
  sectionHeading: {
    color: '#0F140E',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 26,
  },
  subheading: {
    color: '#0F140E',
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 24,
  },
});
