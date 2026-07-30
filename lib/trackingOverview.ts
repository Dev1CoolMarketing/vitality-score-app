import dayjs, { type Dayjs } from 'dayjs';

import { formFactorLabels, formFactorUnitLabels } from '@/components/dose-log/constants';
import type { HormoneFormFactor, HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildEnergyScoresFromLog,
  getVitalityTrendCategoryScore,
  summarizeVitalityCategoryScores,
  summarizeEnergyScores,
  type EnergyScoreKey,
  type VitalityTrendCategoryKey,
  vitalityTrendCategoryConfig,
} from '@/lib/vitality';
import { TRADEMARK_NAME, VITALITY_WORD, VITALITY_WORD_LC } from '@/lib/branding';

export type TrackingRangeKey = 'week' | 'month' | '3m' | '6m' | 'year';
export type SharedTrackingRangeKey = Extract<TrackingRangeKey, '3m' | '6m' | 'year'>;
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
  | 'estradiolLevel'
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

export type CompletedVitalityAssessment = {
  log: HormoneLog;
  score: number;
  takenAt: Dayjs;
};

export type VitalityScoreTrendPoint = TrendSeriesPoint & {
  assessmentCount: number;
};

export type VitalityScoreTrendSeries = {
  key: 'vitalityScore';
  label: string;
  color: string;
  unitLabel: string;
  points: VitalityScoreTrendPoint[];
};

export type VitalityScoreTrendData = {
  assessmentCount: number;
  delta90Days: number | null;
  rangeLabel: string;
  series: VitalityScoreTrendSeries;
  spanLabel: string;
};

export type VitalityTrendInsightTone = 'caution' | 'neutral' | 'positive';

export type VitalityTrendInsight = {
  detail: string;
  label: string;
  tone: VitalityTrendInsightTone;
};

export type VitalitySignalStrengthInsight = VitalityTrendInsight & {
  assessmentCount90Days: number;
  comparisonGapDays: number | null;
  coverageBucketCount: number;
  latestAgeDays: number | null;
  score: number;
};

export type VitalityAssessmentTimelineEntry = {
  bandLabel: string;
  dateLabel: string;
  deltaFromPrevious: number | null;
  id: string;
  relativeDateLabel: string;
  score: number;
};

export type VitalityAssessmentTimelineData = {
  crossDomainConsistency: VitalityTrendInsight;
  entries: VitalityAssessmentTimelineEntry[];
  priorityArea: VitalityTrendInsight;
  signalStrength: VitalitySignalStrengthInsight;
  trajectory: VitalityTrendInsight;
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
  referenceRangeHigh: number | null;
  referenceRangeLow: number | null;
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

export type SharedRangeBounds = {
  end: Dayjs;
  start: Dayjs;
};

type OverviewMetricConfig = {
  color: string;
  label: string;
};

type TrendMetricConfig = OverviewMetricConfig & { unitLabel: string };

const trendMetricConfig: Record<TrendMetricKey, TrendMetricConfig> = {
  vitalityScore: {
    label: TRADEMARK_NAME,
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

export const isWithinWindow = (date: Dayjs, start: Dayjs, end: Dayjs) =>
  date.isAfter(start.subtract(1, 'minute')) &&
  date.isBefore(end.add(1, 'minute'));

const formatPointDelta = (value: number | null) => {
  if (value === null) return 'Not enough history';
  const rounded = Math.round(value);
  if (rounded === 0) return '0 pts vs last 90 days';
  return `${rounded > 0 ? '+' : ''}${rounded} pts vs last 90 days`;
};

const formatOneDecimal = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

const getClosestVitalityComparisonAssessment = (
  completedAssessments: CompletedVitalityAssessment[],
) => {
  const latestAssessment = completedAssessments[0];

  if (!latestAssessment) {
    return {
      comparisonAssessment: null,
      gapDays: null,
    };
  }

  const targetDate = latestAssessment.takenAt.subtract(90, 'day');
  const comparisonAssessment = completedAssessments.slice(1).reduce<CompletedVitalityAssessment | null>(
    (closest, candidate) => {
      if (!closest) {
        return candidate;
      }

      const candidateDiff = Math.abs(candidate.takenAt.diff(targetDate));
      const closestDiff = Math.abs(closest.takenAt.diff(targetDate));

      if (candidateDiff < closestDiff) {
        return candidate;
      }

      if (candidateDiff === closestDiff && candidate.takenAt.isAfter(closest.takenAt)) {
        return candidate;
      }

      return closest;
    },
    null,
  );

  return {
    comparisonAssessment,
    gapDays: comparisonAssessment
      ? Math.abs(comparisonAssessment.takenAt.startOf('day').diff(targetDate.startOf('day'), 'day'))
      : null,
  };
};

const getSignalStrengthDensityScore = (assessmentCount: number) => {
  if (assessmentCount >= 5) return 35;
  if (assessmentCount === 4) return 28;
  if (assessmentCount === 3) return 20;
  if (assessmentCount === 2) return 10;
  return 0;
};

const getSignalStrengthCoverageScore = (coverageBucketCount: number) => {
  if (coverageBucketCount >= 3) return 25;
  if (coverageBucketCount === 2) return 12;
  return 0;
};

const getSignalStrengthRecencyScore = (latestAgeDays: number | null) => {
  if (latestAgeDays === null) return 0;
  if (latestAgeDays <= 14) return 20;
  if (latestAgeDays <= 30) return 12;
  if (latestAgeDays <= 45) return 6;
  return 0;
};

const getSignalStrengthBaselineScore = (comparisonGapDays: number | null) => {
  if (comparisonGapDays === null) return 0;
  if (comparisonGapDays <= 10) return 20;
  if (comparisonGapDays <= 20) return 14;
  if (comparisonGapDays <= 30) return 8;
  return 0;
};

const getSignalStrengthLabel = (
  score: number,
): Pick<VitalitySignalStrengthInsight, 'label' | 'tone'> => {
  if (score >= 80) {
    return {
      label: 'Strong signal',
      tone: 'positive',
    };
  }

  if (score >= 55) {
    return {
      label: 'Moderate signal',
      tone: 'neutral',
    };
  }

  return {
    label: 'Limited signal',
    tone: 'caution',
  };
};

const getSharedRangeLabel = (range: SharedTrackingRangeKey) =>
  range === '3m'
    ? 'last 3 months'
    : range === '6m'
      ? 'last 6 months'
      : 'last 12 months';

const getSharedRangeMonthCount = (range: SharedTrackingRangeKey) =>
  range === '3m' ? 3 : range === '6m' ? 6 : 12;

export const buildVitalityScoreBuckets = (
  range: SharedTrackingRangeKey,
  baseDate = dayjs(),
): TrendBucket[] => {
  const currentDayEnd = baseDate.endOf('day');

  if (range === '3m') {
    return Array.from({ length: 12 }, (_, index) => {
      const bucketStart = currentDayEnd
        .subtract((11 - index) * 7, 'day')
        .startOf('day');
      const bucketEnd =
        index === 11 ? currentDayEnd : bucketStart.add(6, 'day').endOf('day');
      return {
        dateKey: bucketStart.format('YYYY-MM-DD'),
        label:
          index % 4 === 0 || index === 11 ? bucketStart.format('MMM D') : '',
        sortKey: bucketStart.valueOf(),
        start: bucketStart,
        end: bucketEnd,
      };
    });
  }

  return Array.from({ length: getSharedRangeMonthCount(range) }, (_, index) => {
    const month = baseDate
      .startOf('month')
      .subtract(getSharedRangeMonthCount(range) - 1 - index, 'month');
    const isCurrentMonth = month.isSame(baseDate, 'month');
    return {
      dateKey: month.format('YYYY-MM'),
      label: month.format('MMM'),
      sortKey: month.valueOf(),
      start: month.startOf('month'),
      end: isCurrentMonth ? currentDayEnd : month.endOf('month'),
    };
  });
};

export const getSharedRangeBounds = (
  range: SharedTrackingRangeKey,
  baseDate = dayjs(),
) => {
  const currentDayEnd = baseDate.endOf('day');
  const buckets = buildVitalityScoreBuckets(range, baseDate);
  const windowStart = buckets[0]?.start ?? currentDayEnd.startOf('day');

  return {
    start: windowStart,
    end: currentDayEnd,
  } satisfies SharedRangeBounds;
};

export const getSharedRangeSpanLabel = (
  range: SharedTrackingRangeKey,
  baseDate = dayjs(),
) => {
  const { start, end } = getSharedRangeBounds(range, baseDate);

  return `${start.format('MMM YYYY')} – ${end.format('MMM YYYY')}`;
};

export const buildCompletedVitalityAssessments = (
  logs: HormoneLog[],
  baseDate = dayjs(),
): CompletedVitalityAssessment[] =>
  sortLogsNewestFirst(logs)
    .map((log) => {
      const score = getCompletedVitalityScore(log);
      if (score === null) {
        return null;
      }

      const takenAt = dayjs(log.dateTaken);
      if (!takenAt.isValid() || takenAt.isAfter(baseDate.endOf('day').add(1, 'minute'))) {
        return null;
      }

      return {
        log,
        score,
        takenAt,
      } satisfies CompletedVitalityAssessment;
    })
    .filter(
      (assessment): assessment is CompletedVitalityAssessment =>
        assessment !== null,
    );

export const getVitalityScoreDeltaLast90Days = (
  logs: HormoneLog[],
  baseDate = dayjs(),
) => {
  const completedAssessments = buildCompletedVitalityAssessments(logs, baseDate);
  const latestAssessment = completedAssessments[0];

  if (!latestAssessment) {
    return null;
  }

  const { comparisonAssessment } =
    getClosestVitalityComparisonAssessment(completedAssessments);

  if (!comparisonAssessment) {
    return null;
  }

  return latestAssessment.score - comparisonAssessment.score;
};

export const buildVitalitySignalStrengthInsight = (
  logs: HormoneLog[],
  baseDate = dayjs(),
): VitalitySignalStrengthInsight => {
  const completedAssessments = buildCompletedVitalityAssessments(logs, baseDate);
  const latestAssessment = completedAssessments[0];

  if (!latestAssessment) {
    return {
      label: 'Limited signal',
      tone: 'caution',
      detail: 'No completed assessments yet.',
      score: 0,
      assessmentCount90Days: 0,
      comparisonGapDays: null,
      coverageBucketCount: 0,
      latestAgeDays: null,
    };
  }

  const ninetyDaysAgo = latestAssessment.takenAt.subtract(90, 'day').startOf('day');
  const assessmentsInWindow = completedAssessments.filter((assessment) =>
    isWithinWindow(assessment.takenAt, ninetyDaysAgo, latestAssessment.takenAt.endOf('day')),
  );
  const coverageBucketCount = new Set(
    assessmentsInWindow.map((assessment) => {
      const diffDays = latestAssessment.takenAt.startOf('day').diff(
        assessment.takenAt.startOf('day'),
        'day',
      );

      if (diffDays <= 30) return 'recent';
      if (diffDays <= 60) return 'middle';
      return 'early';
    }),
  ).size;
  const latestAgeDays = baseDate.startOf('day').diff(
    latestAssessment.takenAt.startOf('day'),
    'day',
  );
  const { gapDays } = getClosestVitalityComparisonAssessment(completedAssessments);
  const score =
    getSignalStrengthDensityScore(assessmentsInWindow.length) +
    getSignalStrengthCoverageScore(coverageBucketCount) +
    getSignalStrengthRecencyScore(latestAgeDays) +
    getSignalStrengthBaselineScore(gapDays);
  const { label, tone } = getSignalStrengthLabel(score);

  return {
    label,
    tone,
    detail: `${assessmentsInWindow.length} completed assessment${
      assessmentsInWindow.length === 1 ? '' : 's'
    } across ${coverageBucketCount} of 3 months.`,
    score,
    assessmentCount90Days: assessmentsInWindow.length,
    comparisonGapDays: gapDays,
    coverageBucketCount,
    latestAgeDays,
  };
};

export const buildVitalityTrajectoryInsight = (
  logs: HormoneLog[],
  baseDate = dayjs(),
): VitalityTrendInsight => {
  const delta = getVitalityScoreDeltaLast90Days(logs, baseDate);

  if (delta === null) {
    return {
      label: 'Building baseline',
      tone: 'neutral',
      detail: 'Need 2 completed assessments to compare 90 days.',
    };
  }

  if (delta >= 5) {
    return {
      label: 'Improving',
      tone: 'positive',
      detail: formatPointDelta(delta),
    };
  }

  if (delta <= -5) {
    return {
      label: 'Softening',
      tone: 'caution',
      detail: formatPointDelta(delta),
    };
  }

  return {
    label: 'Steady',
    tone: 'neutral',
    detail: formatPointDelta(delta),
  };
};

export const buildVitalityPriorityAreaInsight = (
  logs: HormoneLog[],
  baseDate = dayjs(),
): VitalityTrendInsight => {
  const latestAssessment = buildCompletedVitalityAssessments(logs, baseDate)[0];

  if (!latestAssessment) {
    return {
      label: 'No priority area yet',
      tone: 'neutral',
      detail: 'Complete a vitality assessment to compare your domains.',
    };
  }

  const categorySummaries = summarizeVitalityCategoryScores(
    buildEnergyScoresFromLog(latestAssessment.log),
  )
    .filter((summary) => typeof summary.average === 'number')
    .sort((a, b) => (a.average ?? Number.POSITIVE_INFINITY) - (b.average ?? Number.POSITIVE_INFINITY));

  const lowestCategory = categorySummaries[0];

  if (!lowestCategory || lowestCategory.average === null) {
    return {
      label: 'No priority area yet',
      tone: 'neutral',
      detail: 'Complete a vitality assessment to compare your domains.',
    };
  }

  const belowOptimalCount = vitalityTrendCategoryConfig[lowestCategory.key].metricOrder.filter(
    (metricKey) => (latestAssessment.log[metricKey] ?? 0) < 6,
  ).length;

  return {
    label: lowestCategory.label,
    tone: belowOptimalCount > 0 || lowestCategory.average < 6 ? 'caution' : 'neutral',
    detail:
      belowOptimalCount > 0
        ? `${belowOptimalCount} component${
            belowOptimalCount === 1 ? '' : 's'
          } below 6/10.`
        : `Lowest domain right now at ${formatOneDecimal(lowestCategory.average)}/10.`,
  };
};

export const buildVitalityCrossDomainConsistencyInsight = (
  logs: HormoneLog[],
  baseDate = dayjs(),
): VitalityTrendInsight => {
  const latestAssessment = buildCompletedVitalityAssessments(logs, baseDate)[0];

  if (!latestAssessment) {
    return {
      label: 'Not enough data yet',
      tone: 'neutral',
      detail: 'Complete a vitality assessment to compare your domains.',
    };
  }

  const averages = summarizeVitalityCategoryScores(buildEnergyScoresFromLog(latestAssessment.log))
    .map((summary) => summary.average)
    .filter((value): value is number => typeof value === 'number');

  if (averages.length < 2) {
    return {
      label: 'Not enough data yet',
      tone: 'neutral',
      detail: 'Complete a vitality assessment to compare your domains.',
    };
  }

  const spread = Math.max(...averages) - Math.min(...averages);

  if (spread <= 1.5) {
    return {
      label: 'Balanced',
      tone: 'positive',
      detail: `${formatOneDecimal(spread)}-point spread across domains.`,
    };
  }

  if (spread <= 3) {
    return {
      label: 'Some variation',
      tone: 'neutral',
      detail: `${formatOneDecimal(spread)}-point spread across domains.`,
    };
  }

  return {
    label: 'Uneven',
    tone: 'caution',
    detail: `${formatOneDecimal(spread)}-point spread across domains.`,
  };
};

export const buildVitalityAssessmentTimelineEntries = (
  logs: HormoneLog[],
  range: SharedTrackingRangeKey | 'all',
  baseDate = dayjs(),
): VitalityAssessmentTimelineEntry[] => {
  const bounds = range === 'all' ? null : getSharedRangeBounds(range, baseDate);

  return buildCompletedVitalityAssessments(logs, baseDate)
    .filter((assessment) =>
      bounds === null
        ? true
        : isWithinWindow(assessment.takenAt, bounds.start, bounds.end),
    )
    .map((assessment, index, filteredAssessments) => {
      const previousAssessment = filteredAssessments[index + 1] ?? null;

      return {
        bandLabel: getVitalityBandShortLabel(assessment.score),
        dateLabel: assessment.takenAt.format('MMM D, YYYY'),
        deltaFromPrevious:
          previousAssessment !== null
            ? assessment.score - previousAssessment.score
            : null,
        id: assessment.log.id,
        relativeDateLabel: formatRelativeDateLabel(assessment.takenAt.toISOString()),
        score: assessment.score,
      } satisfies VitalityAssessmentTimelineEntry;
    });
};

export const buildVitalityAssessmentTimelineData = (
  logs: HormoneLog[],
  range: SharedTrackingRangeKey,
  baseDate = dayjs(),
): VitalityAssessmentTimelineData => {
  return {
    entries: buildVitalityAssessmentTimelineEntries(logs, range, baseDate),
    trajectory: buildVitalityTrajectoryInsight(logs, baseDate),
    priorityArea: buildVitalityPriorityAreaInsight(logs, baseDate),
    signalStrength: buildVitalitySignalStrengthInsight(logs, baseDate),
    crossDomainConsistency: buildVitalityCrossDomainConsistencyInsight(logs, baseDate),
  };
};

export const buildVitalityScoreTrendData = (
  logs: HormoneLog[],
  range: SharedTrackingRangeKey,
  baseDate = dayjs(),
): VitalityScoreTrendData => {
  const { start: windowStart, end: currentDayEnd } = getSharedRangeBounds(
    range,
    baseDate,
  );
  const buckets = buildVitalityScoreBuckets(range, baseDate);
  const completedAssessments = buildCompletedVitalityAssessments(logs, baseDate);
  const assessmentsInRange = completedAssessments.filter((assessment) =>
    isWithinWindow(assessment.takenAt, windowStart, currentDayEnd),
  );

  return {
    assessmentCount: assessmentsInRange.length,
    delta90Days: getVitalityScoreDeltaLast90Days(logs, baseDate),
    rangeLabel: getSharedRangeLabel(range),
    spanLabel: getSharedRangeSpanLabel(range, baseDate),
    series: {
      key: 'vitalityScore',
      label: trendMetricConfig.vitalityScore.label,
      color: trendMetricConfig.vitalityScore.color,
      unitLabel: trendMetricConfig.vitalityScore.unitLabel,
      points: buckets.map((bucket) => {
        const bucketAssessments = assessmentsInRange.filter((assessment) =>
          isWithinWindow(assessment.takenAt, bucket.start, bucket.end),
        );

        return {
          assessmentCount: bucketAssessments.length,
          dateKey: bucket.dateKey,
          label: bucket.label,
          value:
            sanitizeTrendValue(
              average(bucketAssessments.map((assessment) => assessment.score)),
            ) ?? undefined,
        } satisfies VitalityScoreTrendPoint;
      }),
    },
  };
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
        : (() => {
            const monthCount = range === '3m' ? 3 : range === '6m' ? 6 : 12;
            return Array.from({ length: monthCount }, (_, index) => {
              const month = baseDate
                .startOf('month')
                .subtract(monthCount - 1 - index, 'month');
              const isCurrentMonth = month.isSame(baseDate, 'month');
              return {
                dateKey: month.format('YYYY-MM'),
                label: month.format('MMM'),
                sortKey: month.valueOf(),
                start: month.startOf('month'),
                end: isCurrentMonth ? currentDayEnd : month.endOf('month'),
              };
            });
          })();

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
        referenceRangeHigh: latest.referenceRangeHigh ?? null,
        referenceRangeLow: latest.referenceRangeLow ?? null,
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
  if (score >= 80) return `Strong ${VITALITY_WORD_LC}`;
  if (score >= 60) return 'Mildly depleted';
  if (score >= 40) return 'Moderately depleted';
  return 'Severely depleted';
};

export const getVitalitySummary = (log: HormoneLog) => {
  const summary = summarizeEnergyScores(buildEnergyScoresFromLog(log));
  if (summary.score !== null) {
    return `${VITALITY_WORD} ${summary.score}/100 · ${getVitalityBandShortLabel(summary.score)}`;
  }
  if (summary.count > 0) {
    return `${VITALITY_WORD} check-in · ${summary.label}`;
  }
  return `${VITALITY_WORD} quick check-in`;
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
          : range === '6m'
            ? 'the last 6 months'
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
