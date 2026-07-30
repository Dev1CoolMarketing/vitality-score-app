import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Footer } from '@/components/Footer';
import CitationList from '@/components/vitality/CitationList';
import { vitalityMetricCopy } from '@/components/vitality/copy';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { layoutStyles } from '@/styles/layout';
import { TRADEMARK_NAME } from '@/lib/branding';

const DISCLAIMER_SECTIONS: { title: string; body: string }[] = [
  {
    title: 'For information only — not medical advice',
    body: `${TRADEMARK_NAME}™ is a self-assessment tool for informational purposes only. It is not a medical device, does not diagnose, treat, or prevent any condition, and is not a substitute for professional medical advice, diagnosis, or treatment. Always consult a qualified healthcare provider about your health, and never disregard or delay care because of your results. No system is completely secure, and use is at your own risk. See the full Disclaimer, Terms of Service, and Privacy Policy.`,
  },
  {
    title: 'In an emergency',
    body: 'If you think you may have a medical emergency, call your doctor or your local emergency number immediately. Do not rely on this app in an emergency.',
  },
  {
    title: 'Individual results vary',
    body: 'Everyone is different. Your results reflect only your own self-rating on a given day and may change over time. They do not measure, predict, or indicate any health condition or outcome for you or anyone else.',
  },
];

const METRIC_SOURCES = Object.values(vitalityMetricCopy).map((metric) => ({
  label: metric.label,
  citations: (metric.supplementalSections ?? []).flatMap(
    (section) => section.citations ?? [],
  ),
}));

export default function MedicalDisclaimerScreen() {
  const { refreshing, onRefresh } = usePullToRefresh();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={layoutStyles.constrained}>
        <View style={styles.header}>
          <Text style={styles.title}>Medical Disclaimer &amp; Sources</Text>
          <Text style={styles.intro}>
            {TRADEMARK_NAME} is an educational tool. Please read the disclaimer
            below, and use the linked sources to verify the medical information
            in this app.
          </Text>
        </View>

        <View style={styles.sectionGroup}>
          {DISCLAIMER_SECTIONS.map((section) => (
            <View key={section.title} style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.paragraph}>{section.body}</Text>
            </View>
          ))}
        </View>

        <View style={styles.sourcesHeader}>
          <Text style={styles.sourcesTitle}>Sources &amp; References</Text>
          <Text style={styles.intro}>
            The educational content in each metric&apos;s &ldquo;Learn More&rdquo;
            view is drawn from the peer-reviewed studies below. Tap any reference
            to look it up on PubMed.
          </Text>
        </View>

        <View style={styles.sectionGroup}>
          {METRIC_SOURCES.map((metric) =>
            metric.citations.length ? (
              <View key={metric.label} style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>{metric.label}</Text>
                <CitationList citations={metric.citations} />
              </View>
            ) : null,
          )}
        </View>
      </View>
      <Footer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F2EEE3',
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
    color: '#0F140E',
  },
  intro: {
    fontSize: 16,
    color: '#5F695C',
    lineHeight: 22,
  },
  sectionGroup: {
    gap: 14,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D7D1C2',
    padding: 16,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F140E',
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 22,
    color: '#5F695C',
  },
  sourcesHeader: {
    gap: 8,
    marginTop: 24,
    marginBottom: 14,
  },
  sourcesTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0F140E',
  },
});
