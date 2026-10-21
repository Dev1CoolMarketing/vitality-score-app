import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';

import DescriptionDialog from '@/components/vitality/DescriptionDialog';
import MetricRow from '@/components/vitality/MetricRow';
import OptionalTrackingCard from '@/components/vitality/OptionalTrackingCard';
import {
  findMetricDescriptor,
  vitalityCategories,
} from '@/components/vitality/config';
import type {
  VitalityTrackingDraftValues,
  VitalityTrackingFieldErrorKey,
  VitalityTrackingFieldErrors,
  VitalityTrackingValues,
} from '@/components/vitality/types';
import type { VitalityTrackingToggleKey } from '@/lib/api/customers';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';
import {
  summarizeEnergyScores,
  type EnergyScoreKey,
  type EnergyScores,
  vitalityMetricOrder,
} from '@/lib/vitality';
import { TRADEMARK_NAME } from '@/lib/branding';
import { CONTENT_MAX_WIDTH, TABLET_BREAKPOINT, layoutStyles } from '@/styles/layout';

type VitalityLogScreenProps = {
  initialTracking: VitalityTrackingValues;
  initialValues: EnergyScores;
  onClose: () => void;
  onLearnMore?: () => void;
  onSave: (values: EnergyScores, tracking: VitalityTrackingValues) => void;
  onToggleTrackingPreference: (
    key: VitalityTrackingToggleKey,
  ) => void | Promise<void>;
  preferencesLoading?: boolean;
  skipOptionalTracking?: boolean;
  style?: StyleProp<ViewStyle>;
  trackingErrors?: VitalityTrackingFieldErrors;
  viewportWidth?: number;
};

const VITALITY_QUESTION_STEPS = vitalityMetricOrder.map((metricId) => {
  const category =
    vitalityCategories.find((entry) => entry.metricOrder.includes(metricId)) ??
    vitalityCategories[0];

  return {
    category,
    descriptor: findMetricDescriptor(metricId),
    metricId,
  };
});

const SECTION_LEGEND = vitalityCategories.map((category) => ({
  accentColor: category.accentColor,
  id: category.id,
  label: category.label.split(' ')[0],
  span: category.metricOrder.length,
}));

const OPTIONAL_TRACKING_INDEX = VITALITY_QUESTION_STEPS.length;

/**
 * Marks the step you're on in the progress bar. Brighter than every category
 * accent (#2E5530 / #447744 / #9DB87C) so the halo stays legible against the
 * fill it sits on.
 */
const ACTIVE_STEP_GLOW = '#7CC07C';

const parseSliderValue = (value: string, min: number, max: number) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  return Math.max(min, Math.min(max, Math.round(parsed)));
};

const buildTrackingDraft = (
  values: VitalityTrackingValues,
): VitalityTrackingDraftValues => ({
  preferences: values.preferences,
  testosteroneLevel: values.testosteroneLevel,
  exerciseDurationMinutes: values.exerciseDurationMinutes,
  exerciseIntensity: values.exerciseIntensity,
  sleepHours: parseSliderValue(values.sleepHours, 1, 10),
  stressLevel: parseSliderValue(values.stressLevel, 1, 10),
  weightLbs: values.weightLbs,
  notes: values.notes,
});

const buildTrackingPayload = (
  values: VitalityTrackingDraftValues,
): VitalityTrackingValues => ({
  preferences: values.preferences,
  testosteroneLevel: values.testosteroneLevel,
  exerciseDurationMinutes: values.exerciseDurationMinutes,
  exerciseIntensity: values.exerciseIntensity,
  sleepHours: values.sleepHours === null ? '' : String(values.sleepHours),
  stressLevel: values.stressLevel === null ? '' : String(values.stressLevel),
  weightLbs: values.weightLbs,
  notes: values.notes,
});

export default function VitalityLogScreen({
  initialTracking,
  initialValues,
  onClose,
  onLearnMore,
  onSave,
  onToggleTrackingPreference,
  preferencesLoading = false,
  skipOptionalTracking = false,
  style,
  trackingErrors,
  viewportWidth,
}: VitalityLogScreenProps) {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const insets = useSafeAreaInsets();
  const resolvedWidth = viewportWidth ?? width;
  const isMobile = resolvedWidth < TABLET_BREAKPOINT;
  // The question column is capped in px, so the width the meter and sliders
  // actually get is the cap — not the viewport — once we're past it.
  const columnWidth = Math.min(resolvedWidth, CONTENT_MAX_WIDTH);
  const scrollRef = useRef<ScrollView>(null);
  const [values, setValues] = useState<EnergyScores>(initialValues);
  const [tracking, setTracking] = useState<VitalityTrackingDraftValues>(
    buildTrackingDraft(initialTracking),
  );
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [activeMetricId, setActiveMetricId] = useState<EnergyScoreKey | null>(
    null,
  );
  const [restoreFocus, setRestoreFocus] = useState<(() => void) | null>(null);
  const [draftErrors, setDraftErrors] = useState<VitalityTrackingFieldErrors>(
    trackingErrors ?? {},
  );
  const [hasAdjustedAnyMetric, setHasAdjustedAnyMetric] = useState(false);
  // Progress is tracked per session rather than from `values`, so a re-assessment
  // starts with an empty bar even though every slider is pre-filled with the
  // previous score. A step counts once you adjust it or advance past it.
  const [completedSteps, setCompletedSteps] = useState<ReadonlySet<number>>(
    () => new Set<number>(),
  );

  const markStepComplete = useCallback((index: number) => {
    setCompletedSteps((current) => {
      if (index < 0 || current.has(index)) return current;
      const next = new Set(current);
      next.add(index);
      return next;
    });
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [activeStepIndex]);

  useEffect(() => {
    setDraftErrors(trackingErrors ?? {});
  }, [trackingErrors]);

  const summary = useMemo(() => summarizeEnergyScores(values), [values]);
  // A complete score requires all 10 metrics to be rated.
  const allMetricsRated = summary.score !== null;
  const activeQuestion =
    activeStepIndex < VITALITY_QUESTION_STEPS.length
      ? VITALITY_QUESTION_STEPS[activeStepIndex]
      : null;
  const isOptionalTrackingStep = activeStepIndex === OPTIONAL_TRACKING_INDEX;
  const isLastQuestion = activeStepIndex === VITALITY_QUESTION_STEPS.length - 1;
  const isLastStep = activeStepIndex === OPTIONAL_TRACKING_INDEX ||
    (skipOptionalTracking && isLastQuestion);
  const activeMetric = activeMetricId ? findMetricDescriptor(activeMetricId) : null;
  const primaryActionLabel = isOptionalTrackingStep
    ? `Save ${TRADEMARK_NAME}`
    : isLastQuestion
      ? skipOptionalTracking
        ? `Save ${TRADEMARK_NAME}`
        : 'Optional tracking'
      : 'Next question';
  // Block advancing past a metric until it's rated, and block the final save
  // until all 10 metrics have a value so a real /100 score always exists.
  const currentMetricRated = activeQuestion
    ? values[activeQuestion.metricId] !== null
    : true;
  const primaryDisabled = isLastStep ? !allMetricsRated : !currentMetricRated;
  const primaryHint = isLastStep
    ? 'Rate all 10 areas to get your score.'
    : 'Rate this area to continue.';

  const clearDraftError = useCallback((key: VitalityTrackingFieldErrorKey) => {
    setDraftErrors((current) => {
      if (!current[key]) return current;
      return { ...current, [key]: undefined };
    });
  }, []);

  const handleMetricChange = useCallback(
    (metricId: EnergyScoreKey, nextValue: number) => {
      setHasAdjustedAnyMetric(true);
      setValues((current) => ({ ...current, [metricId]: nextValue }));
      clearDraftError('vitalityRequired');
      markStepComplete(
        VITALITY_QUESTION_STEPS.findIndex((step) => step.metricId === metricId),
      );
    },
    [clearDraftError, markStepComplete],
  );

  const handleSave = useCallback(() => {
    if (!allMetricsRated) return;
    onSave(values, buildTrackingPayload(tracking));
  }, [allMetricsRated, onSave, tracking, values]);

  const handleOpenDescription = useCallback(
    (metricId: EnergyScoreKey, focusRestore?: (() => void) | null) => {
      setActiveMetricId(metricId);
      setRestoreFocus(() => focusRestore ?? null);
    },
    [],
  );

  const handleCloseDescription = useCallback(() => {
    setActiveMetricId(null);
    setRestoreFocus(null);
  }, []);

  const handleToggleTrackingPreference = useCallback(
    (key: VitalityTrackingToggleKey) => {
      setTracking((current) => ({
        ...current,
        preferences: {
          ...current.preferences,
          [key]: !current.preferences[key],
        },
      }));
      void onToggleTrackingPreference(key);
      setDraftErrors((current) => ({ ...current, vitalityRequired: undefined }));
    },
    [onToggleTrackingPreference],
  );

  const handleBackStep = useCallback(() => {
    setActiveStepIndex((current) => Math.max(0, current - 1));
  }, []);

  const handleNextStep = useCallback(() => {
    // Advancing is gated on the metric being rated, so leaving a pre-filled
    // value untouched still counts as reviewing that step.
    markStepComplete(activeStepIndex);
    setActiveStepIndex(Math.min(OPTIONAL_TRACKING_INDEX, activeStepIndex + 1));
  }, [activeStepIndex, markStepComplete]);

  return (
    <View style={[styles.screen, style]}>
      <View style={[styles.header, layoutStyles.constrained]}>
        <View style={styles.headerOffset} />
        <View style={styles.headerCopy} />
        <Pressable
          accessibilityLabel={`Close ${TRADEMARK_NAME}`}
          accessibilityRole="button"
          hitSlop={10}
          onPress={onClose}
          style={styles.closeButton}
          testID="vitality-close"
        >
          <X color={palette.text} size={18} />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        bounces={false}
        contentContainerStyle={[
          styles.content,
          isMobile && styles.contentMobile,
          activeQuestion && styles.contentQuestionStep,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
        testID="vitality-scroll"
      >
        <View style={styles.progressBlock}>
          {isOptionalTrackingStep ? null : (
            <View style={styles.progressMetaRow}>
              <Text style={styles.progressMetaTitle}>YOUR PROGRESS</Text>
              <Text style={styles.progressMetaCount}>
                {activeStepIndex + 1} of {VITALITY_QUESTION_STEPS.length}
              </Text>
            </View>
          )}
          {!isOptionalTrackingStep ? (
            <>
              <View style={styles.progressRow}>
                {VITALITY_QUESTION_STEPS.map((step, index) => {
                  const active = index === activeStepIndex;
                  const completed = completedSteps.has(index);

                  return (
                    <Pressable
                      key={`progress-${step.metricId}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`Question ${index + 1} of ${
                        VITALITY_QUESTION_STEPS.length
                      }${
                        active
                          ? ', current step'
                          : completed
                            ? ', answered'
                            : ', not answered yet'
                      }`}
                      hitSlop={{ top: 18, bottom: 18 }}
                      onPress={() => setActiveStepIndex(index)}
                      style={[
                        styles.progressSegment,
                        {
                          backgroundColor:
                            completed || active
                              ? step.category.accentColor
                              : step.category.accentTint,
                        },
                        active && styles.progressSegmentActive,
                      ]}
                      testID={`vitality-progress-${index}`}
                    />
                  );
                })}
              </View>
              <View style={styles.sectionLegend} accessibilityLabel="Assessment sections">
                {SECTION_LEGEND.map((section) => (
                  <View
                    key={section.id}
                    style={[styles.sectionLegendItem, { flex: section.span }]}
                  >
                    <Text
                      style={[styles.sectionLegendLabel, { color: section.accentColor }]}
                    >
                      {section.label}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </View>

        {activeQuestion ? (
          <View style={styles.questionCard} testID="vitality-question-card">
            <MetricRow
              accentColor={activeQuestion.category.accentColor}
              accentTint={activeQuestion.category.accentTint}
              descriptor={activeQuestion.descriptor}
              expandGestureArea
              metricId={activeQuestion.metricId}
              onChange={(nextValue) =>
                handleMetricChange(activeQuestion.metricId, nextValue)
              }
              onLearnMore={onLearnMore}
              onOpenDescription={handleOpenDescription}
              showDragHint={
                values[activeQuestion.metricId] === null && !hasAdjustedAnyMetric
              }
              value={values[activeQuestion.metricId]}
              viewportWidth={columnWidth}
            />
          </View>
        ) : (
          <OptionalTrackingCard
            errors={draftErrors}
            loadingPreferences={preferencesLoading}
            onChange={(updates) => {
              setTracking((current) => ({ ...current, ...updates }));
            }}
            onClearError={clearDraftError}
            onTogglePreference={handleToggleTrackingPreference}
            values={tracking}
          />
        )}
      </ScrollView>

      <View
        style={[
          styles.footerNav,
          isMobile && styles.footerNavMobile,
          // The meter's Modal is forced edge-to-edge on Android, so it draws under the
          // system nav bar (permanent with 3-button navigation); keep the buttons above it.
          Platform.OS === 'android' && { marginBottom: insets.bottom },
        ]}
        testID="vitality-footer-nav"
      >
        {primaryDisabled ? (
          <Text style={styles.footerHint}>{primaryHint}</Text>
        ) : null}
        <View style={[styles.footerNavInner, layoutStyles.constrained]}>
          <Pressable
            accessibilityRole="button"
            disabled={activeStepIndex === 0}
            onPress={handleBackStep}
            style={[
              styles.secondaryButton,
              styles.footerBackButton,
              activeStepIndex === 0 && styles.secondaryButtonDisabled,
            ]}
            testID="vitality-back"
          >
            <Text style={styles.secondaryButtonLabel}>Back</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={primaryDisabled}
            onPress={isLastStep ? handleSave : handleNextStep}
            style={[
              styles.primaryButton,
              styles.footerPrimaryButton,
              primaryDisabled && styles.primaryButtonDisabled,
            ]}
            testID={isLastStep ? 'vitality-save' : 'vitality-next'}
          >
            <Text style={styles.primaryButtonLabel}>{primaryActionLabel}</Text>
          </Pressable>
        </View>
      </View>

      <DescriptionDialog
        metric={activeMetric}
        onClose={handleCloseDescription}
        restoreFocus={restoreFocus}
        visible={Boolean(activeMetric)}
        viewportWidth={resolvedWidth}
      />
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: palette.background,
      gap: 16,
      padding: 20,
    },
    scrollView: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    headerCopy: {
      flex: 1,
      alignItems: 'center',
      gap: 0,
    },
    headerOffset: {
      width: 40,
      height: 40,
      flexShrink: 0,
    },
    closeButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      flexShrink: 0,
    },
    subtitle: {
      color: palette.textMuted,
      fontSize: 14,
      fontWeight: '600',
      textAlign: 'center',
    },
    content: {
      gap: 18,
      paddingBottom: 20,
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: 'center',
    },
    contentMobile: {
      paddingBottom: 28,
    },
    contentQuestionStep: {
      flexGrow: 1,
    },
    progressBlock: {
      gap: 10,
      alignSelf: 'stretch',
      width: '100%',
    },
    progressMetaRow: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 16,
    },
    progressMetaTitle: {
      color: palette.text,
      fontSize: 16,
      lineHeight: 20,
      fontWeight: '800',
    },
    progressMetaCount: {
      color: palette.textMuted,
      fontSize: 16,
      lineHeight: 20,
      fontWeight: '700',
    },
    sectionLegend: {
      alignItems: 'stretch',
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: 7,
      justifyContent: 'space-between',
    },
    sectionLegendItem: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 0,
    },
    sectionLegendLabel: {
      fontSize: 12,
      fontWeight: '700',
      letterSpacing: 1.2,
      textAlign: 'center',
      textTransform: 'uppercase',
    },
    progressEyebrow: {
      color: palette.textMuted,
      fontSize: 10,
      fontFamily: 'SpaceMono',
      fontWeight: '500',
      letterSpacing: 1.8,
      textTransform: 'uppercase',
    },
    progressTitle: {
      color: palette.text,
      fontSize: 28,
      lineHeight: 34,
      fontWeight: '800',
    },
    progressRow: {
      // Centered so the taller active segment grows about its own axis instead
      // of hanging the shorter ones off the top edge.
      alignItems: 'center',
      flexDirection: 'row',
      gap: 7,
      alignSelf: 'stretch',
      width: '100%',
    },
    progressSegment: {
      flex: 1,
      height: 7,
      borderRadius: 999,
    },
    // The glow carries this on iOS/web; the ring and the extra height carry it on
    // Android, where a coloured shadow on a 7pt pill is barely perceptible.
    progressSegmentActive: {
      height: 11,
      borderWidth: 2,
      borderColor: ACTIVE_STEP_GLOW,
      shadowColor: ACTIVE_STEP_GLOW,
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.9,
      shadowRadius: 6,
      elevation: 6,
    },
    bodyText: {
      color: palette.textMuted,
      fontSize: 12,
      lineHeight: 18,
      fontWeight: '400',
    },
    questionCard: {
      flex: 1,
      alignSelf: 'stretch',
      minHeight: 0,
      padding: 0,
      gap: 20,
    },
    footerNav: {
      borderTopWidth: 1,
      borderTopColor: palette.border,
      paddingTop: 14,
      backgroundColor: palette.background,
    },
    footerNavMobile: {
      paddingBottom: 4,
    },
    footerHint: {
      color: palette.textMuted,
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
      marginBottom: 10,
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      alignSelf: 'center',
    },
    footerNavInner: {
      flexDirection: 'row',
      gap: 10,
    },
    footerBackButton: {
      minWidth: 92,
    },
    footerPrimaryButton: {
      flex: 1,
    },
    primaryButton: {
      minHeight: 48,
      minWidth: 104,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.primary,
      paddingHorizontal: 16,
    },
    primaryButtonDisabled: {
      opacity: 0.45,
    },
    primaryButtonLabel: {
      color: palette.surface,
      fontSize: 16,
      fontWeight: '500',
    },
    secondaryButton: {
      minHeight: 44,
      minWidth: 88,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      paddingHorizontal: 14,
    },
    secondaryButtonDisabled: {
      opacity: 0.45,
    },
    secondaryButtonLabel: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '700',
    },
  });
