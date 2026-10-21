import { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react-native';

import TrackingOverview from '@/components/tracking/TrackingOverview';
import VitalityScoreHero from '@/components/vitality/VitalityScoreHero';
import VitalityScoreOverTime from '@/components/vitality/VitalityScoreOverTime';
import {
  DASHBOARD_RING_GRADIENTS,
  DASHBOARD_RING_MARKER_COLOR,
  DASHBOARD_RING_SIZE,
} from '@/components/vitality/dashboardRing';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { HormoneLog } from '@/lib/api/hormoneLogs';
import { resolveLifestyleGoals, type TodayLifestyle } from '@/lib/careTracking';
import type { AppPalette } from '@/lib/theme/appTheme';
import {
  summarizeEnergyScores,
  summarizeVitalityCategoryScores,
  type EnergyScores,
} from '@/lib/vitality';

type OnboardingFeatureWalkthroughModalProps = {
  onFinish: () => void;
  visible: boolean;
};

type WalkthroughStep = {
  body: string;
  key: 'home' | 'track' | 'trends';
  title: string;
};

// One step per tab that holds a feature. Settings is left out: it has nothing
// to demo, and the tour should stay short.
const walkthroughSteps: WalkthroughStep[] = [
  {
    key: 'home',
    title: 'Start on Home',
    body: 'Your V-Number™ at a glance, with shortcuts to log and review.',
  },
  {
    key: 'track',
    title: 'Log it in Track',
    body: 'Quick check-ins for sleep, stress, hydration, and exercise, plus your full history.',
  },
  {
    key: 'trends',
    title: 'Your V-Number™ over time',
    body: 'Pick a range and watch the line — direction matters more than any single score.',
  },
];

const sampleEnergyScores: EnergyScores = {
  erectionStrength: 8,
  morningErections: 7,
  libido: 8,
  sexualThoughts: 8,
  energyLevels: 7,
  concentrationSharpness: 8,
  moodStability: 7,
  strengthEndurance: 8,
  bodyComposition: 8,
  sleepQuality: 9,
};

const sampleVitalityCategories = summarizeVitalityCategoryScores(sampleEnergyScores);
const sampleVitalitySummary = summarizeEnergyScores(sampleEnergyScores);

/** Enough history for the real trend charts to have a line to draw. */
const sampleLogs: HormoneLog[] = [
  { offsetDays: 60, score: 6 },
  { offsetDays: 30, score: 7 },
  { offsetDays: 0, score: 8 },
].map(({ offsetDays, score }, index) => {
  const takenAt = new Date(Date.now() - offsetDays * 24 * 60 * 60 * 1000).toISOString();
  return {
    id: `walkthrough-sample-${index}`,
    createdAt: takenAt,
    logType: 'vitality' as const,
    testosteroneLevel: null,
    estradiolLevel: null,
    doseMg: null,
    formFactor: null,
    dateTaken: takenAt,
    moodScore: score,
    moodNotes: null,
    erectionStrength: score,
    morningErections: score,
    libido: score,
    sexualThoughts: score,
    energyLevels: score,
    moodStability: score,
    strengthEndurance: score,
    concentrationSharpness: score,
    bodyComposition: score,
    sleepQuality: score + 1,
    sleepHours: 7.5,
    stressLevel: 3,
    hydrationOz: 64,
    exerciseDurationMinutes: 35,
    exerciseIntensity: 'Moderate',
  };
});

const sampleTodayLifestyle: TodayLifestyle = {
  exerciseDurationMinutes: 35,
  exerciseIntensity: 'Moderate',
  hydrationOz: 64,
  logId: 'walkthrough-sample-2',
  loggedCount: 4,
  sleepHours: 7.5,
  sleepQuality: 8,
  stressLevel: 3,
};

/** Card maxWidth, plus overlay/card/preview horizontal padding. */
const CARD_MAX_WIDTH = 440;
const HORIZONTAL_CHROME = 20 * 2 + 20 * 2 + 14 * 2;
/**
 * Everything on the card except the preview: overlay + card padding, gaps, the
 * two-line copy block, and the footer. The preview gets what's left (capped), so
 * Back/Next stay on screen on short phones and don't jump between steps.
 */
const VERTICAL_CHROME = 24 * 2 + 18 * 2 + 12 * 2 + 96 + 48;
const MAX_PREVIEW_HEIGHT = 500;
const MIN_PREVIEW_HEIGHT = 200;

function WalkthroughPreview({
  stepKey,
  styles,
}: {
  stepKey: WalkthroughStep['key'];
  styles: ReturnType<typeof createStyles>;
}) {
  const { width } = useWindowDimensions();
  // Home gives the hero most of the screen; this modal gives it far less, so a
  // fixed-size ring would overflow narrower phones. Fit it to the space there is.
  const previewInnerWidth = Math.max(
    Math.min(width, CARD_MAX_WIDTH + 40) - HORIZONTAL_CHROME,
    160,
  );
  const ringSize = Math.min(DASHBOARD_RING_SIZE, previewInnerWidth - 24);

  if (stepKey === 'home') {
    return (
      <View style={styles.previewBlock} testID="onboarding-preview-home">
        {/* Same ring settings Home passes. Not `flat`: the hero then draws its
            own dark card, which the dial's light text is designed against. */}
        <VitalityScoreHero
          authenticated
          band={sampleVitalitySummary.band}
          categories={sampleVitalityCategories}
          compactCategoryGradients={DASHBOARD_RING_GRADIENTS}
          compactOverallRingTipColor={DASHBOARD_RING_MARKER_COLOR}
          compactRingSize={ringSize}
          energyScores={sampleEnergyScores}
          // The user has just seen their real score; a sample number here
          // would read as theirs, so the dial shows "?" instead.
          hideScoreValue
          onStartTracking={() => undefined}
          savedAtLabel="Today"
          score={sampleVitalitySummary.score}
          showEmptyDescription={false}
          showHeaderRow={false}
        />
      </View>
    );
  }

  if (stepKey === 'track') {
    return (
      <View style={styles.previewBlock} testID="onboarding-preview-track">
        <TrackingOverview
          goals={resolveLifestyleGoals({})}
          logs={sampleLogs}
          todayLifestyle={sampleTodayLifestyle}
          variant="logs"
        />
      </View>
    );
  }

  return (
    <View style={styles.previewBlock} testID="onboarding-preview-trends">
      <VitalityScoreOverTime
        goals={resolveLifestyleGoals({})}
        logs={sampleLogs}
        onOpenAssessmentTimeline={() => undefined}
      />
    </View>
  );
}

/** Opening card: the tour only runs if the user opts in. */
function DemoPrompt({
  onSkip,
  onStart,
  palette,
  styles,
}: {
  onSkip: () => void;
  onStart: () => void;
  palette: AppPalette;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.modalCard} testID="onboarding-demo-prompt">
      <View style={styles.promptBlock}>
        <View style={styles.promptIcon}>
          <Play color={palette.accentText} fill={palette.accentText} size={22} />
        </View>
        <Text accessibilityRole="header" style={styles.stepTitle}>
          Would you like to see a demo?
        </Text>
        <Text style={styles.stepBody}>
          A quick look at Home, Track, and Trends — three screens, under a minute.
        </Text>
      </View>

      <View style={styles.footerRow}>
        <Pressable
          accessibilityRole="button"
          onPress={onSkip}
          style={styles.secondaryButton}
          testID="onboarding-demo-skip"
        >
          <Text style={styles.secondaryButtonLabel}>No thanks</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          onPress={onStart}
          style={styles.primaryButton}
          testID="onboarding-demo-start"
        >
          <Text style={styles.primaryButtonLabel}>See the demo</Text>
          <ChevronRight color="#FFFFFF" size={16} />
        </Pressable>
      </View>
    </View>
  );
}

export default function OnboardingFeatureWalkthroughModal({
  onFinish,
  visible,
}: OnboardingFeatureWalkthroughModalProps) {
  const { palette } = useAppTheme();
  const styles = createStyles(palette);
  const { height: windowHeight } = useWindowDimensions();
  const previewHeight = Math.max(
    MIN_PREVIEW_HEIGHT,
    Math.min(MAX_PREVIEW_HEIGHT, windowHeight - VERTICAL_CHROME),
  );
  const [stepIndex, setStepIndex] = useState(0);
  // The tour is opt-in: ask first, and only walk the steps on a yes.
  const [demoStarted, setDemoStarted] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  const previewContentRef = useRef<View>(null);

  // pointerEvents="none" only stops touch and mouse. On web the preview's real
  // buttons would still take Tab focus and Enter, so make the subtree inert there;
  // native screen readers are handled by the hidden-descendants props below.
  useEffect(() => {
    if (Platform.OS !== 'web' || !demoStarted) return;
    const node = previewContentRef.current as unknown as HTMLElement | null;
    node?.setAttribute?.('inert', '');
  }, [demoStarted, stepIndex]);

  // Reset during render rather than in an effect: callers keep the modal
  // mounted, so an effect let a reopen paint the last tour step for a frame
  // before the prompt replaced it.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setStepIndex(0);
      setDemoStarted(false);
    }
  }

  const step = walkthroughSteps[stepIndex];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === walkthroughSteps.length - 1;

  return (
    <Modal animationType="fade" onRequestClose={onFinish} transparent visible={visible}>
      <View style={styles.overlay}>
        {!demoStarted ? (
          <DemoPrompt
            onSkip={onFinish}
            onStart={() => setDemoStarted(true)}
            palette={palette}
            styles={styles}
          />
        ) : (
          <View style={styles.modalCard} testID="onboarding-walkthrough-modal">
            {/* The previews render the app's real components, which carry real
                buttons. The shield makes them illustration-only, so a stray tap
                can't look like a control that failed to respond. They are also
                full-screen sections, so the preview scrolls inside a capped
                height rather than pushing the footer off the card. */}
            <View style={[styles.previewViewport, { height: previewHeight }]}>
              <ScrollView
                contentContainerStyle={styles.previewScrollContent}
                showsVerticalScrollIndicator={false}
              >
                {/* Shield sits inside the scroller, not around it, so the preview
                    still scrolls while nothing inside it can be pressed. Assistive
                    tech gets one labelled image instead of the real controls. */}
                <View
                  accessible
                  accessibilityLabel={`Preview of the ${step.title} screen`}
                  accessibilityRole="image"
                  pointerEvents="none"
                  testID="onboarding-preview-shield"
                >
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    ref={previewContentRef}
                  >
                    <WalkthroughPreview stepKey={step.key} styles={styles} />
                  </View>
                </View>
              </ScrollView>
            </View>

            <View accessibilityLiveRegion="polite" style={styles.copyBlock}>
              <Text accessibilityRole="header" style={styles.stepTitle}>
                {step.title}
              </Text>
              <Text style={styles.stepBody}>{step.body}</Text>
            </View>

            <View style={styles.footerRow}>
              <Pressable
                accessibilityRole="button"
                disabled={isFirstStep}
                onPress={() => setStepIndex((current) => Math.max(0, current - 1))}
                style={[styles.secondaryButton, isFirstStep && styles.secondaryButtonDisabled]}
                testID="onboarding-walkthrough-back"
              >
                <ChevronLeft color={palette.text} size={16} />
                <Text style={styles.secondaryButtonLabel}>Back</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (isLastStep) {
                    onFinish();
                    return;
                  }
                  setStepIndex((current) => Math.min(walkthroughSteps.length - 1, current + 1));
                }}
                style={styles.primaryButton}
                testID={isLastStep ? 'onboarding-walkthrough-finish' : 'onboarding-walkthrough-next'}
              >
                <Text style={styles.primaryButtonLabel}>
                  {isLastStep ? 'Start exploring' : 'Next'}
                </Text>
                {!isLastStep ? <ChevronRight color="#FFFFFF" size={16} /> : null}
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: palette.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 24,
    },
    modalCard: {
      width: '100%',
      maxWidth: CARD_MAX_WIDTH,
      // Safety net under the computed preview height (large text, browser zoom).
      maxHeight: '100%',
      borderRadius: 28,
      backgroundColor: palette.backgroundElevated,
      borderWidth: 1,
      borderColor: palette.border,
      paddingHorizontal: 20,
      paddingVertical: 18,
      gap: 12,
    },
    // Height is set per window size; taller previews scroll inside it.
    previewViewport: {
      flexShrink: 1,
    },
    previewScrollContent: {
      paddingBottom: 2,
    },
    previewBlock: {
      borderRadius: 20,
      backgroundColor: palette.surfaceInset,
      borderWidth: 1,
      borderColor: palette.border,
      padding: 14,
      gap: 10,
    },
    promptBlock: {
      alignItems: 'center',
      gap: 8,
      paddingTop: 8,
      paddingBottom: 4,
    },
    promptIcon: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.pill,
      marginBottom: 4,
    },
    copyBlock: {
      gap: 4,
      alignItems: 'center',
    },
    stepTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: palette.text,
      textAlign: 'center',
    },
    stepBody: {
      fontSize: 15,
      lineHeight: 21,
      color: palette.textMuted,
      textAlign: 'center',
    },
    footerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    secondaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      minHeight: 48,
      paddingHorizontal: 16,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.border,
    },
    secondaryButtonDisabled: {
      opacity: 0.4,
    },
    secondaryButtonLabel: {
      fontSize: 15,
      fontWeight: '700',
      color: palette.text,
    },
    primaryButton: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 48,
      borderRadius: 999,
      // White label: accentStrong is the fill that clears 4.5:1 in both themes.
      backgroundColor: palette.accentStrong,
    },
    primaryButtonLabel: {
      fontSize: 15,
      fontWeight: '800',
      color: '#FFFFFF',
    },
  });
