import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Share2, X } from 'lucide-react-native';

import VitalityOverviewBars, {
  vitalityBarGradients,
  vitalityBarIconTints,
} from '@/components/vitality/VitalityOverviewBars';
import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { TRADEMARK_NAME } from '@/lib/branding';
import VitalityRingSummary from '@/components/vitality/VitalityRingSummary';
import VitalityShareCard from '@/components/vitality/VitalityShareCard';
import { shareVitalityScoreImage } from '@/lib/shareVitalityImage';
import type {
  EnergyScores,
  VitalityBand,
  VitalityCategoryScoreSummary,
} from '@/lib/vitality';


type VitalitySuccessScreenProps = {
  band: VitalityBand | null;
  categories: VitalityCategoryScoreSummary[];
  energyScores: EnergyScores;
  onClose: () => void;
  savedAtLabel?: string | null;
  score: number | null;
};

const MAX_TOTAL_SCORE = 100;
const SAVE_BAR_ENTRY_DURATION_MS = 260;
const SAVE_BAR_FILL_DURATION_MS = 760;
const SAVE_BAR_ROW_COUNT = 4;
const SAVE_RING_DELAY_MS =
  SAVE_BAR_ROW_COUNT * SAVE_BAR_FILL_DURATION_MS + 180;
const SAVE_RING_DURATION_MS = 1300;
const compactRingGradients = {
  sexualVitalityScore: vitalityBarGradients.sexualVitalityScore,
  mentalVitalityScore: vitalityBarGradients.mentalVitalityScore,
  physicalVitalityScore: ['#B9CE9A', vitalityBarGradients.physicalVitalityScore[1]],
} as const;
const compactRingTrackColors = {
  physicalVitalityScore: '#D9E4CC',
} as const;

export default function VitalitySuccessScreen({
  band,
  categories,
  energyScores,
  onClose,
  savedAtLabel,
  score,
}: VitalitySuccessScreenProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const shareCardRef = useRef<View>(null);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            accessibilityLabel={`Close ${TRADEMARK_NAME}`}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onClose}
            style={styles.headerIconButton}
            testID="vitality-success-close"
          >
            <X color="#0F172A" size={18} strokeWidth={2.4} />
          </Pressable>
        </View>

        <View style={styles.content}>
          <View style={styles.titleBlock}>
            <Text style={styles.headerTitle}>{`Your ${TRADEMARK_NAME}™`}</Text>
            <Pressable
              accessibilityLabel={`Share your ${TRADEMARK_NAME}`}
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => shareVitalityScoreImage(shareCardRef)}
              style={styles.inlineShareButton}
              testID="vitality-success-share"
            >
              <Share2 color="#0F172A" size={16} strokeWidth={2.4} />
            </Pressable>
          </View>

          <VitalityRingSummary
            animated
            animationDelayMs={SAVE_RING_DELAY_MS}
            animationDurationMs={SAVE_RING_DURATION_MS}
            categoryGradients={compactRingGradients}
            categoryTrackColors={compactRingTrackColors}
            caption={null}
            categories={categories}
            centerFill="#FFFFFF"
            dialHeader={
              savedAtLabel ? (
                <View style={styles.ringHeader}>
                  <Text style={styles.ringSubtitle}>{savedAtLabel}</Text>
                </View>
              ) : null
            }
            overallRing={{
              gradient: vitalityBarGradients.vitality,
              max: MAX_TOTAL_SCORE,
              renderMode: 'ticks',
              tickCount: MAX_TOTAL_SCORE,
              trackColor: vitalityBarIconTints.vitality,
              value: score,
            }}
            score={score}
            showCenterLoaderWhileAnimating
            showLegend={false}
            size={206}
            testID="vitality-success-rings"
          />

          <View style={styles.categoryBars}>
            <VitalityOverviewBars
              animated
              animationEntryDurationMs={SAVE_BAR_ENTRY_DURATION_MS}
              animationFillDurationMs={SAVE_BAR_FILL_DURATION_MS}
              animationMode="sequence"
              categories={categories}
              score={score}
              testIDPrefix="vitality-success-category"
            />
          </View>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityLabel={`Close ${TRADEMARK_NAME}`}
            accessibilityRole="button"
            onPress={onClose}
            style={styles.closeButton}
            testID="vitality-success-close-bottom"
          >
            <Text style={styles.closeButtonLabel}>Close</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.shareCardHost} pointerEvents="none">
        <VitalityShareCard
          ref={shareCardRef}
          band={band}
          categories={categories}
          energyScores={energyScores}
          score={score}
        />
      </View>
    </SafeAreaView>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: palette.background,
  },
  container: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 24,
  },
  header: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  headerTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  titleBlock: {
    alignItems: 'center',
    gap: 10,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inlineShareButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  ringHeader: {
    alignItems: 'center',
    gap: 4,
  },
  ringSubtitle: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  categoryBars: {
    width: '100%',
    maxWidth: 360,
  },
  actions: {
    width: '100%',
    paddingTop: 12,
  },
  closeButton: {
    minHeight: 52,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0F172A',
    paddingHorizontal: 18,
  },
  closeButtonLabel: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  shareCardHost: {
    position: 'absolute',
    left: -9999,
    top: 0,
  },
});

const themedStyles = {
  light: createStyles(lightPalette),
  dark: createStyles(darkPalette),
} as const;

// Module-private helpers render only beneath the default export, which
// subscribes to the theme and syncs these bindings at render time.
// eslint-disable-next-line prefer-const
let palette: AppPalette = darkPalette;
// eslint-disable-next-line prefer-const
let styles = themedStyles.dark;
