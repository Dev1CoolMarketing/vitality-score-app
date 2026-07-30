import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Brain,
  Check,
  ChevronDown,
  Droplet,
  Dumbbell,
  Info,
  Moon,
  Plus,
  Scale,
  type LucideIcon,
} from 'lucide-react-native';

import {
  exerciseIntensityOptions,
  optionalTrackingSliderCopy,
  vitalityTrackingPreferenceOptions,
} from '@/components/vitality/copy';
import { buildSliderDescriptorMap } from '@/components/vitality/config';
import TrackingSliderField from '@/components/vitality/TrackingSliderField';
import { useAppTheme } from '@/hooks/useAppTheme';
import type {
  VitalityTrackingDraftValues,
  VitalityTrackingFieldErrorKey,
  VitalityTrackingFieldErrors,
} from '@/components/vitality/types';
import type { VitalityTrackingToggleKey } from '@/lib/api/customers';
import type { AppPalette } from '@/lib/theme/appTheme';
import { TRADEMARK_NAME } from '@/lib/branding';

type OptionalTrackingCardProps = {
  errors: VitalityTrackingFieldErrors;
  loadingPreferences?: boolean;
  onChange: (
    updates: Partial<Omit<VitalityTrackingDraftValues, 'preferences'>>,
  ) => void;
  onClearError: (key: VitalityTrackingFieldErrorKey) => void;
  onTogglePreference: (key: VitalityTrackingToggleKey) => void;
  values: VitalityTrackingDraftValues;
};

const sleepDescriptors = buildSliderDescriptorMap(
  optionalTrackingSliderCopy.sleepHours.selectedDescriptors,
  optionalTrackingSliderCopy.sleepHours.scoreOffset,
);
const stressDescriptors = buildSliderDescriptorMap(
  optionalTrackingSliderCopy.stressLevel.selectedDescriptors,
  optionalTrackingSliderCopy.stressLevel.scoreOffset,
);

const preferenceIcons: Record<VitalityTrackingToggleKey, LucideIcon> = {
  includeTestosterone: Droplet,
  includeExercise: Dumbbell,
  includeSleep: Moon,
  includeStress: Brain,
  includeWeight: Scale,
};

export default function OptionalTrackingCard({
  errors,
  loadingPreferences = false,
  onChange,
  onClearError,
  onTogglePreference,
  values,
}: OptionalTrackingCardProps) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [noteOpen, setNoteOpen] = useState(Boolean(values.notes.trim()));
  const [intensityPickerOpen, setIntensityPickerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    if (values.notes.trim()) {
      setNoteOpen(true);
    }
  }, [values.notes]);

  const selectedIntensityLabel = useMemo(
    () => values.exerciseIntensity || 'Select intensity',
    [values.exerciseIntensity],
  );
  const showBodyMetricsRow =
    values.preferences.includeTestosterone && values.preferences.includeWeight;

  const clearGroupError = (key: VitalityTrackingFieldErrorKey) => {
    onClearError(key);
    onClearError('vitalityRequired');
  };

  return (
    <>
      <View style={styles.card}>
        <View style={styles.optionalIntro}>
          <View style={styles.optionalHeader}>
            <Text style={styles.optionalTitle}>Optional</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="What is optional tracking?"
              accessibilityHint={`Optional tracking helps explain and sharpen your ${TRADEMARK_NAME}`}
              hitSlop={8}
              onPress={() => setInfoOpen(true)}
              style={styles.infoButton}
              testID="optional-tracking-info"
            >
              <Info color={palette.textMuted} size={16} />
            </Pressable>
          </View>
        </View>

        <View style={styles.preferenceRow}>
          {vitalityTrackingPreferenceOptions.map((option) => {
            const selected = Boolean(values.preferences[option.key]);
            const Icon = preferenceIcons[option.key];
            return (
              <Pressable
                key={option.key}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${
                  selected ? 'Disable' : 'Enable'
                } ${option.label}`}
                disabled={loadingPreferences}
                onPress={() => onTogglePreference(option.key)}
                style={[
                  styles.preferenceItem,
                  loadingPreferences && styles.optionRowDisabled,
                ]}
                testID={`optional-tracking-option-${option.key}`}
              >
                <View
                  style={[
                    styles.preferenceIconWrap,
                    selected && styles.preferenceIconWrapActive,
                  ]}
                >
                  <Icon
                    color={selected ? palette.accent : palette.textMuted}
                    size={22}
                  />
                </View>
                <Text
                  style={[
                    styles.preferenceLabel,
                    selected && styles.preferenceLabelActive,
                  ]}
                  numberOfLines={1}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {showBodyMetricsRow ? (
          <View style={styles.compactRow}>
            <View style={styles.fieldStack}>
              <View style={styles.compactRowLabelBlock}>
                <Text style={styles.fieldLabel}>Testosterone</Text>
                <Text style={styles.labelSubtle}>(ng/dL)</Text>
              </View>
              <TextInput
                keyboardType="decimal-pad"
                onChangeText={(nextValue) => {
                  onChange({ testosteroneLevel: nextValue });
                  clearGroupError('testosteroneLevel');
                }}
                placeholder="700"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  errors.testosteroneLevel && styles.inputError,
                ]}
                value={values.testosteroneLevel}
              />
              {errors.testosteroneLevel ? (
                <Text style={styles.errorText}>{errors.testosteroneLevel}</Text>
              ) : null}
            </View>
            <View style={styles.fieldStack}>
              <View style={styles.compactRowLabelBlock}>
                <Text style={styles.fieldLabel}>Weight (lb)</Text>
              </View>
              <TextInput
                keyboardType="decimal-pad"
                onChangeText={(nextValue) => {
                  onChange({ weightLbs: nextValue });
                  clearGroupError('weightLbs');
                }}
                placeholder="180"
                placeholderTextColor={palette.textMuted}
                style={[styles.input, errors.weightLbs && styles.inputError]}
                value={values.weightLbs}
              />
              {errors.weightLbs ? (
                <Text style={styles.errorText}>{errors.weightLbs}</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {values.preferences.includeTestosterone && !showBodyMetricsRow ? (
          <View style={styles.fieldStack}>
            <View>
              <Text style={styles.fieldLabel}>Testosterone</Text>
              <Text style={styles.labelSubtle}>(ng/dL)</Text>
            </View>
            <TextInput
              keyboardType="decimal-pad"
              onChangeText={(nextValue) => {
                onChange({ testosteroneLevel: nextValue });
                clearGroupError('testosteroneLevel');
              }}
              placeholder="700"
              placeholderTextColor={palette.textMuted}
              style={[
                styles.input,
                errors.testosteroneLevel && styles.inputError,
              ]}
              value={values.testosteroneLevel}
            />
            {errors.testosteroneLevel ? (
              <Text style={styles.errorText}>{errors.testosteroneLevel}</Text>
            ) : null}
          </View>
        ) : null}

        {values.preferences.includeExercise ? (
          <View style={styles.row}>
            <View style={styles.fieldStack}>
              <Text style={styles.fieldLabel}>Exercise duration (min)</Text>
              <TextInput
                keyboardType="number-pad"
                onChangeText={(nextValue) => {
                  onChange({ exerciseDurationMinutes: nextValue });
                  clearGroupError('exerciseDurationMinutes');
                }}
                placeholder="45"
                placeholderTextColor={palette.textMuted}
                style={[
                  styles.input,
                  errors.exerciseDurationMinutes && styles.inputError,
                ]}
                value={values.exerciseDurationMinutes}
              />
              {errors.exerciseDurationMinutes ? (
                <Text style={styles.errorText}>
                  {errors.exerciseDurationMinutes}
                </Text>
              ) : null}
            </View>
            <View style={styles.fieldStack}>
              <Text style={styles.fieldLabel}>Intensity</Text>
              <Pressable
                accessibilityLabel={`Intensity: ${selectedIntensityLabel}. Tap to change.`}
                accessibilityRole="button"
                onPress={() => setIntensityPickerOpen(true)}
                style={styles.pickerButton}
              >
                <Text
                  style={[
                    styles.pickerButtonLabel,
                    !values.exerciseIntensity && styles.pickerButtonPlaceholder,
                  ]}
                >
                  {selectedIntensityLabel}
                </Text>
                <ChevronDown color={palette.textMuted} size={16} />
              </Pressable>
            </View>
          </View>
        ) : null}

        {values.preferences.includeSleep ? (
          <TrackingSliderField
            accentColor="#5E9E5E"
            accentTint="#E7EED7"
            errorMessage={errors.sleepHours}
            label="Hours of sleep"
            max={10}
            min={1}
            onChange={(nextValue) => {
              onChange({ sleepHours: nextValue });
              clearGroupError('sleepHours');
            }}
            selectedDescriptors={sleepDescriptors}
            value={values.sleepHours}
          />
        ) : null}

        {values.preferences.includeStress ? (
          <TrackingSliderField
            accentColor="#B7791F"
            accentTint="#F3E7D2"
            errorMessage={errors.stressLevel}
            label="Stress level"
            max={10}
            min={1}
            onChange={(nextValue) => {
              onChange({ stressLevel: nextValue });
              clearGroupError('stressLevel');
            }}
            selectedDescriptors={stressDescriptors}
            value={values.stressLevel}
          />
        ) : null}

        {values.preferences.includeWeight && !showBodyMetricsRow ? (
          <View style={styles.fieldStack}>
            <Text style={styles.fieldLabel}>Weight (lb)</Text>
            <TextInput
              keyboardType="decimal-pad"
              onChangeText={(nextValue) => {
                onChange({ weightLbs: nextValue });
                clearGroupError('weightLbs');
              }}
              placeholder="180"
              placeholderTextColor={palette.textMuted}
              style={[styles.input, errors.weightLbs && styles.inputError]}
              value={values.weightLbs}
            />
            {errors.weightLbs ? (
              <Text style={styles.errorText}>{errors.weightLbs}</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.noteSection}>
          {!noteOpen && !values.notes.trim() ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setNoteOpen(true)}
              style={styles.noteLink}
            >
              <Plus color={palette.accent} size={16} />
              <Text style={styles.noteLinkLabel}>Add a note</Text>
              <Text style={styles.noteOptionalLabel}>optional</Text>
            </Pressable>
          ) : (
            <View style={styles.noteInputWrap}>
              <Text style={styles.fieldLabel}>Note</Text>
              <TextInput
                multiline
                onChangeText={(nextValue) => onChange({ notes: nextValue })}
                placeholder="How you felt, recovery notes, or anything worth remembering."
                placeholderTextColor={palette.textMuted}
                style={styles.noteInput}
                textAlignVertical="top"
                value={values.notes}
              />
            </View>
          )}
        </View>

        {errors.vitalityRequired ? (
          <Text style={styles.errorText}>{errors.vitalityRequired}</Text>
        ) : null}
      </View>

      <Modal
        animationType="slide"
        onRequestClose={() => setIntensityPickerOpen(false)}
        transparent
        visible={intensityPickerOpen}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setIntensityPickerOpen(false)}
          />
          <View accessibilityViewIsModal style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Intensity</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setIntensityPickerOpen(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeLabel}>Close</Text>
              </Pressable>
            </View>
            <View style={styles.optionList}>
              {exerciseIntensityOptions.map((option) => {
                const selected = values.exerciseIntensity === option;
                return (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      onChange({ exerciseIntensity: option });
                      onClearError('vitalityRequired');
                      setIntensityPickerOpen(false);
                    }}
                    style={[
                      styles.optionRow,
                      selected && styles.optionRowSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionLabel,
                        selected && styles.optionLabelSelected,
                      ]}
                    >
                      {option}
                    </Text>
                    {selected ? (
                      <Check color={palette.accent} size={18} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setInfoOpen(false)}
        transparent
        visible={infoOpen}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setInfoOpen(false)}
          />
          <View accessibilityViewIsModal style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Optional tracking</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setInfoOpen(false)}
                style={styles.closeButton}
              >
                <Text style={styles.closeLabel}>Close</Text>
              </Pressable>
            </View>
            <Text style={styles.optionalHint}>
              Adding these details helps explain and sharpen your {TRADEMARK_NAME}™ over time. Skip anything you like — your score still works
              without them.
            </Text>
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    padding: 16,
    gap: 16,
  },
  optionalIntro: {
    gap: 6,
  },
  optionalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionalTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  infoButton: {
    padding: 2,
  },
  optionalHint: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  preferenceRow: {
    flexDirection: 'row',
    gap: 8,
  },
  preferenceItem: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  preferenceIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
  },
  preferenceIconWrapActive: {
    borderColor: palette.accent,
    backgroundColor: palette.surfaceMuted,
  },
  preferenceLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  preferenceLabelActive: {
    color: palette.accent,
    fontWeight: '700',
  },
  header: {
    gap: 8,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surfaceMuted,
  },
  headerCopy: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: palette.text,
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  toggleSection: {
    gap: 10,
  },
  toggleButton: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleButtonCopy: {
    flex: 1,
    gap: 2,
  },
  toggleButtonLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  toggleButtonMeta: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  toggleSummary: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  optionRowDisabled: {
    opacity: 0.55,
  },
  optionPressArea: {
    flex: 1,
  },
  optionCopy: {
    gap: 3,
  },
  optionHint: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-end',
  },
  compactRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  compactRowLabelBlock: {
    minHeight: 36,
    justifyContent: 'flex-start',
  },
  fieldStack: {
    flex: 1,
    gap: 8,
  },
  fieldLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  labelSubtle: {
    color: palette.textMuted,
    fontSize: 13,
    marginTop: 2,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 14,
    color: palette.text,
    fontSize: 15,
  },
  inputError: {
    borderColor: palette.danger,
    backgroundColor:
      palette.background === '#0F140E' ? 'rgba(138, 50, 32, 0.22)' : '#F4E7E1',
  },
  pickerButton: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  pickerButtonLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '600',
  },
  pickerButtonPlaceholder: {
    color: palette.textMuted,
    fontWeight: '500',
  },
  noteSection: {
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingTop: 14,
  },
  noteLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  noteLinkLabel: {
    color: palette.accent,
    fontSize: 15,
    fontWeight: '700',
  },
  noteOptionalLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  noteInputWrap: {
    gap: 8,
  },
  noteInput: {
    minHeight: 108,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: palette.text,
    fontSize: 15,
    lineHeight: 22,
  },
  errorText: {
    color: palette.dangerText,
    fontSize: 13,
    lineHeight: 18,
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: palette.overlay,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 20,
    gap: 14,
  },
  handle: {
    alignSelf: 'center',
    width: 48,
    height: 5,
    borderRadius: 999,
    backgroundColor: palette.border,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  sheetTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '800',
  },
  sheetSubtitle: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  closeButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  closeLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  optionList: {
    gap: 8,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.backgroundElevated,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  optionRowSelected: {
    borderColor: palette.accent,
    backgroundColor:
      palette.background === '#0F140E' ? 'rgba(124, 192, 124, 0.14)' : '#EEF3E6',
  },
  optionLabel: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '600',
  },
  optionLabelSelected: {
    fontWeight: '700',
  },
});
