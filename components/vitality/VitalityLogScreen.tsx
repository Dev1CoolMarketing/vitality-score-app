import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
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
import type { VitalityTrackingPreferences } from '@/lib/api/customers';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';
import {
  summarizeEnergyScores,
  type EnergyScoreKey,
  type EnergyScores,
  vitalityMetricOrder,
} from '@/lib/vitality';

type VitalityLogScreenProps = {
  initialTracking: VitalityTrackingValues;
  initialValues: EnergyScores;
  onClose: () => void;
  onSave: (values: EnergyScores, tracking: VitalityTrackingValues) => void;
  onToggleTrackingPreference: (
    key: keyof VitalityTrackingPreferences,
  ) => void | Promise<void>;
  preferencesLoading?: boolean;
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
  onSave,
  onToggleTrackingPreference,
  preferencesLoading = false,
  style,
  trackingErrors,
  viewportWidth,
}: VitalityLogScreenProps) {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const resolvedWidth = viewportWidth ?? width;
  const isMobile = resolvedWidth < 768;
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
  const isLastStep = activeStepIndex === OPTIONAL_TRACKING_INDEX;
  const activeMetric = activeMetricId ? findMetricDescriptor(activeMetricId) : null;
  const primaryActionLabel = isOptionalTrackingStep
    ? 'Save Vitality Score'
    : activeStepIndex === VITALITY_QUESTION_STEPS.length - 1
      ? 'Optional tracking'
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
      setValues((current) => ({ ...current, [metricId]: nextValue }));
      setDraftErrors((current) => ({ ...current, vitalityRequired: undefined }));
    },
    [],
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
    (key: keyof VitalityTrackingPreferences) => {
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
    setActiveStepIndex((current) =>
      Math.min(OPTIONAL_TRACKING_INDEX, current + 1),
    );
  }, []);

  return (
    <View style={[styles.screen, style]}>
      <View style={styles.header}>
        <View style={styles.headerOffset} />
        <View style={styles.headerCopy} />
        <Pressable
          accessibilityLabel="Close Vitality Score"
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
        contentContainerStyle={[styles.content, isMobile && styles.contentMobile]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.progressBlock}>
          {isOptionalTrackingStep ? null : (
            <View style={styles.progressMetaRow}>
              <Text style={styles.progressMetaLabel}>Your progress</Text>
              <Text style={styles.progressMetaLabel}>
                {activeStepIndex + 1} of {VITALITY_QUESTION_STEPS.length}
              </Text>
            </View>
          )}
          {!isOptionalTrackingStep ? (
            <>
              <View style={styles.progressRow}>
                {VITALITY_QUESTION_STEPS.map((step, index) => {
                  const active = index === activeStepIndex;
                  const complete = index < activeStepIndex;

                  return (
                    <Pressable
                      key={`progress-${step.metricId}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Go to question ${index + 1}`}
                      hitSlop={{ top: 14, bottom: 14 }}
                      onPress={() => setActiveStepIndex(index)}
                      style={[
                        styles.progressSegment,
                        {
                          backgroundColor:
                            complete || active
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
          <View style={styles.questionCard}>
            <MetricRow
              accentColor={activeQuestion.category.accentColor}
              accentTint={activeQuestion.category.accentTint}
              categoryLabel={activeQuestion.category.label.replace(/ Score™$/, '')}
              descriptor={activeQuestion.descriptor}
              metricId={activeQuestion.metricId}
              onChange={(nextValue) =>
                handleMetricChange(activeQuestion.metricId, nextValue)
              }
              onOpenDescription={handleOpenDescription}
              value={values[activeQuestion.metricId]}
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

      <View style={[styles.footerNav, isMobile && styles.footerNavMobile]}>
        {primaryDisabled ? (
          <Text style={styles.footerHint}>{primaryHint}</Text>
        ) : null}
        <View style={styles.footerNavInner}>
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
    },
    contentMobile: {
      paddingBottom: 28,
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
    progressMetaLabel: {
      color: palette.textMuted,
      fontSize: 10,
      fontFamily: 'SpaceMono',
      fontWeight: '500',
      letterSpacing: 0.4,
      textTransform: 'none',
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
    progressSegmentActive: {
      transform: [{ scaleY: 1.15 }],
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
