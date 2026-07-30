import dayjs, { type Dayjs } from 'dayjs';
import { ChevronDown, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { useAppTheme } from '@/hooks/useAppTheme';
import type { HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildHabitCorrelationInsight,
  buildHabitOverlaySeries,
  lifestyleOverlayMetrics,
  type LifestyleGoals,
  type LifestyleTileMetricKey,
} from '@/lib/careTracking';
import type { AppThemeMode } from '@/lib/storage/themePreference';
import type { AppPalette } from '@/lib/theme/appTheme';
import { type VitalityScoreTrendPoint } from '@/lib/trackingOverview';

export type HabitTrendRangeKey = 'week' | 'month';

type HabitConfig = {
  key: LifestyleTileMetricKey;
  label: string;
  unit: string;
};

const habitConfigs: HabitConfig[] = [
  { key: 'sleepHours', label: 'Sleep', unit: 'h' },
  { key: 'stressLevel', label: 'Stress', unit: '/10' },
  { key: 'hydrationOz', label: 'Hydration', unit: 'oz' },
  { key: 'exerciseDurationMinutes', label: 'Exercise', unit: 'min' },
];

/**
 * Four hues from the brand's green/earth range, kept distinguishable from one another and
 * readable as small bold text in both themes. These render as 11pt delta labels and inside
 * the goal pill, so they are text-safe tones rather than the raw chart accents — the light
 * values are deepened and the dark values lifted, the same approach as palette.successText.
 *
 * This is a categorical scale, deliberately independent of the semantic tokens: a couple of
 * entries currently happen to equal palette.successText / palette.dangerText, but a card's
 * hue identifies which habit it is, so it should not follow a token that moves for contrast
 * reasons elsewhere. Keep all four here and re-check the ratios if you change one.
 */
const habitColors: Record<LifestyleTileMetricKey, Record<AppThemeMode, string>> = {
  sleepHours: { light: '#2E5530', dark: '#7CC07C' },
  stressLevel: { light: '#9C4221', dark: '#E08A5A' },
  hydrationOz: { light: '#2C6E6A', dark: '#6FC2BC' },
  exerciseDurationMinutes: { light: '#7A5C1E', dark: '#D2B26A' },
};

type HabitSample = { date: Dayjs; dateKey: string; value: number };

type HabitSummary = {
  average: number | null;
  goal: number;
  previousAverage: number | null;
  previousSampleCount: number;
  samples: HabitSample[];
};

type HabitsTrendDashboardProps = {
  chartWidth: number;
  goals: LifestyleGoals;
  logs: HormoneLog[];
  range: HabitTrendRangeKey;
  scorePoints: VitalityScoreTrendPoint[];
};

const average = (values: number[]) =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

const getGoal = (key: LifestyleTileMetricKey, goals: LifestyleGoals) => {
  if (key === 'sleepHours') return goals.sleepGoalHours;
  if (key === 'stressLevel') return goals.stressCeiling;
  if (key === 'hydrationOz') return goals.hydrationGoalOz;
  return goals.exerciseGoalMinutes;
};

const isPlausibleHabitValue = (key: LifestyleTileMetricKey, value: number) => {
  if (key === 'sleepHours') return value >= 0 && value <= 24;
  if (key === 'stressLevel') return value >= 1 && value <= 10;
  if (key === 'hydrationOz') return value >= 0 && value <= 500;
  return value >= 0 && value <= 1440;
};

const buildSamples = (
  logs: HormoneLog[],
  key: LifestyleTileMetricKey,
  start: Dayjs,
  end: Dayjs,
) => {
  const byDay = new Map<string, HabitSample>();
  [...logs]
    .sort((a, b) => dayjs(a.dateTaken).valueOf() - dayjs(b.dateTaken).valueOf())
    .forEach((log) => {
      const takenAt = dayjs(log.dateTaken);
      const raw = log[key];
      if (
        takenAt.isBefore(start) ||
        takenAt.isAfter(end) ||
        typeof raw !== 'number' ||
        !Number.isFinite(raw) ||
        !isPlausibleHabitValue(key, raw)
      ) {
        return;
      }
      const dateKey = takenAt.format('YYYY-MM-DD');
      byDay.set(dateKey, { date: takenAt, dateKey, value: raw });
    });
  return [...byDay.values()].sort((a, b) => a.date.valueOf() - b.date.valueOf());
};

const formatValue = (value: number | null, unit: string) => {
  if (value === null) return '—';
  const displayed = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return `${displayed}${unit === '/10' ? unit : ` ${unit}`}`;
};

const getHabitRangeBounds = (range: HabitTrendRangeKey, baseDate = dayjs()) => {
  const end = baseDate.endOf('day');
  return {
    end,
    start: end.subtract(range === 'week' ? 6 : 29, 'day').startOf('day'),
  };
};

const buildChartData = (samples: HabitSample[], range: HabitTrendRangeKey) => {
  if (range === 'week') {
    return samples.map((sample) => ({
      label: sample.date.format('ddd'),
      value: sample.value,
    }));
  }

  const buckets = new Map<string, { label: string; values: number[] }>();
  samples.forEach((sample) => {
    const bucketStart = sample.date.startOf('week');
    const key = bucketStart.format('YYYY-MM-DD');
    const current = buckets.get(key) ?? {
      label: bucketStart.format('MMM D'),
      values: [],
    };
    current.values.push(sample.value);
    buckets.set(key, current);
  });
  return [...buckets.values()].map((bucket) => ({
    label: bucket.label,
    value: Number((average(bucket.values) ?? 0).toFixed(1)),
  }));
};

export default function HabitsTrendDashboard({
  chartWidth,
  goals,
  logs,
  range,
  scorePoints,
}: HabitsTrendDashboardProps) {
  const { palette, resolvedTheme } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const [selectedKey, setSelectedKey] = useState<LifestyleTileMetricKey>('sleepHours');
  const [patternsOpen, setPatternsOpen] = useState(false);
  const bounds = useMemo(() => getHabitRangeBounds(range), [range]);
  const periodDays = bounds.end.startOf('day').diff(bounds.start.startOf('day'), 'day') + 1;
  const previousEnd = bounds.start.subtract(1, 'day').endOf('day');
  const previousStart = previousEnd.subtract(periodDays - 1, 'day').startOf('day');

  const summaries = useMemo(
    () =>
      habitConfigs.reduce<Record<LifestyleTileMetricKey, HabitSummary>>(
        (result, config) => {
          const samples = buildSamples(logs, config.key, bounds.start, bounds.end);
          const previousSamples = buildSamples(logs, config.key, previousStart, previousEnd);
          const goal = getGoal(config.key, goals);
          result[config.key] = {
            average: average(samples.map((sample) => sample.value)),
            goal,
            previousAverage: average(previousSamples.map((sample) => sample.value)),
            previousSampleCount: previousSamples.length,
            samples,
          };
          return result;
        },
        {} as Record<LifestyleTileMetricKey, HabitSummary>,
      ),
    [bounds.end, bounds.start, goals, logs, previousEnd, previousStart],
  );

  const selectedConfig =
    habitConfigs.find((config) => config.key === selectedKey) ?? habitConfigs[0];
  const selectedColor = habitColors[selectedConfig.key][resolvedTheme];
  const selectedSummary = summaries[selectedConfig.key];
  const chartData = useMemo(
    () => buildChartData(selectedSummary.samples, range),
    [range, selectedSummary.samples],
  );
  const overlayMetric =
    lifestyleOverlayMetrics.find((metric) => metric.key === selectedKey) ??
    lifestyleOverlayMetrics[0];
  const comparison = useMemo(() => {
    const overlay = buildHabitOverlaySeries({
      logs,
      metric: overlayMetric,
      // Habit cards use short windows; score comparisons need the same
      // 12 weekly buckets as the score points supplied by the parent.
      range: '3m',
      scorePoints,
    });
    return buildHabitCorrelationInsight({ overlay, scorePoints });
  }, [logs, overlayMetric, scorePoints]);

  return (
    <View style={styles.screen} testID="trends-habits-dashboard">
      <View style={styles.summaryGrid}>
        {habitConfigs.map((config) => {
          const summary = summaries[config.key];
          const color = habitColors[config.key][resolvedTheme];
          const selected = config.key === selectedKey;
          const delta =
            summary.samples.length >= 2 &&
            summary.previousSampleCount >= 2 &&
            summary.average !== null &&
            summary.previousAverage !== null
              ? summary.average - summary.previousAverage
              : null;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected }}
              key={config.key}
              onPress={() => setSelectedKey(config.key)}
              style={[
                styles.summaryCard,
                selected && { borderColor: color, backgroundColor: `${color}12` },
              ]}
              testID={`trends-habit-card-${config.key}`}
            >
              <View style={styles.cardHeader}>
                <Text style={styles.cardLabel}>{config.label}</Text>
                <Text style={[styles.cardDelta, { color }]}>
                  {delta === null || Math.abs(delta) < 0.05
                    ? '—'
                    : `${delta > 0 ? '↑' : '↓'} ${formatValue(Math.abs(delta), config.unit)}`}
                </Text>
              </View>
              <Text style={styles.cardValue}>{formatValue(summary.average, config.unit)}</Text>
              <Text style={styles.cardMeta}>
                {summary.average !== null
                  ? range === 'week'
                    ? "Average of this week's entries"
                    : 'Average of entries in the last 30 days'
                  : 'No entries in this period'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.detailCard}>
        <View style={styles.detailHeader}>
          <View>
            <Text style={styles.detailTitle}>{selectedConfig.label} trend</Text>
            <Text style={styles.detailMeta}>
              {range === 'week'
                ? 'Daily entries · Last 7 days'
                : 'Weekly averages · Last 30 days'}
            </Text>
          </View>
          <Text style={[styles.goalPill, { color: selectedColor }]}>
            {selectedConfig.key === 'stressLevel' ? 'At or below' : 'Goal'}{' '}
            {formatValue(selectedSummary.goal, selectedConfig.unit)}
          </Text>
        </View>
        {chartData.length ? (
          <LineChart
            {...({ testID: 'trends-habits-chart' } as any)}
            color={selectedColor}
            curved={false}
            data={chartData}
            dataPointsColor={selectedColor}
            dataPointsRadius={3}
            disableScroll
            endSpacing={12}
            height={168}
            hideRules
            initialSpacing={8}
            spacing={Math.max(22, chartWidth / Math.max(chartData.length, 1))}
            thickness={2.5}
            width={chartWidth}
            xAxisLabelTextStyle={styles.axisLabel}
            xAxisThickness={0}
            yAxisTextStyle={styles.axisLabel}
            yAxisThickness={0}
          />
        ) : (
          <Text style={styles.emptyCopy}>
            Log {selectedConfig.label.toLowerCase()} to begin seeing this trend.
          </Text>
        )}
      </View>

      <View style={styles.patternCard}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setPatternsOpen((current) => !current)}
          style={styles.patternTrigger}
          testID="trends-habits-pattern-toggle"
        >
          <View style={styles.patternTitleRow}>
            <Text style={styles.patternTitle}>Patterns with your V-Number</Text>
            {!comparison.hasEnoughData ? <Text style={styles.earlyPill}>EARLY</Text> : null}
          </View>
          {patternsOpen ? (
            <ChevronDown color={palette.textMuted} size={18} />
          ) : (
            <ChevronRight color={palette.textMuted} size={18} />
          )}
        </Pressable>
        {patternsOpen ? (
          <View style={styles.patternBody}>
            <Text style={styles.patternCopy} testID="trends-habits-insight">
              {comparison.detail}
            </Text>
            <Text style={styles.disclaimer}>
              This describes entries in your records and does not establish cause.
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
    screen: { gap: 14 },
    summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    summaryCard: {
      backgroundColor: palette.backgroundElevated,
      borderColor: palette.border,
      borderRadius: 16,
      borderWidth: 1,
      flexBasis: '47%',
      flexGrow: 1,
      gap: 4,
      minHeight: 116,
      padding: 12,
    },
    cardHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 8,
      justifyContent: 'space-between',
    },
    cardLabel: { color: palette.text, fontSize: 14, fontWeight: '700' },
    cardDelta: { fontSize: 11, fontWeight: '800' },
    cardValue: { color: palette.text, fontSize: 24, fontWeight: '800', lineHeight: 30 },
    cardMeta: { color: palette.textMuted, fontSize: 11, lineHeight: 16 },
    detailCard: {
      backgroundColor: palette.backgroundElevated,
      borderColor: palette.border,
      borderRadius: 18,
      borderWidth: 1,
      gap: 10,
      overflow: 'hidden',
      paddingHorizontal: 14,
      paddingTop: 14,
    },
    detailHeader: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: 12,
      justifyContent: 'space-between',
    },
    detailTitle: { color: palette.text, fontSize: 16, fontWeight: '700' },
    detailMeta: { color: palette.textMuted, fontSize: 12, marginTop: 2 },
    goalPill: {
      backgroundColor: palette.surfaceInset,
      borderRadius: 999,
      fontSize: 11,
      fontWeight: '800',
      overflow: 'hidden',
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    axisLabel: { color: palette.textMuted, fontSize: 9 },
    emptyCopy: { color: palette.textMuted, fontSize: 14, lineHeight: 20, paddingBottom: 16 },
    patternCard: {
      backgroundColor: palette.backgroundElevated,
      borderColor: palette.border,
      borderRadius: 16,
      borderWidth: 1,
      overflow: 'hidden',
    },
    patternTrigger: {
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'space-between',
      minHeight: 48,
      paddingHorizontal: 14,
    },
    patternTitleRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
    patternTitle: { color: palette.text, fontSize: 14, fontWeight: '700' },
    earlyPill: { color: palette.textMuted, fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
    patternBody: { borderTopColor: palette.border, borderTopWidth: 1, gap: 6, padding: 14 },
    patternCopy: { color: palette.text, fontSize: 14, fontWeight: '600', lineHeight: 20 },
    disclaimer: { color: palette.textMuted, fontSize: 11, lineHeight: 16 },
  });
