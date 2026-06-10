import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';

import VitalityRingSummary from '@/components/vitality/VitalityRingSummary';
import type { VitalityBand, VitalityCategoryScoreSummary } from '@/lib/vitality';

type VitalitySuccessScreenProps = {
  band: VitalityBand | null;
  categories: VitalityCategoryScoreSummary[];
  label: string;
  onBackToHome: () => void;
  score: number | null;
};

export default function VitalitySuccessScreen({
  band,
  categories,
  label,
  onBackToHome,
  score,
}: VitalitySuccessScreenProps) {
  const accent = band?.color ?? '#3C6B3C';
  const tint = band?.tint ?? '#EEF3E6';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.content}>
          <View style={[styles.iconBadge, { backgroundColor: tint, borderColor: accent }]}>
            <Check color={accent} size={36} strokeWidth={3} />
          </View>
          <Text style={styles.eyebrow}>Vitality Score saved</Text>
          <Text style={styles.title}>Today&apos;s Vitality Score</Text>

          <VitalityRingSummary
            caption={band?.label ?? label}
            categories={categories}
            centerFill="#FFFFFF"
            score={score}
            size={228}
            testID="vitality-success-rings"
          />

          {band ? (
            <View style={[styles.bandChip, { borderColor: accent, backgroundColor: tint }]}>
              <Text style={[styles.bandChipLabel, { color: accent }]}>{band.rangeLabel}</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={onBackToHome}
          style={styles.homeButton}
          testID="vitality-success-home"
        >
          <Text style={styles.homeButtonLabel}>Back to home</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F2EEE3',
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 24,
    justifyContent: 'space-between',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  iconBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: '#5F695C',
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0F140E',
    textAlign: 'center',
  },
  bandChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  bandChipLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  homeButton: {
    minHeight: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F140E',
    paddingHorizontal: 16,
  },
  homeButtonLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
