import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Brain,
  Check,
  Droplets,
  Dumbbell,
  Minus,
  Moon,
  Plus,
  RotateCcw,
  X,
  type LucideIcon,
} from 'lucide-react-native';

import { buildSliderDescriptorMap } from '@/components/vitality/config';
import {
  exerciseIntensityOptions,
  optionalTrackingSliderCopy,
} from '@/components/vitality/copy';
import { useAppTheme } from '@/hooks/useAppTheme';
import type { AppPalette } from '@/lib/theme/appTheme';
import {
  DEFAULT_LIFESTYLE_GOALS,
  getGoalProgress,
  LIFESTYLE_GOAL_BOUNDS,
  stressBuckets,
  type LifestyleGoals,
  type TodayLifestyle,
} from '@/lib/careTracking';
import type { LifestyleTileKey } from '@/components/tracking/TodayLifestyleTiles';

/**
 * Only the field the user actually edited is sent, so saving one metric never nulls out the
 * others already recorded on the same day's log.
 */
export type DailyCheckInValues = Partial<{
  exerciseDurationMinutes: number | null;
  exerciseIntensity: string | null;
  hydrationOz: number | null;
  sleepHours: number | null;
  stressLevel: number | null;
}>;

type DailyCheckInSheetProps = {
  goals?: LifestyleGoals;
  initialValues: TodayLifestyle;
  /** The single metric this sheet edits. */
  metric: LifestyleTileKey | null;
  onClose: () => void;
  /**
   * `keepOpen` is set when hydration saves on a container tap — the sheet has to survive the
   * write so the running total, Undo, and a second drink are all still reachable.
   */
  onSave: (
    values: DailyCheckInValues,
    options?: { keepOpen?: boolean },
  ) => void | Promise<void>;
  /** Persists a personal daily target. Omitted when preferences aren't loaded. */
  onSaveGoal?: (updates: Partial<LifestyleGoals>) => void | Promise<void>;
  saving?: boolean;
  /** Median sleep over the trailing week, used to prefill an untouched sleep sheet. */
  suggestedSleepHours?: number | null;
  visible: boolean;
};

const sleepDescriptors = buildSliderDescriptorMap(
  optionalTrackingSliderCopy.sleepHours.selectedDescriptors,
  optionalTrackingSliderCopy.sleepHours.scoreOffset,
);

const SLEEP_MIN = 3;
const SLEEP_MAX = 14;
const SLEEP_STEP = 0.5;
const SLEEP_PRESETS = [6, 6.5, 7, 7.5, 8, 8.5];

const HYDRATION_CONTAINERS = [
  { amount: 8, label: 'Glass' },
  { amount: 16, label: 'Bottle' },
  { amount: 24, label: 'Large' },
];
const HYDRATION_MAX = 500;

const EXERCISE_MAX = 1440;
const EXERCISE_STEP = 5;
const EXERCISE_PRESETS = [15, 30, 45, 60, 90];

/**
 * `accent` is [light, dark] — the same four brand hues TodayLifestyleTiles and the habit
 * trend cards use, so a metric keeps one identity everywhere. Both values are text-safe on
 * their theme's sheet background, which a single shared value could not be: the sleep
 * descriptor renders in this colour at 13pt.
 */
const metricMeta: Record<
  LifestyleTileKey,
  { accent: readonly [string, string]; icon: LucideIcon; title: string }
> = {
  sleepHours: { accent: ['#2E5530', '#7CC07C'], icon: Moon, title: 'Sleep' },
  stressLevel: { accent: ['#9C4221', '#E08A5A'], icon: Brain, title: 'Stress' },
  hydrationOz: { accent: ['#2C6E6A', '#6FC2BC'], icon: Droplets, title: 'Hydration' },
  exerciseDurationMinutes: {
    accent: ['#7A5C1E', '#D2B26A'],
    icon: Dumbbell,
    title: 'Exercise',
  },
};

/** Which goal key each metric's inline editor writes to. */
const goalKeyForMetric: Record<LifestyleTileKey, keyof LifestyleGoals> = {
  sleepHours: 'sleepGoalHours',
  stressLevel: 'stressCeiling',
  hydrationOz: 'hydrationGoalOz',
  exerciseDurationMinutes: 'exerciseGoalMinutes',
};

const formatSleep = (hours: number) =>
  Number.isInteger(hours) ? String(hours) : hours.toFixed(1);

/** The descriptor map is keyed 1–10, so a 7.5 h night reads the copy for 7. */
const sleepDescriptorFor = (hours: number) =>
  sleepDescriptors[Math.max(1, Math.min(10, Math.floor(hours)))] ?? null;

/**
 * One metric per sheet. The earlier version stacked all four in a single scrolling sheet,
 * so every entry started with hunting for the right section.
 */
export default function DailyCheckInSheet({
  goals = DEFAULT_LIFESTYLE_GOALS,
  initialValues,
  metric,
  onClose,
  onSave,
  onSaveGoal,
  saving = false,
  suggestedSleepHours,
  visible,
}: DailyCheckInSheetProps) {
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const themeIndex = resolvedTheme === 'dark' ? 1 : 0;

  const [sleepHours, setSleepHours] = useState<number | null>(null);
  const [stressLevel, setStressLevel] = useState<number | null>(null);
  const [hydrationOz, setHydrationOz] = useState('');
  const [exerciseMinutes, setExerciseMinutes] = useState<number | null>(null);
  const [exerciseIntensity, setExerciseIntensity] = useState<string | null>(null);
  const [exactHydrationOpen, setExactHydrationOpen] = useState(false);
  const [goalEditorOpen, setGoalEditorOpen] = useState(false);
  const [goalDraft, setGoalDraft] = useState('');
  const [error, setError] = useState('');
  /** Every hydration increment this session, so Undo can pop the last one after fast tapping. */
  const [hydrationHistory, setHydrationHistory] = useState<number[]>([]);

  useEffect(() => {
    if (!visible) return;
    setSleepHours(initialValues.sleepHours ?? suggestedSleepHours ?? null);
    setStressLevel(initialValues.stressLevel);
    setHydrationOz(
      initialValues.hydrationOz === null
        ? ''
        : String(Math.round(initialValues.hydrationOz)),
    );
    setExerciseMinutes(initialValues.exerciseDurationMinutes);
    setExerciseIntensity(initialValues.exerciseIntensity);
    setExactHydrationOpen(false);
    setGoalEditorOpen(false);
    setError('');
    setHydrationHistory([]);
  }, [initialValues, suggestedSleepHours, visible]);

  const meta = metric ? metricMeta[metric] : null;
  const Icon = meta?.icon;

  // --- sleep -------------------------------------------------------------
  const stepSleep = (delta: number) => {
    setError('');
    setSleepHours((current) => {
      const base = current ?? suggestedSleepHours ?? goals.sleepGoalHours;
      return Math.max(SLEEP_MIN, Math.min(SLEEP_MAX, base + delta));
    });
  };

  // --- hydration ---------------------------------------------------------
  const hydrationTotal = (() => {
    const parsed = Number(hydrationOz);
    return Number.isFinite(parsed) && hydrationOz.trim() ? parsed : 0;
  })();

  const addHydration = async (amount: number) => {
    const next = Math.min(HYDRATION_MAX, hydrationTotal + amount);
    setHydrationHistory((history) => [...history, amount]);
    setHydrationOz(String(next));
    setError('');
    // Tapping a container is the whole interaction — no confirming tap on a Save button.
    // The sheet stays open so a second drink and Undo are still one tap away.
    await onSave({ hydrationOz: next }, { keepOpen: true });
  };

  const undoHydration = async () => {
    const last = hydrationHistory[hydrationHistory.length - 1];
    if (last === undefined) return;
    const next = Math.max(0, hydrationTotal - last);
    setHydrationHistory((history) => history.slice(0, -1));
    setHydrationOz(String(next));
    // The add was already written, so undo has to write too or it only undoes the display.
    await onSave({ hydrationOz: next }, { keepOpen: true });
  };

  // --- goals -------------------------------------------------------------
  const goalKey = metric ? goalKeyForMetric[metric] : null;
  const currentGoal = goalKey ? goals[goalKey] : null;

  const goalSummary = (() => {
    if (!metric) return '';
    if (metric === 'sleepHours') return `Goal ${formatSleep(goals.sleepGoalHours)} h`;
    if (metric === 'hydrationOz') return `Goal ${goals.hydrationGoalOz} oz`;
    if (metric === 'exerciseDurationMinutes') return `Goal ${goals.exerciseGoalMinutes} min`;
    return `Aiming at or below ${goals.stressCeiling}`;
  })();

  const openGoalEditor = () => {
    setGoalDraft(currentGoal === null ? '' : String(currentGoal));
    setGoalEditorOpen(true);
  };

  const commitGoal = async () => {
    if (!goalKey || !onSaveGoal) return;
    const parsed = Number(goalDraft);
    const bounds = LIFESTYLE_GOAL_BOUNDS[goalKey];
    if (!goalDraft.trim() || !Number.isFinite(parsed)) {
      setError('Enter a number for your goal.');
      return;
    }
    if (parsed < bounds.min || parsed > bounds.max) {
      setError(`Goals can be between ${bounds.min} and ${bounds.max}.`);
      return;
    }
    setError('');
    setGoalEditorOpen(false);
    await onSaveGoal({ [goalKey]: parsed } as Partial<LifestyleGoals>);
  };

  const renderGoalRow = () => {
    if (!onSaveGoal || !goalKey) return null;
    if (goalEditorOpen) {
      const bounds = LIFESTYLE_GOAL_BOUNDS[goalKey];
      return (
        <View style={styles.goalEditor}>
          <Text style={styles.goalEditorLabel}>Your goal</Text>
          <View style={styles.goalEditorRow}>
            <TextInput
              accessibilityLabel="Goal value"
              autoFocus
              keyboardType="decimal-pad"
              onChangeText={setGoalDraft}
              placeholder={String(bounds.min)}
              placeholderTextColor={palette.textMuted}
              style={[styles.input, styles.goalInput]}
              value={goalDraft}
            />
            <Pressable
              accessibilityLabel="Save goal"
              accessibilityRole="button"
              onPress={commitGoal}
              style={styles.goalSaveButton}
              testID="daily-check-in-goal-save"
            >
              <Text style={styles.goalSaveLabel}>Set</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Cancel goal edit"
              accessibilityRole="button"
              onPress={() => {
                setGoalEditorOpen(false);
                setError('');
              }}
              style={styles.goalCancelButton}
            >
              <Text style={styles.goalCancelLabel}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.goalRow}>
        <Text style={styles.goalSummary}>{goalSummary}</Text>
        <Pressable
          accessibilityLabel={`Edit goal. Currently ${goalSummary}`}
          accessibilityRole="button"
          hitSlop={8}
          onPress={openGoalEditor}
          testID="daily-check-in-goal-edit"
        >
          <Text style={styles.goalEditLink}>Edit</Text>
        </Pressable>
      </View>
    );
  };

  // --- save --------------------------------------------------------------
  const handleSave = async () => {
    if (!metric) return;

    if (metric === 'sleepHours') {
      if (sleepHours === null) {
        setError('Pick how many hours you slept.');
        return;
      }
      setError('');
      await onSave({ sleepHours });
      return;
    }

    if (metric === 'stressLevel') {
      if (stressLevel === null) {
        setError('Pick how today felt.');
        return;
      }
      setError('');
      await onSave({ stressLevel });
      return;
    }

    if (metric === 'hydrationOz') {
      const parsed = hydrationOz.trim() ? Number(hydrationOz) : null;
      if (parsed === null) {
        setError('Add a drink or enter an exact amount.');
        return;
      }
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > HYDRATION_MAX) {
        setError(`Enter a value between 0 and ${HYDRATION_MAX} oz.`);
        return;
      }
      setError('');
      await onSave({ hydrationOz: parsed });
      return;
    }

    if (exerciseMinutes === null) {
      setError('Pick how long you trained.');
      return;
    }
    if (exerciseMinutes < 0 || exerciseMinutes > EXERCISE_MAX) {
      setError(`Enter a value between 0 and ${EXERCISE_MAX} minutes.`);
      return;
    }
    setError('');
    await onSave({
      exerciseDurationMinutes: exerciseMinutes,
      exerciseIntensity,
    });
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.overlay}>
        <Pressable
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onPress={onClose}
          style={StyleSheet.absoluteFillObject}
        />
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerCopy}>
              {Icon && meta ? <Icon color={meta.accent[themeIndex]} size={20} /> : null}
              <Text style={styles.title}>{meta?.title ?? 'Daily check-in'}</Text>
            </View>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
              style={styles.closeButton}
            >
              <X color={palette.text} size={18} strokeWidth={2.4} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* --- Sleep: a number read off a watch, not a feeling to dial in. --- */}
            {metric === 'sleepHours' ? (
              <>
                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityLabel="Decrease sleep by 30 minutes"
                    accessibilityRole="button"
                    onPress={() => stepSleep(-SLEEP_STEP)}
                    style={styles.stepperButton}
                    testID="sleep-step-down"
                  >
                    <Minus color={palette.text} size={20} strokeWidth={2.6} />
                  </Pressable>
                  <View style={styles.readoutBlock}>
                    <Text
                      accessibilityLabel={
                        sleepHours === null
                          ? 'No sleep value set'
                          : `${formatSleep(sleepHours)} hours`
                      }
                      style={styles.readout}
                      testID="sleep-readout"
                    >
                      {sleepHours === null ? '—' : formatSleep(sleepHours)}
                      <Text style={styles.readoutUnit}> h</Text>
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="Increase sleep by 30 minutes"
                    accessibilityRole="button"
                    onPress={() => stepSleep(SLEEP_STEP)}
                    style={styles.stepperButton}
                    testID="sleep-step-up"
                  >
                    <Plus color={palette.text} size={20} strokeWidth={2.6} />
                  </Pressable>
                </View>

                {sleepHours !== null ? (
                  <Text
                    style={[
                      styles.descriptor,
                      { color: metricMeta.sleepHours.accent[themeIndex] },
                    ]}
                  >
                    {sleepDescriptorFor(sleepHours)}
                  </Text>
                ) : null}

                <View style={styles.chipRow}>
                  {SLEEP_PRESETS.map((preset) => {
                    const selected = sleepHours === preset;
                    return (
                      <Pressable
                        accessibilityLabel={`${formatSleep(preset)} hours`}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={preset}
                        onPress={() => {
                          setError('');
                          setSleepHours(preset);
                        }}
                        style={[styles.chip, selected && styles.chipSelected]}
                        testID={`sleep-preset-${preset}`}
                      >
                        <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
                          {formatSleep(preset)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {renderGoalRow()}
              </>
            ) : null}

            {/* --- Stress: five labeled buckets, stored on the 1–10 scale. --- */}
            {metric === 'stressLevel' ? (
              <>
                <Text style={styles.prompt}>How stressed did today feel?</Text>
                <View style={styles.scaleList}>
                  {stressBuckets.map((bucket) => {
                    const selected = stressLevel === bucket.value;
                    const bucketColor = bucket.color[themeIndex];
                    return (
                      <Pressable
                        accessibilityLabel={bucket.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={bucket.value}
                        onPress={() => {
                          setError('');
                          setStressLevel(bucket.value);
                        }}
                        style={[
                          styles.scaleRow,
                          selected && { borderColor: bucketColor, backgroundColor: palette.pill },
                        ]}
                        testID={`stress-bucket-${bucket.value}`}
                      >
                        <View style={[styles.scaleDot, { backgroundColor: bucketColor }]} />
                        <Text style={[styles.scaleLabel, selected && styles.scaleLabelSelected]}>
                          {bucket.label}
                        </Text>
                        {selected ? <Check color={bucketColor} size={18} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
                {renderGoalRow()}
              </>
            ) : null}

            {/* --- Hydration: accumulates all day, so adding a drink is the action. --- */}
            {metric === 'hydrationOz' ? (
              <>
                <View style={styles.hydrationTotalRow}>
                  <Text style={styles.hydrationTotal} testID="hydration-total">
                    {hydrationTotal}
                  </Text>
                  <Text style={styles.hydrationOf}>of {goals.hydrationGoalOz} oz</Text>
                </View>
                <View style={styles.hydrationBar}>
                  <View
                    style={[
                      styles.hydrationBarFill,
                      {
                        backgroundColor: metricMeta.hydrationOz.accent[themeIndex],
                        width: `${Math.round(
                          getGoalProgress('hydrationOz', hydrationTotal, goals) * 100,
                        )}%`,
                      },
                    ]}
                  />
                </View>

                <View style={styles.containerRow}>
                  {HYDRATION_CONTAINERS.map((container) => (
                    <Pressable
                      accessibilityHint="Adds to today's total and saves"
                      accessibilityLabel={`${container.label}, ${container.amount} ounces`}
                      accessibilityRole="button"
                      accessibilityState={{ busy: saving, disabled: saving }}
                      disabled={saving}
                      key={container.amount}
                      onPress={() => addHydration(container.amount)}
                      style={({ pressed }) => [
                        styles.containerButton,
                        pressed && styles.containerButtonPressed,
                        saving && styles.containerButtonDisabled,
                      ]}
                      testID={`hydration-container-${container.amount}`}
                    >
                      <Text style={styles.containerLabel}>{container.label}</Text>
                      <Text style={styles.containerAmount}>{container.amount} oz</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.hydrationUtilityRow}>
                  {hydrationHistory.length ? (
                    <Pressable
                      accessibilityLabel="Undo last drink"
                      accessibilityRole="button"
                      accessibilityState={{ busy: saving, disabled: saving }}
                      // Guarded like the container buttons: `hydrationHistory` grows
                      // synchronously, so Undo appears while the first write is still
                      // in flight. Tapping it then would re-enter with a stale null
                      // logId and create a second row for today.
                      disabled={saving}
                      hitSlop={8}
                      onPress={undoHydration}
                      style={[styles.undoButton, saving && styles.undoButtonDisabled]}
                      testID="hydration-undo"
                    >
                      <RotateCcw color={palette.accentText} size={14} />
                      <Text style={styles.undoLabel}>Undo last</Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  <Pressable
                    accessibilityLabel="Enter an exact amount"
                    accessibilityRole="button"
                    accessibilityState={{ expanded: exactHydrationOpen }}
                    hitSlop={8}
                    onPress={() => setExactHydrationOpen((open) => !open)}
                    testID="hydration-exact-toggle"
                  >
                    <Text style={styles.exactLink}>Exact amount</Text>
                  </Pressable>
                </View>

                {exactHydrationOpen ? (
                  <View style={styles.fieldRow}>
                    <TextInput
                      accessibilityLabel="Total water today in fluid ounces"
                      keyboardType="number-pad"
                      onChangeText={(next) => {
                        // A typed total replaces the running tally, so the per-drink
                        // history no longer describes anything undoable.
                        setHydrationHistory([]);
                        setHydrationOz(next);
                      }}
                      placeholder="0"
                      placeholderTextColor={palette.textMuted}
                      style={[styles.input, styles.inputCompact]}
                      value={hydrationOz}
                    />
                    <Text style={styles.inputSuffix}>fl oz today</Text>
                  </View>
                ) : null}

                {renderGoalRow()}
              </>
            ) : null}

            {/* --- Exercise: chips over a keypad, intensity always visible. --- */}
            {metric === 'exerciseDurationMinutes' ? (
              <>
                <View style={styles.stepperRow}>
                  <Pressable
                    accessibilityLabel="Decrease duration by 5 minutes"
                    accessibilityRole="button"
                    onPress={() => {
                      setError('');
                      setExerciseMinutes((current) =>
                        Math.max(0, (current ?? goals.exerciseGoalMinutes) - EXERCISE_STEP),
                      );
                    }}
                    style={styles.stepperButton}
                    testID="exercise-step-down"
                  >
                    <Minus color={palette.text} size={20} strokeWidth={2.6} />
                  </Pressable>
                  <View style={styles.readoutBlock}>
                    <Text style={styles.readout} testID="exercise-readout">
                      {exerciseMinutes === null ? '—' : exerciseMinutes}
                      <Text style={styles.readoutUnit}> min</Text>
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="Increase duration by 5 minutes"
                    accessibilityRole="button"
                    onPress={() => {
                      setError('');
                      setExerciseMinutes((current) =>
                        Math.min(
                          EXERCISE_MAX,
                          (current ?? goals.exerciseGoalMinutes) + EXERCISE_STEP,
                        ),
                      );
                    }}
                    style={styles.stepperButton}
                    testID="exercise-step-up"
                  >
                    <Plus color={palette.text} size={20} strokeWidth={2.6} />
                  </Pressable>
                </View>

                <View style={styles.chipRow}>
                  {EXERCISE_PRESETS.map((preset) => {
                    const selected = exerciseMinutes === preset;
                    return (
                      <Pressable
                        accessibilityLabel={`${preset} minutes`}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={preset}
                        onPress={() => {
                          setError('');
                          setExerciseMinutes(preset);
                        }}
                        style={[styles.chip, selected && styles.chipSelected]}
                        testID={`exercise-preset-${preset}`}
                      >
                        <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
                          {preset}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.intensityBlock}>
                  <Text style={styles.fieldLabel}>Intensity</Text>
                  <View
                    accessibilityLabel="Exercise intensity"
                    accessibilityRole="tablist"
                    style={styles.segmented}
                  >
                    {exerciseIntensityOptions.map((option) => {
                      const selected = exerciseIntensity === option;
                      return (
                        <Pressable
                          accessibilityRole="tab"
                          accessibilityState={{ selected }}
                          key={option}
                          onPress={() => setExerciseIntensity(selected ? null : option)}
                          style={[styles.segment, selected && styles.segmentSelected]}
                          testID={`exercise-intensity-${option}`}
                        >
                          <Text
                            style={[
                              styles.segmentLabel,
                              selected && styles.segmentLabelSelected,
                            ]}
                          >
                            {option}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {renderGoalRow()}
              </>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            {error ? (
              <Text
                accessibilityLiveRegion="assertive"
                accessibilityRole="alert"
                style={styles.errorText}
              >
                {error}
              </Text>
            ) : null}
            <Pressable
              accessibilityLabel={metric === 'hydrationOz' ? 'Done' : 'Save'}
              accessibilityRole="button"
              accessibilityState={{ busy: saving, disabled: saving }}
              disabled={saving}
              // Hydration already saved on each container tap, so its footer button only
              // dismisses — except when an exact amount was typed and needs committing.
              onPress={
                metric === 'hydrationOz' && !exactHydrationOpen ? onClose : handleSave
              }
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              testID="daily-check-in-save"
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.saveLabel}>
                  {metric === 'hydrationOz' && !exactHydrationOpen ? 'Done' : 'Save'}
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: palette.overlay,
    },
    sheet: {
      maxHeight: '88%',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      backgroundColor: palette.backgroundElevated,
      paddingHorizontal: 16,
      paddingTop: 10,
      paddingBottom: 20,
      gap: 16,
    },
    handle: {
      alignSelf: 'center',
      width: 48,
      height: 5,
      borderRadius: 999,
      backgroundColor: palette.border,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    headerCopy: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    title: {
      color: palette.text,
      fontSize: 19,
      fontWeight: '800',
    },
    closeButton: {
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceInset,
    },
    body: {
      gap: 14,
      paddingBottom: 4,
    },
    prompt: {
      color: palette.textMuted,
      fontSize: 14,
      fontWeight: '600',
    },
    fieldLabel: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 8,
    },

    // stepper + readout (sleep, exercise)
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 18,
      paddingVertical: 4,
    },
    stepperButton: {
      width: 52,
      height: 52,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceInset,
    },
    readoutBlock: {
      minWidth: 132,
      alignItems: 'center',
    },
    readout: {
      color: palette.text,
      fontSize: 38,
      fontWeight: '800',
      letterSpacing: -1,
      fontVariant: ['tabular-nums'],
    },
    readoutUnit: {
      color: palette.textMuted,
      fontSize: 16,
      fontWeight: '700',
      letterSpacing: 0,
    },
    descriptor: {
      fontSize: 13,
      fontWeight: '700',
      lineHeight: 20,
      textAlign: 'center',
    },

    // presets
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'center',
      gap: 8,
    },
    chip: {
      minHeight: 44,
      minWidth: 52,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 999,
      borderWidth: 1,
      borderColor: palette.border,
      paddingHorizontal: 14,
    },
    chipSelected: {
      borderColor: palette.accentText,
      backgroundColor: palette.pill,
    },
    chipLabel: {
      color: palette.text,
      fontSize: 15,
      fontWeight: '700',
    },
    chipLabelSelected: {
      color: palette.accentText,
      fontWeight: '800',
    },

    // stress scale
    scaleList: {
      gap: 8,
    },
    scaleRow: {
      minHeight: 52,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.background,
      paddingHorizontal: 14,
    },
    scaleDot: {
      width: 10,
      height: 10,
      borderRadius: 999,
    },
    scaleLabel: {
      flex: 1,
      color: palette.text,
      fontSize: 16,
      fontWeight: '600',
    },
    scaleLabelSelected: {
      fontWeight: '800',
    },

    // hydration
    hydrationTotalRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'center',
      gap: 8,
    },
    hydrationTotal: {
      color: palette.text,
      fontSize: 40,
      fontWeight: '800',
      letterSpacing: -1,
      fontVariant: ['tabular-nums'],
    },
    hydrationOf: {
      color: palette.textMuted,
      fontSize: 15,
      fontWeight: '700',
    },
    hydrationBar: {
      height: 8,
      borderRadius: 999,
      backgroundColor: palette.surfaceInset,
      overflow: 'hidden',
    },
    hydrationBarFill: {
      height: '100%',
      borderRadius: 999,
      // Colour is applied inline from metricMeta.hydrationOz per theme: the light
      // #2C6E6A only reaches 2.64:1 on the dark track, under the 3:1 floor for a
      // meaningful graphic.
    },
    containerRow: {
      flexDirection: 'row',
      gap: 10,
    },
    containerButton: {
      flex: 1,
      minHeight: 72,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.background,
      paddingHorizontal: 6,
    },
    containerButtonPressed: {
      transform: [{ scale: 0.97 }],
      borderColor: palette.accentText,
    },
    containerButtonDisabled: {
      opacity: 0.5,
    },
    containerLabel: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '700',
    },
    containerAmount: {
      color: palette.textMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    hydrationUtilityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 32,
    },
    undoButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    undoButtonDisabled: {
      opacity: 0.45,
    },
    undoLabel: {
      color: palette.accentText,
      fontSize: 13,
      fontWeight: '700',
    },
    exactLink: {
      color: palette.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    fieldRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    input: {
      height: 52,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.background,
      paddingHorizontal: 14,
      color: palette.text,
      fontSize: 17,
      fontWeight: '700',
    },
    inputCompact: {
      width: 116,
      textAlign: 'center',
    },
    inputSuffix: {
      color: palette.textMuted,
      fontSize: 15,
      fontWeight: '600',
    },

    // exercise intensity
    intensityBlock: {
      marginTop: 2,
    },
    segmented: {
      flexDirection: 'row',
      gap: 5,
      padding: 4,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceInset,
    },
    segment: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    segmentSelected: {
      backgroundColor: palette.pill,
      borderColor: palette.accent,
    },
    segmentLabel: {
      color: palette.textMuted,
      fontSize: 14,
      fontWeight: '600',
    },
    segmentLabelSelected: {
      color: palette.text,
      fontWeight: '800',
    },

    // goals
    goalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 36,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.border,
      paddingTop: 12,
    },
    goalSummary: {
      color: palette.textMuted,
      fontSize: 13,
      fontWeight: '600',
    },
    goalEditLink: {
      color: palette.accentText,
      fontSize: 13,
      fontWeight: '700',
    },
    goalEditor: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.border,
      paddingTop: 12,
      gap: 8,
    },
    goalEditorLabel: {
      color: palette.text,
      fontSize: 13,
      fontWeight: '700',
    },
    goalEditorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    goalInput: {
      width: 96,
      textAlign: 'center',
    },
    goalSaveButton: {
      minHeight: 44,
      justifyContent: 'center',
      borderRadius: 999,
      backgroundColor: palette.accentStrong,
      paddingHorizontal: 20,
    },
    goalSaveLabel: {
      color: '#FFFFFF',
      fontSize: 14,
      fontWeight: '700',
    },
    goalCancelButton: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 8,
    },
    goalCancelLabel: {
      color: palette.textMuted,
      fontSize: 14,
      fontWeight: '600',
    },

    errorText: {
      color: palette.dangerText,
      fontSize: 14,
      fontWeight: '600',
      marginBottom: 10,
    },
    footer: {
      borderTopWidth: 1,
      borderTopColor: palette.border,
      paddingTop: 14,
    },
    saveButton: {
      minHeight: 52,
      borderRadius: 999,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.accentStrong,
    },
    saveButtonDisabled: {
      opacity: 0.6,
    },
    saveLabel: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '700',
    },
  });
