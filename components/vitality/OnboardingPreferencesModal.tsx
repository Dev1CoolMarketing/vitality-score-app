import { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import {
  Brain,
  Check,
  Droplet,
  Dumbbell,
  Moon,
  Scale,
  type LucideIcon,
} from 'lucide-react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';
import type {
  VitalityTrackingPreferences,
  VitalityTrackingToggleKey,
} from '@/lib/api/customers';

/** Pre-filled target for total testosterone; the user can change it. */
export const DEFAULT_TESTOSTERONE_GOAL_NG_DL = 800;

const MAX_TESTOSTERONE_GOAL_NG_DL = 2000;

const trackingOptions: {
  key: VitalityTrackingToggleKey;
  label: string;
  description: string;
  Icon: LucideIcon;
}[] = [
  {
    key: 'includeTestosterone',
    label: 'Testosterone',
    description: 'Add your testosterone readings to future check-ins.',
    Icon: Droplet,
  },
  {
    key: 'includeExercise',
    label: 'Exercise',
    description: 'Track activity and intensity.',
    Icon: Dumbbell,
  },
  {
    key: 'includeSleep',
    label: 'Sleep',
    description: 'Include sleep duration with each score.',
    Icon: Moon,
  },
  {
    key: 'includeStress',
    label: 'Stress',
    description: 'Factor in stress levels.',
    Icon: Brain,
  },
  {
    key: 'includeWeight',
    label: 'Weight',
    description: 'Keep body composition context available.',
    Icon: Scale,
  },
];

type OnboardingPreferencesModalProps = {
  initialPreferences?: VitalityTrackingPreferences | null;
  /** Fires once the close animation finishes (iOS and web only). */
  onDismiss?: () => void;
  onSave: (preferences: VitalityTrackingPreferences) => void | Promise<void>;
  onSkip: () => void;
  saving?: boolean;
  visible: boolean;
};

export default function OnboardingPreferencesModal({
  initialPreferences,
  onDismiss,
  onSave,
  onSkip,
  saving = false,
  visible,
}: OnboardingPreferencesModalProps) {
  const { palette } = useAppTheme();
  const styles = createStyles(palette);
  // Read the context directly (null outside a provider) rather than the hook,
  // which throws there. Keeps Skip clear of the iPhone home indicator.
  const bottomInset = useContext(SafeAreaInsetsContext)?.bottom ?? 0;
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [goal, setGoal] = useState(String(DEFAULT_TESTOSTERONE_GOAL_NG_DL));

  // Re-seed each time it opens so a reopen never shows a stale draft.
  useEffect(() => {
    if (!visible) return;
    setSelected({
      includeTestosterone: Boolean(initialPreferences?.includeTestosterone),
      includeExercise: Boolean(initialPreferences?.includeExercise),
      includeSleep: Boolean(initialPreferences?.includeSleep),
      includeStress: Boolean(initialPreferences?.includeStress),
      includeWeight: Boolean(initialPreferences?.includeWeight),
    });
    setGoal(
      initialPreferences?.testosteroneGoalNgDl != null
        ? String(initialPreferences.testosteroneGoalNgDl)
        : String(DEFAULT_TESTOSTERONE_GOAL_NG_DL),
    );
  }, [initialPreferences, visible]);

  const tracksTestosterone = Boolean(selected.includeTestosterone);
  const parsedGoal = Number(goal.trim());
  const goalValid =
    goal.trim().length > 0 &&
    Number.isFinite(parsedGoal) &&
    parsedGoal > 0 &&
    parsedGoal <= MAX_TESTOSTERONE_GOAL_NG_DL;
  // The goal only matters (and is only shown) when testosterone is tracked.
  const canSave = (!tracksTestosterone || goalValid) && !saving;

  const handleSave = () => {
    if (!canSave) return;
    void onSave({
      includeTestosterone: tracksTestosterone,
      includeExercise: Boolean(selected.includeExercise),
      includeSleep: Boolean(selected.includeSleep),
      includeStress: Boolean(selected.includeStress),
      includeWeight: Boolean(selected.includeWeight),
      // The server merges preferences, so leaving the goal out keeps any saved value.
      ...(tracksTestosterone ? { testosteroneGoalNgDl: parsedGoal } : {}),
    });
  };

  return (
    <Modal
      animationType="fade"
      onDismiss={onDismiss}
      // Android back must not skip mid-save: that would queue the walkthrough
      // before the save settles (the Skip button is disabled for the same reason).
      onRequestClose={saving ? () => undefined : onSkip}
      transparent
      visible={visible}
    >
      {/* The goal field sits just above Save; without this the iOS number pad
          covers both (Android's modal window already resizes for the keyboard). */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.backdrop} />
        <View
          accessibilityViewIsModal
          style={[styles.card, { paddingBottom: 28 + bottomInset }]}
          testID="onboarding-preferences-modal"
        >
          <Text accessibilityRole="header" style={styles.title}>
            Let’s set up your preferences
          </Text>
          <Text style={styles.body}>
            Choose what you want to track alongside your V-Number™. You can change any
            of this later in Track.
          </Text>

          <ScrollView
            contentContainerStyle={styles.listContent}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            style={styles.list}
          >
            {trackingOptions.map((option) => {
              const isSelected = Boolean(selected[option.key]);
              const Icon = option.Icon;

              return (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isSelected }}
                  key={option.key}
                  onPress={() =>
                    setSelected((current) => ({
                      ...current,
                      [option.key]: !current[option.key],
                    }))
                  }
                  style={[styles.option, isSelected && styles.optionSelected]}
                  testID={`onboarding-preference-${option.key}`}
                >
                  <View style={styles.optionIcon}>
                    <Icon
                      color={isSelected ? palette.accentText : palette.textMuted}
                      size={18}
                      strokeWidth={2.3}
                    />
                  </View>
                  <View style={styles.optionCopy}>
                    <Text style={styles.optionLabel}>{option.label}</Text>
                    <Text style={styles.optionDescription}>{option.description}</Text>
                  </View>
                  <View style={[styles.check, isSelected && styles.checkSelected]}>
                    {isSelected ? <Check color="#FFFFFF" size={14} strokeWidth={2.8} /> : null}
                  </View>
                </Pressable>
              );
            })}

            {tracksTestosterone ? (
              <View style={styles.goalBlock}>
                <Text style={styles.goalLabel}>Total testosterone goal</Text>
                <View style={styles.goalRow}>
                  <TextInput
                    accessibilityLabel="Total testosterone goal in nanograms per deciliter"
                    keyboardType="number-pad"
                    maxLength={4}
                    onChangeText={(value) => setGoal(value.replace(/[^0-9]/g, ''))}
                    placeholder={String(DEFAULT_TESTOSTERONE_GOAL_NG_DL)}
                    placeholderTextColor={palette.textMuted}
                    style={styles.goalInput}
                    testID="onboarding-preference-testosterone-goal"
                    value={goal}
                  />
                  <Text style={styles.goalUnit}>ng/dL</Text>
                </View>
                {goalValid ? (
                  <Text style={styles.goalHint}>
                    Your personal target, saved with your preferences.
                  </Text>
                ) : (
                  <Text accessibilityLiveRegion="polite" role="alert" style={styles.goalError}>
                    Enter a goal between 1 and {MAX_TESTOSTERONE_GOAL_NG_DL} ng/dL.
                  </Text>
                )}
              </View>
            ) : null}
          </ScrollView>

          <Pressable
            // Static name: the spinner replaces the label while saving.
            accessibilityLabel="Save preferences"
            accessibilityRole="button"
            accessibilityState={{ busy: saving }}
            disabled={!canSave}
            onPress={handleSave}
            style={[styles.primaryButton, !canSave && styles.primaryDisabled]}
            testID="onboarding-preferences-save"
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryLabel}>Save preferences</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={onSkip}
            style={styles.skipButton}
            testID="onboarding-preferences-skip"
          >
            <Text style={styles.skipLabel}>Skip for now</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: palette.overlay,
    },
    // Bottom sheet on phones; capped and centred so it stays a sheet on web/tablet.
    card: {
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.backgroundElevated,
      paddingHorizontal: 22,
      paddingTop: 20,
      gap: 12,
      maxHeight: '88%',
    },
    title: {
      color: palette.text,
      fontSize: 22,
      fontWeight: '900',
    },
    body: {
      color: palette.textMuted,
      fontSize: 15,
      lineHeight: 22,
    },
    list: {
      flexGrow: 0,
    },
    listContent: {
      gap: 10,
      paddingBottom: 4,
    },
    option: {
      minHeight: 60,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceInset,
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    // accentText, not accentStrong: on dark, accentStrong is fainter than the
    // unselected border and would make the chosen row look quieter.
    optionSelected: {
      borderColor: palette.accentText,
      backgroundColor: palette.selectionTint,
    },
    optionIcon: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.backgroundElevated,
    },
    optionCopy: {
      flex: 1,
      gap: 2,
    },
    optionLabel: {
      color: palette.text,
      fontSize: 15,
      fontWeight: '800',
    },
    optionDescription: {
      color: palette.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    // The empty circle is the only unchecked cue, so its edge needs 3:1:
    // palette.border is ~2.1:1 on surfaceInset in light.
    check: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: palette.textMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkSelected: {
      borderColor: palette.accentStrong,
      backgroundColor: palette.accentStrong,
    },
    goalBlock: {
      gap: 8,
      paddingTop: 6,
    },
    goalLabel: {
      color: palette.text,
      fontSize: 13,
      fontWeight: '800',
      letterSpacing: 1.1,
      textTransform: 'uppercase',
    },
    goalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    goalInput: {
      flex: 1,
      minHeight: 48,
      borderRadius: 14,
      borderWidth: 1,
      // Field edge needs 3:1 against the card; palette.border is ~2.7:1 in light.
      borderColor: palette.textMuted,
      backgroundColor: palette.surfaceInset,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: palette.text,
    },
    goalUnit: {
      color: palette.textMuted,
      fontSize: 14,
      fontWeight: '700',
    },
    goalHint: {
      color: palette.textMuted,
      fontSize: 13,
      lineHeight: 18,
    },
    goalError: {
      color: palette.dangerText,
      fontSize: 13,
      lineHeight: 18,
    },
    primaryButton: {
      minHeight: 52,
      borderRadius: 999,
      backgroundColor: palette.accentStrong,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    primaryDisabled: {
      opacity: 0.5,
    },
    primaryLabel: {
      color: '#FFFFFF',
      fontSize: 15,
      fontWeight: '800',
    },
    skipButton: {
      minHeight: 46,
      alignItems: 'center',
      justifyContent: 'center',
    },
    skipLabel: {
      color: palette.textMuted,
      fontSize: 15,
      fontWeight: '700',
    },
  });
