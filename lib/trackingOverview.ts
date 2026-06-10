import dayjs, { type Dayjs } from 'dayjs';

import { formFactorLabels, formFactorUnitLabels } from '@/components/dose-log/constants';
import type { HormoneFormFactor, HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildEnergyScoresFromLog,
  getVitalityTrendCategoryScore,
  summarizeEnergyScores,
  type EnergyScoreKey,
  type VitalityTrendCategoryKey,
  vitalityTrendCategoryConfig,
} from '@/lib/vitality';

export type TrackingRangeKey = 'week' | 'month' | '3m' | 'year';
export type TrendViewKey = 'breakdown' | 'levels' | 'vitality';
export type TrendMetricKey =
  | 'estradiolLevel'
  | 'mentalVitalityScore'
  | 'physicalVitalityScore'
  | 'sexualVitalityScore'
  | 'testosteroneLevel'
  | 'vitalityScore';

export type OptionalTrackingMetricKey =
  | 'testosteroneLevel'
  | 'exerciseDurationMinutes'
  | 'sleepHours'
  | 'stressLevel'
  | 'weightLbs';

export type OverviewMetricKey = EnergyScoreKey | OptionalTrackingMetricKey;

export type WeeklySortMode = 'delta' | 'label' | 'value';

export type TrendSeriesPoint = {
  dateKey: string;
  label: string;
  value?: number;
};

export type TrendSeries = {
  key: TrendMetricKey;
  label: string;
  color: string;
  unitLabel: string;
  points: TrendSeriesPoint[];
};

export type QuickDosePrefill = {
  accessibilityLabel: string;
  amount: string;
  formFactor: HormoneFormFactor;
  summaryLabel: string;
};

export type VitalityDefaultPrefill = {
  values: Record<EnergyScoreKey, number>;
};

export type WeeklyAverageCardKey = 'testosterone' | 'estradiol' | 'mood';

export type WeeklyAverageCard = {
  delta: number | null;
  key: WeeklyAverageCardKey;
  label: string;
  value: number | null;
  valueLabel: string;
};

export type HormoneLevelRow = {
  dateKey: string;
  delta: number | null;
  hormoneKey: 'testosterone' | 'estradiol';
  id: string;
  latestValue: number;
  rangeStatus: 'within' | 'below' | 'above' | 'unknown';
  subLabel: string;
  testType: string;
  unit: string;
};

export type RecentActivityItem = {
  dateTaken: string;
  icon: 'dose' | 'lab' | 'vitality';
  id: string;
  summary: string;
  timestampLabel: string;
};

export type CalendarMonthCell = {
  date: Dayjs;
  dateKey: string;
  hasEntries: boolean;
  inMonth: boolean;
  isToday: boolean;
  logs: HormoneLog[];
};

export type VitalityHeroData = {
  daysLogged: number;
  score: number | null;
  trend: 'down' | 'flat' | 'insufficient' | 'up';
  trendLabel: string;
  delta: number | null;
};

type OverviewMetricConfig = {
  color: string;
  label: string;
};

type TrendMetricConfig = OverviewMetricConfig & { unitLabel: string };

const trendMetricConfig: Record<TrendMetricKey, TrendMetricConfig> = {
  vitalityScore: {
    label: 'Vitality Score',
    color: '#447744',
    unitLabel: '/100',
  },
  sexualVitalityScore: {
    label: vitalityTrendCategoryConfig.sexualVitalityScore.label,
    color: vitalityTrendCategoryConfig.sexualVitalityScore.color,
    unitLabel: '/10',
  },
  mentalVitalityScore: {
    label: vitalityTrendCategoryConfig.mentalVitalityScore.label,
    color: vitalityTrendCategoryConfig.mentalVitalityScore.color,
    unitLabel: '/10',
  },
  physicalVitalityScore: {
    label: vitalityTrendCategoryConfig.physicalVitalityScore.label,
    color: vitalityTrendCategoryConfig.physicalVitalityScore.color,
    unitLabel: '/10',
  },
  testosteroneLevel: {
    label: 'Testosterone',
    color: '#3C6B3C',
    unitLabel: 'ng/dL',
  },
  estradiolLevel: {
    label: 'Estradiol',
    color: '#5E9E5E',
    unitLabel: 'pg/mL',
  },
};

type TrendBucket = {
  dateKey: string;
  end: Dayjs;
  label: string;
  sortKey: number;
  start: Dayjs;
};

const trendViewMetricOrder: Record<TrendViewKey, TrendMetricKey[]> = {
  vitality: ['vitalityScore'],
  breakdown: [
    'sexualVitalityScore',
    'mentalVitalityScore',
    'physicalVitalityScore',
  ],
  levels: ['testosteroneLevel', 'estradiolLevel'],
};

const hormoneConfig = {
  testosterone: {
    field: 'testosteroneLevel',
    label: 'Testosterone',
    testType: 'Total',
    unit: 'ng/dL',
  },
  estradiol: {
    field: 'estradiolLevel',
    label: 'Estradiol',
    testType: 'Serum',
    unit: 'pg/mL',
  },
} as const;

const formatSignedDelta = (value: number) => {
  if (Math.abs(value) < 0.05) return 'No change';
  const rounded = Math.abs(value) >= 10 ? value.toFixed(0) : value.toFixed(1);
  return `${value > 0 ? '+' : '-'}${rounded.replace('-', '')}`;
};

const average = (values: number[]) => {
  if (!values.length) return null;
  return Number(
    (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1),
  );
};

const distinctDateCount = (logs: HormoneLog[]) =>
  new Set(logs.map((log) => dayjs(log.dateTaken).format('YYYY-MM-DD'))).size;

const sortLogsNewestFirst = (logs: HormoneLog[]) =>
  [...logs].sort(
    (a, b) => new Date(b.dateTaken).getTime() - new Date(a.dateTaken).getTime(),
  );

const formatRelativeDateLabel = (value: string) => {
  const date = dayjs(value);
  if (!date.isValid()) return value;
  const now = dayjs();
  const dayDiff = now.startOf('day').diff(date.startOf('day'), 'day');
  if (dayDiff <= 0) return 'Today';
  if (dayDiff === 1) return 'Yesterday';
  if (dayDiff < 7) return `${dayDiff} days ago`;
  if (dayDiff < 30) return `${Math.floor(dayDiff / 7)} week${Math.floor(dayDiff / 7) === 1 ? '' : 's'} ago`;
  return date.format('MMM D, YYYY');
};

export const formatDateTimeContext = (value: string) => {
  const date = dayjs(value);
  if (!date.isValid()) return value;
  const today = dayjs().startOf('day');
  const yesterday = today.subtract(1, 'day');
  if (date.isSame(today, 'day')) {
    return `Today, ${date.format('h:mm a')}`;
  }
  if (date.isSame(yesterday, 'day')) {
    return `Yesterday, ${date.format('h:mm a')}`;
  }
  return date.format('MMM D, h:mm a');
};

export const getCompletedVitalityScore = (log: HormoneLog) => {
  if (log.logType !== 'vitality') return null;
  return summarizeEnergyScores(buildEnergyScoresFromLog(log)).score;
};

const VITALITY_METRIC_COUNT = 10;

const toVitalityAverage = (score: number | null) =>
  score === null ? null : Number((score / VITALITY_METRIC_COUNT).toFixed(1));

export const getMetricValue = (
  log: HormoneLog,
  key: OverviewMetricKey,
): number | null => {
  const value = log[key as keyof HormoneLog];
  return typeof value === 'number' ? value : null;
};

const getTrendMetricValue = (
  log: HormoneLog,
  key: TrendMetricKey,
): number | null => {
  if (key === 'vitalityScore') {
    return getCompletedVitalityScore(log);
  }
  if (key === 'testosteroneLevel' || key === 'estradiolLevel') {
    const value = log[key];
    return typeof value === 'number' ? value : null;
  }
  return getVitalityTrendCategoryScore(log, key as VitalityTrendCategoryKey);
};

const sanitizeTrendValue = (value: number | null) => {
  if (value === null) return null;
  return Number(Math.max(0, value).toFixed(1));
};

export const buildQuickDosePrefill = (logs: HormoneLog[]): QuickDosePrefill | null => {
  const latestDose = sortLogsNewestFirst(logs).find(
    (log) =>
      log.logType === 'monthly' &&
      typeof log.doseMg === 'number' &&
      log.formFactor,
  );
  if (!latestDose || latestDose.doseMg === null || !latestDose.formFactor) {
    return null;
  }
  const formFactorLabel = formFactorLabels[latestDose.formFactor];
  const summaryLabel = `${formFactorLabel} · ${latestDose.doseMg} ${formFactorUnitLabels[latestDose.formFactor]}`;
  return {
    amount: String(latestDose.doseMg),
    formFactor: latestDose.formFactor,
    summaryLabel,
    accessibilityLabel: `Log dose. ${summaryLabel} pre-filled.`,
  };
};

export const buildVitalityRollingDefaults = (
  logs: HormoneLog[],
  baseDate = dayjs(),
): VitalityDefaultPrefill => {
  const windowStart = baseDate.subtract(6, 'day').startOf('day');
  const recentVitalityLogs = logs.filter((log) => {
    if (log.logType !== 'vitality') return false;
    const date = dayjs(log.dateTaken);
    return (
      date.isAfter(windowStart.subtract(1, 'minute')) &&
      date.isBefore(baseDate.endOf('day').add(1, 'minute'))
    );
  });

  const values = {
    erectionStrength: 5,
    morningErections: 5,
    libido: 5,
    sexualThoughts: 5,
    energyLevels: 5,
    moodStability: 5,
    strengthEndurance: 5,
    concentrationSharpness: 5,
    bodyComposition: 5,
    sleepQuality: 5,
  } satisfies Record<EnergyScoreKey, number>;

  (Object.keys(values) as EnergyScoreKey[]).forEach((key) => {
    const metricAverage = average(
      recentVitalityLogs
        .map((log) => log[key as keyof HormoneLog])
        .filter((value): value is number => typeof value === 'number'),
    );
    values[key] = metricAverage === null ? 5 : Math.round(metricAverage);
  });

  return { values };
};

export const buildVitalityHero = (
  logs: HormoneLog[],
  baseDate = dayjs(),
): VitalityHeroData => {
  const thisWeekStart = baseDate.startOf('week');
  const previousWeekStart = thisWeekStart.subtract(7, 'day');
  const previousWeekEnd = thisWeekStart.subtract(1, 'day').endOf('day');
  const completedVitality = logs
    .map((log) => ({ log, score: getCompletedVitalityScore(log) }))
    .filter(
      (entry): entry is { log: HormoneLog; score: number } =>
        typeof entry.score === 'number',
    );

  const thisWeek = completedVitality.filter((entry) => {
    const date = dayjs(entry.log.dateTaken);
    return (
      date.isAfter(thisWeekStart.subtract(1, 'minute')) &&
      date.isBefore(baseDate.endOf('day').add(1, 'minute'))
    );
  });
  const lastWeek = completedVitality.filter((entry) => {
    const date = dayjs(entry.log.dateTaken);
    return (
      date.isAfter(previousWeekStart.subtract(1, 'minute')) &&
      date.isBefore(previousWeekEnd.add(1, 'minute'))
    );
  });

  const currentScore = toVitalityAverage(average(thisWeek.map((entry) => entry.score)));
  const previousScore = toVitalityAverage(average(lastWeek.map((entry) => entry.score)));
  const daysLogged = distinctDateCount(thisWeek.map((entry) => entry.log));

  if (daysLogged < 3 || currentScore === null) {
    return {
      score: currentScore,
      daysLogged,
      trend: 'insufficient',
      trendLabel: 'Need more entries for a trend',
      delta: null,
    };
  }

  if (previousScore === null) {
    return {
      score: currentScore,
      daysLogged,
      trend: 'flat',
      trendLabel: 'No last-week comparison yet',
      delta: null,
    };
  }

  const delta = Number((currentScore - previousScore).toFixed(1));
  return {
    score: currentScore,
    daysLogged,
    trend:
      delta > 0.05 ? 'up' : delta < -0.05 ? 'down' : 'flat',
    trendLabel:
      Math.abs(delta) < 0.05
        ? 'Flat vs. last week'
        : `${formatSignedDelta(delta)} vs. last week`,
    delta,
  };
};

export const buildTrendSeries = (
  logs: HormoneLog[],
  range: TrackingRangeKey,
  view: TrendViewKey,
  baseDate = dayjs(),
): TrendSeries[] => {
  const currentDayEnd = baseDate.endOf('day');
  const currentMonthStart = baseDate.startOf('month');
  const buckets: TrendBucket[] =
    range === 'week'
      ? Array.from({ length: 7 }, (_, index) => {
          const bucketDay = currentDayEnd.subtract(6 - index, 'day').startOf('day');
          return {
            dateKey: bucketDay.format('YYYY-MM-DD'),
            label: bucketDay.format('dd'),
            sortKey: bucketDay.valueOf(),
            start: bucketDay,
            end: bucketDay.endOf('day'),
          };
        })
      : range === 'month'
        ? (() => {
            const monthBuckets: TrendBucket[] = [];
            let cursor = currentMonthStart.startOf('day');
            let index = 1;
            while (cursor.isBefore(currentDayEnd) || cursor.isSame(currentDayEnd, 'day')) {
              const bucketStart = cursor.startOf('day');
              const candidateEnd = cursor.add(6, 'day').endOf('day');
              monthBuckets.push({
                dateKey: bucketStart.format('YYYY-MM-DD'),
                label: `W${index}`,
                sortKey: bucketStart.valueOf(),
                start: bucketStart,
                end: candidateEnd.isAfter(currentDayEnd) ? currentDayEnd : candidateEnd,
              });
              cursor = cursor.add(7, 'day').startOf('day');
              index += 1;
            }
            return monthBuckets;
          })()
        : range === '3m'
          ? Array.from({ length: 3 }, (_, index) => {
              const month = baseDate.startOf('month').subtract(2 - index, 'month');
              const isCurrentMonth = month.isSame(baseDate, 'month');
              return {
                dateKey: month.format('YYYY-MM'),
                label: month.format('MMM'),
                sortKey: month.valueOf(),
                start: month.startOf('month'),
                end: isCurrentMonth ? currentDayEnd : month.endOf('month'),
              };
            })
          : Array.from({ length: 12 }, (_, index) => {
              const month = baseDate.startOf('month').subtract(11 - index, 'month');
              const isCurrentMonth = month.isSame(baseDate, 'month');
              return {
                dateKey: month.format('YYYY-MM'),
                label: month.format('MMM'),
                sortKey: month.valueOf(),
                start: month.startOf('month'),
                end: isCurrentMonth ? currentDayEnd : month.endOf('month'),
              };
            });

  const metricKeys = trendViewMetricOrder[view];
  const windowStart = buckets[0]?.start ?? currentDayEnd.startOf('day');
  const rangeLogs = logs.filter((log) => {
    const date = dayjs(log.dateTaken);
    return (
      date.isAfter(windowStart.subtract(1, 'minute')) &&
      date.isBefore(currentDayEnd.add(1, 'minute'))
    );
  });

  return metricKeys.map((metricKey) => ({
    key: metricKey,
    label: trendMetricConfig[metricKey].label,
    color: trendMetricConfig[metricKey].color,
    unitLabel: trendMetricConfig[metricKey].unitLabel,
    points: buckets.map((bucket) => ({
      dateKey: bucket.dateKey,
      label: bucket.label,
      value:
        sanitizeTrendValue(
          average(
            rangeLogs
              .filter((log) => {
                const date = dayjs(log.dateTaken);
                return (
                  date.isAfter(bucket.start.subtract(1, 'minute')) &&
                  date.isBefore(bucket.end.add(1, 'minute'))
                );
              })
              .map((log) => getTrendMetricValue(log, metricKey))
              .filter((value): value is number => value !== null),
          ),
        ) ?? undefined,
    })),
  }));
};

export const getTrendEntryDayCount = (series: TrendSeries[]) => {
  const dayKeys = new Set<string>();
  series.forEach((entry) => {
    entry.points.forEach((point) => {
      if (typeof point.value === 'number') {
        dayKeys.add(point.dateKey);
      }
    });
  });
  return dayKeys.size;
};

const buildWeekMetricAverage = (
  logs: HormoneLog[],
  key: OverviewMetricKey,
  start: Dayjs,
  end: Dayjs,
) =>
  average(
    logs
      .filter((log) => {
        const date = dayjs(log.dateTaken);
        return (
          date.isAfter(start.subtract(1, 'minute')) &&
          date.isBefore(end.add(1, 'minute'))
        );
      })
      .map((log) => getMetricValue(log, key))
      .filter((value): value is number => value !== null),
  );

const weeklyCardConfig: Record<
  WeeklyAverageCardKey,
  { label: string; metric: OverviewMetricKey; unitLabel: string; formatValue: (value: number) => string }
> = {
  testosterone: {
    label: 'Testosterone\nng/dL',
    metric: 'testosteroneLevel',
    unitLabel: 'ng/dL',
    formatValue: (value) => `${value.toFixed(0)}`,
  },
  estradiol: {
    label: 'Estradiol\npg/mL',
    metric: 'estradiolLevel' as OverviewMetricKey,
    unitLabel: 'pg/mL',
    formatValue: (value) => `${value.toFixed(0)}`,
  },
  mood: {
    label: 'Mood',
    metric: 'moodStability',
    unitLabel: '/10',
    formatValue: (value) => `${value.toFixed(1)}`,
  },
};

const weeklyCardOrder: WeeklyAverageCardKey[] = ['testosterone', 'estradiol', 'mood'];

export const buildWeeklyAverageCards = (
  logs: HormoneLog[],
  baseDate: Dayjs = dayjs(),
): WeeklyAverageCard[] => {
  const currentWeekStart = baseDate.startOf('week');
  const currentWeekEnd = baseDate.endOf('day');
  const lastWeekStart = currentWeekStart.subtract(7, 'day');
  const lastWeekEnd = currentWeekStart.subtract(1, 'day').endOf('day');

  return weeklyCardOrder.map((cardKey) => {
    const config = weeklyCardConfig[cardKey];
    const value = buildWeekMetricAverage(
      logs,
      config.metric,
      currentWeekStart,
      currentWeekEnd,
    );
    const previousValue = buildWeekMetricAverage(
      logs,
      config.metric,
      lastWeekStart,
      lastWeekEnd,
    );
    const delta =
      value === null || previousValue === null
        ? null
        : Number((value - previousValue).toFixed(1));
    return {
      key: cardKey,
      label: config.label,
      value,
      valueLabel: value === null ? '—' : config.formatValue(value),
      delta,
    };
  });
};

const getRangeStatus = (
  latestValue: number,
  low: number | null | undefined,
  high: number | null | undefined,
): HormoneLevelRow['rangeStatus'] => {
  if (typeof low !== 'number' || typeof high !== 'number') return 'unknown';
  if (latestValue < low) return 'below';
  if (latestValue > high) return 'above';
  return 'within';
};

export const buildHormoneLevelRows = (logs: HormoneLog[]): HormoneLevelRow[] => {
  const sortedLogs = sortLogsNewestFirst(logs).filter((log) => log.logType === 'monthly');
  const rows = (Object.keys(hormoneConfig) as (keyof typeof hormoneConfig)[])
    .map((hormoneKey) => {
      const definition = hormoneConfig[hormoneKey];
      const readings = sortedLogs.filter((log) => {
        const value = log[definition.field as keyof HormoneLog];
        return typeof value === 'number';
      });
      const latest = readings[0];
      if (!latest) return null;
      const previous = readings[1];
      const latestValue = latest[definition.field as keyof HormoneLog] as number;
      const previousValue = previous
        ? (previous[definition.field as keyof HormoneLog] as number)
        : null;
      const delta =
        typeof previousValue === 'number'
          ? Number((latestValue - previousValue).toFixed(1))
          : null;
      const relativeLabel = formatRelativeDateLabel(latest.dateTaken);
      const rangeStatus = getRangeStatus(
        latestValue,
        latest.referenceRangeLow,
        latest.referenceRangeHigh,
      );
      const rangeText =
        rangeStatus === 'within'
          ? 'within range'
          : rangeStatus === 'below'
            ? 'below range'
            : rangeStatus === 'above'
              ? 'above range'
              : 'no range saved';
      return {
        id: latest.id,
        hormoneKey,
        latestValue,
        unit: latest.hormoneUnit ?? definition.unit,
        delta,
        testType: latest.hormoneTestType ?? definition.testType,
        dateKey: dayjs(latest.dateTaken).format('YYYY-MM-DD'),
        rangeStatus,
        subLabel: `${relativeLabel} · ${rangeText}`,
      } satisfies HormoneLevelRow;
    })
    .filter((row): row is HormoneLevelRow => Boolean(row));

  return rows.sort(
    (a, b) =>
      new Date(b.dateKey).getTime() - new Date(a.dateKey).getTime(),
  );
};

export const getDoseSummary = (log: HormoneLog) => {
  if (typeof log.doseMg !== 'number') return null;
  const formLabel = log.formFactor ? formFactorLabels[log.formFactor] : 'Dose';
  const unit = log.formFactor ? formFactorUnitLabels[log.formFactor] : 'mg';
  return `${formLabel} · ${log.doseMg} ${unit}`;
};

const getVitalityBandShortLabel = (score: number): string => {
  if (score >= 80) return 'Strong vitality';
  if (score >= 60) return 'Mildly depleted';
  if (score >= 40) return 'Moderately depleted';
  return 'Severely depleted';
};

export const getVitalitySummary = (log: HormoneLog) => {
  const summary = summarizeEnergyScores(buildEnergyScoresFromLog(log));
  if (summary.score !== null) {
    return `Vitality ${summary.score}/100 · ${getVitalityBandShortLabel(summary.score)}`;
  }
  if (summary.count > 0) {
    return `Vitality check-in · ${summary.label}`;
  }
  return 'Vitality quick check-in';
};

export const getLabSummary = (log: HormoneLog) => {
  const hormoneKey =
    typeof log.testosteroneLevel === 'number'
      ? 'testosterone'
      : typeof log.estradiolLevel === 'number'
        ? 'estradiol'
        : null;
  if (!hormoneKey) return null;
  const definition = hormoneConfig[hormoneKey];
  const value =
    hormoneKey === 'testosterone' ? log.testosteroneLevel : log.estradiolLevel;
  return `${definition.label} · ${value} ${log.hormoneUnit ?? definition.unit}`;
};

export const buildRecentActivityItems = (
  logs: HormoneLog[],
  limit = 4,
): RecentActivityItem[] =>
  sortLogsNewestFirst(logs)
    .slice(0, limit)
    .map((log) => {
      if (log.logType === 'vitality') {
        return {
          id: log.id,
          dateTaken: log.dateTaken,
          summary: getVitalitySummary(log),
          timestampLabel: formatDateTimeContext(log.dateTaken),
          icon: 'vitality',
        } satisfies RecentActivityItem;
      }

      const isLabEntry =
        typeof log.doseMg !== 'number' &&
        (typeof log.testosteroneLevel === 'number' ||
          typeof log.estradiolLevel === 'number');

      return {
        id: log.id,
        dateTaken: log.dateTaken,
        summary: isLabEntry ? getLabSummary(log) ?? 'Hormone reading' : getDoseSummary(log) ?? 'Dose log',
        timestampLabel: formatDateTimeContext(log.dateTaken),
        icon: isLabEntry ? 'lab' : 'dose',
      } satisfies RecentActivityItem;
    });

export const buildCalendarMonthCells = (
  logs: HormoneLog[],
  month: Dayjs,
): CalendarMonthCell[] => {
  const sortedLogs = sortLogsNewestFirst(logs);
  const start = month.startOf('month').startOf('week');
  const end = month.endOf('month').endOf('week');
  const cells: CalendarMonthCell[] = [];
  let cursor = start;

  while (cursor.isBefore(end) || cursor.isSame(end, 'day')) {
    const dateKey = cursor.format('YYYY-MM-DD');
    const dayLogs = sortedLogs.filter(
      (log) => dayjs(log.dateTaken).format('YYYY-MM-DD') === dateKey,
    );
    cells.push({
      date: cursor,
      dateKey,
      hasEntries: dayLogs.length > 0,
      inMonth: cursor.month() === month.month(),
      isToday: cursor.isSame(dayjs(), 'day'),
      logs: dayLogs,
    });
    cursor = cursor.add(1, 'day');
  }

  return cells;
};

export const getTrendSummaryLabel = (
  logs: HormoneLog[],
  range: TrackingRangeKey,
  view: TrendViewKey,
  baseDate = dayjs(),
) => {
  const rangeLabel =
    range === 'week'
      ? 'last 7 days'
      : range === 'month'
        ? 'this month by week'
        : range === '3m'
          ? 'the last 3 months'
          : 'the last 12 months';

  return buildTrendSeries(logs, range, view, baseDate)
    .map((series) => {
      const filledPoints = series.points.filter(
        (point): point is TrendSeriesPoint & { value: number } =>
          typeof point.value === 'number',
      );
      if (!filledPoints.length) {
        return `${series.label} has no data for ${rangeLabel}`;
      }
      const latestPoint = filledPoints[filledPoints.length - 1];
      const precision = series.unitLabel === '/10' ? 1 : 0;
      return `${series.label} for ${rangeLabel}, latest bucket ${latestPoint.label} averaged ${latestPoint.value.toFixed(precision)} ${series.unitLabel}`;
    })
    .join('; ');
};

export const getHormoneDetailAccessibilityLabel = (row: HormoneLevelRow) => {
  return `${hormoneConfig[row.hormoneKey].label} ${row.testType}, ${row.latestValue} ${row.unit}, ${row.subLabel}. Tap to view history.`;
};
