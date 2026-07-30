// Builders for the lifestyle habit surfaces (sleep, stress, hydration, exercise).
//
// Kept out of trackingOverview.ts (already 1,300+ lines) but deliberately reusing its bucket
// and window helpers so the Trends overlay lines up with the vitality score series exactly.
//
// Insight copy produced here is descriptive only — it reports what the user's own numbers did
// side by side and never asserts that one caused the other. See buildHabitCorrelationInsight.

import dayjs, { type Dayjs } from 'dayjs';

import { TRADEMARK_NAME } from '@/lib/branding';
import type { HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildVitalityScoreBuckets,
  getCompletedVitalityScore,
  isWithinWindow,
  type SharedTrackingRangeKey,
} from '@/lib/trackingOverview';

// ---------------------------------------------------------------------------
// Lifestyle values on a log
// ---------------------------------------------------------------------------

export type LifestyleMetricKey =
  | 'sleepHours'
  | 'sleepQuality'
  | 'stressLevel'
  | 'hydrationOz'
  | 'exerciseDurationMinutes';

/** The four metrics that get a habit card. Kept here so the goal helpers don't import the component. */
export type LifestyleTileMetricKey = Extract<
  LifestyleMetricKey,
  'sleepHours' | 'stressLevel' | 'hydrationOz' | 'exerciseDurationMinutes'
>;

export type TodayLifestyle = {
  exerciseDurationMinutes: number | null;
  exerciseIntensity: string | null;
  hydrationOz: number | null;
  /** The log the values came from, so the sheet can edit rather than duplicate. */
  logId: string | null;
  loggedCount: number;
  sleepHours: number | null;
  sleepQuality: number | null;
  stressLevel: number | null;
};

const LIFESTYLE_FIELDS: LifestyleMetricKey[] = [
  'sleepHours',
  'stressLevel',
  'hydrationOz',
  'exerciseDurationMinutes',
];

const numberOrNull = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export const hasLifestyleValues = (log: HormoneLog) =>
  LIFESTYLE_FIELDS.some((field) => numberOrNull(log[field]) !== null) ||
  numberOrNull(log.sleepQuality) !== null ||
  Boolean(log.exerciseIntensity);

const hasVitalityScores = (log: HormoneLog) =>
  getCompletedVitalityScore(log) !== null ||
  numberOrNull(log.energyLevels) !== null ||
  numberOrNull(log.moodStability) !== null ||
  numberOrNull(log.libido) !== null;

/**
 * A vitality-type log that carries only habit fields is a lifestyle entry, not an assessment.
 * Treating them the same would let a hydration entry masquerade as a scored assessment.
 */
export const isLifestyleOnlyLog = (log: HormoneLog) =>
  log.logType === 'vitality' && !hasVitalityScores(log) && hasLifestyleValues(log);

export const formatHydration = (oz: number) => `${Math.round(oz)} oz`;

export const formatSleepHours = (hours: number) =>
  `${Number.isInteger(hours) ? hours : hours.toFixed(1)} h`;

export const getLifestyleSummary = (log: HormoneLog) => {
  const parts: string[] = [];
  const sleepHours = numberOrNull(log.sleepHours);
  const stress = numberOrNull(log.stressLevel);
  const hydration = numberOrNull(log.hydrationOz);
  const exercise = numberOrNull(log.exerciseDurationMinutes);

  const sleepQuality = numberOrNull(log.sleepQuality);
  if (sleepHours !== null) {
    parts.push(
      sleepQuality !== null
        ? `Sleep ${formatSleepHours(sleepHours)} (${sleepQuality}/10)`
        : `Sleep ${formatSleepHours(sleepHours)}`,
    );
  }
  if (stress !== null) parts.push(`Stress ${stress}/10`);
  if (hydration !== null) parts.push(formatHydration(hydration));
  if (exercise !== null) {
    parts.push(
      log.exerciseIntensity
        ? `Exercise ${exercise} min · ${log.exerciseIntensity}`
        : `Exercise ${exercise} min`,
    );
  } else if (log.exerciseIntensity) {
    parts.push(`Exercise · ${log.exerciseIntensity}`);
  }

  return parts.length ? parts.join(' · ') : 'Daily check-in';
};

/**
 * Today's habit values, newest wins per field so an evening top-up doesn't wipe a morning entry.
 */
export const buildTodayLifestyle = (
  logs: HormoneLog[],
  baseDate: Dayjs = dayjs(),
): TodayLifestyle => {
  const todaysLogs = logs
    .filter((log) => dayjs(log.dateTaken).isSame(baseDate, 'day'))
    .sort((a, b) => new Date(b.dateTaken).getTime() - new Date(a.dateTaken).getTime());

  const pick = <T,>(
    read: (log: HormoneLog) => T | null,
  ): { value: T | null; logId: string | null } => {
    for (const log of todaysLogs) {
      const value = read(log);
      if (value !== null) return { value, logId: log.id };
    }
    return { value: null, logId: null };
  };

  const sleepHours = pick((log) => numberOrNull(log.sleepHours));
  const sleepQuality = pick((log) => numberOrNull(log.sleepQuality));
  const stressLevel = pick((log) => numberOrNull(log.stressLevel));
  const hydrationOz = pick((log) => numberOrNull(log.hydrationOz));
  const exerciseDurationMinutes = pick((log) => numberOrNull(log.exerciseDurationMinutes));
  const exerciseIntensity = pick((log) => log.exerciseIntensity ?? null);

  const loggedCount = [
    sleepHours.value,
    stressLevel.value,
    hydrationOz.value,
    exerciseDurationMinutes.value,
  ].filter((value) => value !== null).length;

  return {
    exerciseDurationMinutes: exerciseDurationMinutes.value,
    exerciseIntensity: exerciseIntensity.value,
    hydrationOz: hydrationOz.value,
    // Only ever target a lifestyle-only log. A vitality assessment also carries sleep and
    // stress (and sleepQuality is one of the ten scored metrics), so patching one from the
    // daily check-in would overwrite scored values and retroactively change a saved score.
    // When today holds only an assessment this stays null and the caller creates a separate
    // lifestyle row instead.
    logId: todaysLogs.find((log) => isLifestyleOnlyLog(log))?.id ?? null,
    loggedCount,
    sleepHours: sleepHours.value,
    sleepQuality: sleepQuality.value,
    stressLevel: stressLevel.value,
  };
};

/**
 * Median sleep over the trailing week, rounded to the half hour the stepper works in.
 * Used to prefill the sleep sheet so a typical night is open → Save. Median rather than mean
 * so one 3 a.m. night doesn't drag the suggestion down for the rest of the week.
 */
export const getRecentSleepMedian = (
  logs: HormoneLog[],
  baseDate: Dayjs = dayjs(),
): number | null => {
  const cutoff = baseDate.subtract(7, 'day');
  const values = logs
    .filter((log) => dayjs(log.dateTaken).isAfter(cutoff))
    .map((log) => numberOrNull(log.sleepHours))
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);

  if (!values.length) return null;

  const middle = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 0 ? (values[middle - 1] + values[middle]) / 2 : values[middle];
  return Math.round(median * 2) / 2;
};

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

/**
 * Personal daily targets, so a habit average reads as progress against something rather than
 * as a bare number. Defaults are only a starting point so the goal pills work before anyone
 * has saved a preference.
 */
export type LifestyleGoals = {
  exerciseGoalMinutes: number;
  hydrationGoalOz: number;
  sleepGoalHours: number;
  /** Stress is the one metric where lower is better, so this is a ceiling, not a target. */
  stressCeiling: number;
};

export const DEFAULT_LIFESTYLE_GOALS: LifestyleGoals = {
  exerciseGoalMinutes: 30,
  hydrationGoalOz: 100,
  sleepGoalHours: 8,
  stressCeiling: 4,
};

export const LIFESTYLE_GOAL_BOUNDS: Record<keyof LifestyleGoals, { max: number; min: number }> = {
  exerciseGoalMinutes: { min: 5, max: 300 },
  hydrationGoalOz: { min: 8, max: 300 },
  sleepGoalHours: { min: 4, max: 12 },
  stressCeiling: { min: 1, max: 10 },
};

type GoalPreferences = Partial<Record<keyof LifestyleGoals, number | null | undefined>>;

/**
 * Saved goals win; anything unset or out of bounds falls back to the default. Preferences
 * arrive from a jsonb column, so a stale or hand-edited value can be any shape.
 */
export const resolveLifestyleGoals = (preferences?: GoalPreferences | null): LifestyleGoals => {
  const keys = Object.keys(DEFAULT_LIFESTYLE_GOALS) as (keyof LifestyleGoals)[];
  return keys.reduce(
    (goals, key) => {
      const saved = preferences?.[key];
      const bounds = LIFESTYLE_GOAL_BOUNDS[key];
      if (
        typeof saved === 'number' &&
        Number.isFinite(saved) &&
        saved >= bounds.min &&
        saved <= bounds.max
      ) {
        goals[key] = saved;
      }
      return goals;
    },
    { ...DEFAULT_LIFESTYLE_GOALS },
  );
};

/**
 * 0–1 fill for a tile's goal track. Stress inverts: being under the ceiling is the full bar,
 * so the track reads "on target" the same direction as the other three.
 */
export const getGoalProgress = (
  key: LifestyleTileMetricKey,
  value: number | null,
  goals: LifestyleGoals,
): number => {
  if (value === null) return 0;
  if (key === 'stressLevel') {
    if (value <= goals.stressCeiling) return 1;
    // Past the ceiling the bar drains rather than emptying at once, so a 5 against a
    // ceiling of 4 doesn't look identical to a 10.
    const overshoot = (value - goals.stressCeiling) / Math.max(1, 10 - goals.stressCeiling);
    return Math.max(0, 1 - overshoot);
  }
  const goal =
    key === 'sleepHours'
      ? goals.sleepGoalHours
      : key === 'hydrationOz'
        ? goals.hydrationGoalOz
        : goals.exerciseGoalMinutes;
  if (goal <= 0) return 0;
  return Math.max(0, Math.min(1, value / goal));
};

// ---------------------------------------------------------------------------
// Stress buckets
// ---------------------------------------------------------------------------

/**
 * Stress is captured as five labeled choices rather than a 1–10 slider — nobody reliably
 * separates a 6 from a 7 in their own stress, and the extra precision was noise.
 *
 * Values stay on the 1–10 scale so every chart, summary, and habit overlay keeps working
 * untouched. Older odd values (3, 5, 7, 9) still read back to the nearest bucket; they just
 * can't be re-entered from this sheet. The vitality assessment keeps the full slider.
 */
export type StressBucket = {
  /** [light, dark]. The dots and check icon render on the page background, so a
   * single set can't clear 3:1 in both themes — the bright values wash out on cream. */
  color: readonly [string, string];
  label: string;
  value: number;
};

export const stressBuckets: StressBucket[] = [
  { value: 2, label: 'Calm', color: ['#2E7D32', '#4ADE80'] },
  { value: 4, label: 'Mild', color: ['#5A7D1F', '#A3E635'] },
  { value: 6, label: 'Moderate', color: ['#8A6A0F', '#FACC15'] },
  { value: 8, label: 'High', color: ['#9C4221', '#FB923C'] },
  { value: 10, label: 'Overwhelmed', color: ['#8A1F1F', '#EF4444'] },
];

export const getStressBucket = (value: number | null): StressBucket | null => {
  if (value === null) return null;
  return stressBuckets.reduce((closest, bucket) =>
    Math.abs(bucket.value - value) < Math.abs(closest.value - value) ? bucket : closest,
  );
};

// ---------------------------------------------------------------------------
// Trends overlay
// ---------------------------------------------------------------------------

export type HabitOverlayMetric = {
  key: string;
  label: string;
  shortLabel: string;
  source: 'lifestyle';
  unitLabel: string;
};

export const lifestyleOverlayMetrics: HabitOverlayMetric[] = [
  {
    key: 'sleepHours',
    label: 'Hours of sleep',
    shortLabel: 'Sleep',
    source: 'lifestyle',
    unitLabel: 'h',
  },
  {
    key: 'stressLevel',
    label: 'Stress level',
    shortLabel: 'Stress',
    source: 'lifestyle',
    unitLabel: '/10',
  },
  {
    key: 'hydrationOz',
    label: 'Hydration',
    shortLabel: 'Hydration',
    source: 'lifestyle',
    unitLabel: 'oz',
  },
  {
    key: 'exerciseDurationMinutes',
    label: 'Exercise duration',
    shortLabel: 'Exercise',
    source: 'lifestyle',
    unitLabel: 'min',
  },
];

export type HabitOverlayPoint = {
  dateKey: string;
  label: string;
  value?: number;
};

export type HabitOverlaySeries = {
  maxValue: number;
  metric: HabitOverlayMetric;
  /** Buckets carrying both a score and an overlay value — drives the "enough data" gate. */
  pairedBucketCount: number;
  points: HabitOverlayPoint[];
};

const average = (values: number[]) =>
  values.length
    ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1))
    : null;

const isPlausibleLifestyleTrendValue = (key: string, value: number) => {
  if (key === 'sleepHours') return value >= 0 && value <= 24;
  if (key === 'stressLevel') return value >= 1 && value <= 10;
  if (key === 'hydrationOz') return value >= 0 && value <= 500;
  if (key === 'exerciseDurationMinutes') return value >= 0 && value <= 1440;
  return true;
};

/**
 * Bucket the overlay metric on the same boundaries buildVitalityScoreTrendData uses, so the
 * two series can share an x-axis.
 */
export const buildHabitOverlaySeries = ({
  baseDate = dayjs(),
  logs = [],
  metric,
  range,
  scorePoints,
}: {
  baseDate?: Dayjs;
  logs?: HormoneLog[];
  metric: HabitOverlayMetric;
  range: SharedTrackingRangeKey;
  scorePoints?: { value?: number }[];
}): HabitOverlaySeries => {
  const buckets = buildVitalityScoreBuckets(range, baseDate);

  const newestByDay = new Map<string, { date: Dayjs; value: number }>();
  [...logs]
    .sort((a, b) => dayjs(a.dateTaken).valueOf() - dayjs(b.dateTaken).valueOf())
    .forEach((log) => {
      const date = dayjs(log.dateTaken);
      const value = numberOrNull(log[metric.key as keyof HormoneLog]);
      if (value === null || !isPlausibleLifestyleTrendValue(metric.key, value)) {
        return;
      }
      newestByDay.set(date.format('YYYY-MM-DD'), { date, value });
    });
  const samples = [...newestByDay.values()];

  const points = buckets.map((bucket) => ({
    dateKey: bucket.dateKey,
    label: bucket.label,
    value:
      average(
        samples
          .filter((sample) => isWithinWindow(sample.date, bucket.start, bucket.end))
          .map((sample) => sample.value),
      ) ?? undefined,
  }));

  const values = points
    .map((point) => point.value)
    .filter((value): value is number => typeof value === 'number');

  const pairedBucketCount = scorePoints
    ? points.filter(
        (point, index) =>
          typeof point.value === 'number' && typeof scorePoints[index]?.value === 'number',
      ).length
    : values.length;

  // Headroom so the overlay line doesn't graze the top of the plot area.
  const rawMax = values.length ? Math.max(...values) : 0;
  const maxValue = rawMax > 0 ? Math.ceil(rawMax * 1.15) : 10;

  return { maxValue, metric, pairedBucketCount, points };
};

export type HabitCorrelationInsight = {
  detail: string;
  hasEnoughData: boolean;
};

const MIN_PAIRED_BUCKETS = 6;

/**
 * Compare the user's own score in higher-habit periods vs lower-habit periods.
 *
 * Deliberately descriptive: it states what the two averages were, never that the habit
 * caused the difference. Health-claim wording is a store-review risk and, more importantly,
 * we have no basis for a causal claim from a handful of self-reported buckets.
 */
export const buildHabitCorrelationInsight = ({
  overlay,
  scorePoints,
}: {
  overlay: HabitOverlaySeries;
  scorePoints: { value?: number }[];
}): HabitCorrelationInsight => {
  const paired = overlay.points
    .map((point, index) => ({
      habit: point.value,
      score: scorePoints[index]?.value,
    }))
    .filter(
      (pair): pair is { habit: number; score: number } =>
        typeof pair.habit === 'number' && typeof pair.score === 'number',
    );

  if (paired.length < MIN_PAIRED_BUCKETS) {
    return {
      detail: `Log ${overlay.metric.shortLabel.toLowerCase()} alongside a few more assessments to compare them here.`,
      hasEnoughData: false,
    };
  }

  const sortedHabits = [...paired].map((pair) => pair.habit).sort((a, b) => a - b);
  const midpoint = sortedHabits[Math.floor(sortedHabits.length / 2)];
  const higher = paired.filter((pair) => pair.habit >= midpoint);
  const lower = paired.filter((pair) => pair.habit < midpoint);

  const higherAverage = average(higher.map((pair) => pair.score));
  const lowerAverage = average(lower.map((pair) => pair.score));

  if (higherAverage === null || lowerAverage === null || lower.length === 0) {
    return {
      detail: `Your ${overlay.metric.shortLabel.toLowerCase()} has held steady across this range, so there's nothing to compare yet.`,
      hasEnoughData: false,
    };
  }

  const delta = Math.round(higherAverage - lowerAverage);
  const unit = overlay.metric.unitLabel === '/10' ? '' : ` ${overlay.metric.unitLabel}`;
  const threshold = `${Number.isInteger(midpoint) ? midpoint : midpoint.toFixed(1)}${unit}`;

  if (Math.abs(delta) < 2) {
    return {
      detail: `Your ${TRADEMARK_NAME} averaged about the same whether ${overlay.metric.shortLabel.toLowerCase()} was above or below ${threshold}.`,
      hasEnoughData: true,
    };
  }

  return {
    detail: `Periods where ${overlay.metric.shortLabel.toLowerCase()} averaged ${threshold} or more scored ${Math.abs(
      delta,
    )} points ${delta > 0 ? 'higher' : 'lower'} than periods below it (across ${paired.length} periods).`,
    hasEnoughData: true,
  };
};
