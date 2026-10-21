import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import dayjs from 'dayjs';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  HeartPulse,
  Pill,
  X,
} from 'lucide-react-native';
import { LineChart } from 'react-native-gifted-charts';

import { darkPalette, lightPalette, type AppPalette } from '@/lib/theme/appTheme';
import { useAppTheme } from '@/hooks/useAppTheme';
import { formFactorLabels, formFactorUnitLabels } from '@/components/dose-log/constants';
import VitalityScoreHero from '@/components/vitality/VitalityScoreHero';
import { TRADEMARK_NAME, VITALITY_WORD } from '@/lib/branding';

import QuickCheckInRow from '@/components/tracking/QuickCheckInRow';
import TodayLifestyleTiles, {
  type LifestyleTileKey,
} from '@/components/tracking/TodayLifestyleTiles';
import WeeklyAveragesRow from '@/components/tracking/WeeklyAveragesRow';
import {
  DEFAULT_LIFESTYLE_GOALS,
  type LifestyleGoals,
  type TodayLifestyle,
} from '@/lib/careTracking';
import type { VitalityTrackingPreferences } from '@/lib/api/customers';
import type { HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildCalendarMonthCells,
  buildRecentActivityItems,
  buildTrendSeries,
  buildVitalityScoreTrendData,
  buildWeeklyAverageCards,
  formatDateTimeContext,
  getCompletedVitalityScore,
  getDoseSummary,
  getSharedRangeBounds,
  getLabSummary,
  getSharedRangeSpanLabel,
  getTrendEntryDayCount,
  getTrendSummaryLabel,
  getVitalitySummary,
  type RecentActivityItem,
  type SharedTrackingRangeKey,
} from '@/lib/trackingOverview';
import {
  buildEnergyScoresFromLog,
  getVitalityBand,
  summarizeVitalityCategoryScores,
  vitalityTrendCategoryConfig,
  type VitalityTrendCategoryKey,
} from '@/lib/vitality';
import VitalityOverviewBars from '@/components/vitality/VitalityOverviewBars';

export type TrackingOverviewVariant = 'logs' | 'trends';

type TrackingOverviewProps = {
  onEditDoseLog?: (log: HormoneLog) => void;
  logs: HormoneLog[];
  onOpenAssessmentSummary?: (range: SharedTrackingRangeKey) => void;
  goals?: LifestyleGoals;
  onOpenDailyCheckIn?: (metric?: LifestyleTileKey) => void;
  onOpenFullDoseFlow?: () => void;
  onOpenFullVitalityFlow?: () => void;
  preferences?: VitalityTrackingPreferences;
  /** Omitted until today's logs load; the tiles are hidden rather than shown empty. */
  todayLifestyle?: TodayLifestyle;
  /** 'logs' = quick check-in, recent activity, calendar; 'trends' = charts. */
  variant: TrackingOverviewVariant;
};

type ActivityDetailSource = 'day' | 'hormone' | 'recent';

type SelectedActivityState = {
  log: HormoneLog;
  source: ActivityDetailSource;
};

type TrendCardViewKey = 'breakdown' | 'vitality';
type AssessmentFilterKey = 'all' | SharedTrackingRangeKey;
type AssessmentDateFilterMenuKey = 'month' | 'day' | 'year';
type AssessmentDateFilterState = {
  day: number | null;
  month: number | null;
  year: number | null;
};
type AssessmentTrendIndicator = {
  direction: 'down' | 'up';
  value: string;
};

const trendViewOptions: { key: TrendCardViewKey; label: string }[] = [
  { key: 'breakdown', label: 'Domain Breakdown History' },
  { key: 'vitality', label: `Your ${TRADEMARK_NAME} Over Time` },
];

const rangeTabs: { key: SharedTrackingRangeKey; label: string }[] = [
  { key: '3m', label: '3M' },
  { key: '6m', label: '6M' },
  { key: 'year', label: '12M' },
];

const assessmentFilterTabs: { key: AssessmentFilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: '3m', label: '3M' },
  { key: '6m', label: '6M' },
  { key: 'year', label: '12M' },
];

const defaultAssessmentDateFilter: AssessmentDateFilterState = {
  month: null,
  day: null,
  year: null,
};

const formatScoreDelta = (value: number | null) => {
  if (value === null) return 'Not enough history';
  const rounded = Math.round(value);
  if (rounded === 0) return 'No change';
  return `${rounded > 0 ? '+' : ''}${rounded}`;
};

const getScoreDeltaToneStyle = (value: number | null) => {
  if (value === null || Math.round(value) === 0) {
    return null;
  }

  return Math.round(value) > 0
    ? { color: '#16A34A' }
    : { color: '#DC2626' };
};

const formatAssessmentCountLabel = (count: number) =>
  `${count} assessment${count === 1 ? '' : 's'} in the `;

const buildAssessmentTrendIndicator = (
  currentValue: number | null,
  previousValue: number | null,
) => {
  if (currentValue === null || previousValue === null) {
    return null;
  }

  const delta = Number((currentValue - previousValue).toFixed(1));
  if (Math.abs(delta) < 0.05) {
    return null;
  }

  const absoluteDelta = Math.abs(delta);
  return {
    direction: delta > 0 ? 'up' : 'down',
    value: Number.isInteger(absoluteDelta)
      ? String(absoluteDelta)
      : absoluteDelta.toFixed(1),
  } satisfies AssessmentTrendIndicator;
};

const getActivityIcon = (type: RecentActivityItem['icon']) => {
  if (type === 'dose') return <Pill color="#2E5530" size={16} />;
  if (type === 'lab') return <FlaskConical color="#447744" size={16} />;
  return <HeartPulse color="#5E9E5E" size={16} />;
};

const isLabActivity = (log: HormoneLog) =>
  typeof log.doseMg !== 'number' &&
  (typeof log.testosteroneLevel === 'number' ||
    typeof log.estradiolLevel === 'number');

const canEditDoseLog = (log: HormoneLog) =>
  log.logType === 'monthly' && typeof log.doseMg === 'number';

const getActivitySummary = (
  log: HormoneLog,
  source: ActivityDetailSource = 'recent',
) => {
  if (source === 'hormone') {
    return getLabSummary(log) ?? 'Hormone reading';
  }
  if (log.logType === 'vitality') {
    return getVitalitySummary(log);
  }
  return isLabActivity(log)
    ? getLabSummary(log) ?? 'Hormone reading'
    : getDoseSummary(log) ?? 'Dose log';
};

const getActivityDetailTitle = (
  log: HormoneLog,
  source: ActivityDetailSource = 'recent',
) => {
  if (source === 'hormone') return 'Hormone reading';
  if (log.logType === 'vitality') return `${VITALITY_WORD} check-in`;
  return isLabActivity(log) ? 'Hormone reading' : 'Dose summary';
};

const buildActivityDetailMetrics = (
  log: HormoneLog,
  source: ActivityDetailSource = 'recent',
) => {
  const metrics: { label: string; value: string }[] = [];
  const includeDoseMetrics = source !== 'hormone';

  if (includeDoseMetrics && typeof log.doseMg === 'number') {
    metrics.push({
      label: 'Dose',
      value:
        log.formFactor && formFactorUnitLabels[log.formFactor]
          ? `${log.doseMg} ${formFactorUnitLabels[log.formFactor]}`
          : `${log.doseMg}`,
    });
  }

  if (includeDoseMetrics && log.formFactor) {
    metrics.push({
      label: 'Method',
      value: formFactorLabels[log.formFactor],
    });
  }

  if (typeof log.testosteroneLevel === 'number') {
    metrics.push({
      label: 'Testosterone',
      value: `${log.testosteroneLevel} ng/dL`,
    });
  }

  if (typeof log.estradiolLevel === 'number') {
    metrics.push({
      label: 'Estradiol',
      value: `${log.estradiolLevel} pg/mL`,
    });
  }

  if (typeof log.moodScore === 'number') {
    metrics.push({
      label: 'Mood',
      value: `${log.moodScore}/5`,
    });
  }

  return metrics;
};

const NO_TREND_LOGS: HormoneLog[] = [];

export default function TrackingOverview({
  goals = DEFAULT_LIFESTYLE_GOALS,
  onEditDoseLog = () => {},
  logs,
  onOpenAssessmentSummary = () => {},
  onOpenDailyCheckIn = () => {},
  onOpenFullDoseFlow = () => {},
  onOpenFullVitalityFlow = () => {},
  preferences: _preferences,
  todayLifestyle,
  variant,
}: TrackingOverviewProps) {
  const { palette: themePalette, resolvedTheme } = useAppTheme();
  // Render-time sync: see the module bindings at the end of the file.
  palette = themePalette;
  styles = themedStyles[resolvedTheme];
  const showLogSections = variant === 'logs';
  const showTrendSections = variant === 'trends';
  const { width } = useWindowDimensions();
  const chartWidth = Math.max(
    Math.min(width - (showTrendSections ? 40 : 76), showTrendSections ? 680 : 628),
    244,
  );
  const chartSideInset = showTrendSections ? 4 : 10;
  const [trendView, setTrendView] = useState<TrendCardViewKey>('breakdown');
  const [trendViewMenuOpen, setTrendViewMenuOpen] = useState(false);
  const [range, setRange] = useState<SharedTrackingRangeKey>('year');
  const [rangeMenuOpen, setRangeMenuOpen] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => dayjs().startOf('month'));
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);
  const [assessmentPickerOpen, setAssessmentPickerOpen] = useState(false);
  const [assessmentFilter, setAssessmentFilter] =
    useState<AssessmentFilterKey>('all');
  const [assessmentDateFilter, setAssessmentDateFilter] =
    useState<AssessmentDateFilterState>(defaultAssessmentDateFilter);
  const [assessmentDateFilterMenu, setAssessmentDateFilterMenu] =
    useState<AssessmentDateFilterMenuKey | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<SelectedActivityState | null>(
    null,
  );
  const [selectedDayLogs, setSelectedDayLogs] = useState<HormoneLog[] | null>(null);
  const xAxisLabelTextStyle =
    range === '3m' ? styles.chartXAxisLabelWide : styles.chartXAxisLabel;

  const sortedLogs = useMemo(
    () =>
      [...logs].sort(
        (a, b) => new Date(b.dateTaken).getTime() - new Date(a.dateTaken).getTime(),
      ),
    [logs],
  );
  // The trend charts only render for variant="trends" (T-Log uses "logs"), so don't
  // bucket the whole log history into series nothing shows.
  const trendLogs = showTrendSections ? sortedLogs : NO_TREND_LOGS;
  const breakdownSeries = useMemo(
    () => buildTrendSeries(trendLogs, range, 'breakdown'),
    [range, trendLogs],
  );
  const trendHasData = useMemo(
    () => getTrendEntryDayCount(breakdownSeries) > 0,
    [breakdownSeries],
  );
  const trendHasMultipleBuckets = useMemo(
    () => getTrendEntryDayCount(breakdownSeries) > 1,
    [breakdownSeries],
  );
  const weeklyCards = useMemo(
    () => buildWeeklyAverageCards(sortedLogs),
    [sortedLogs],
  );
  const recentActivity = useMemo(
    () => buildRecentActivityItems(sortedLogs, 4),
    [sortedLogs],
  );
  const calendarCells = useMemo(
    () => buildCalendarMonthCells(sortedLogs, calendarMonth),
    [calendarMonth, sortedLogs],
  );
  const breakdownSummary = useMemo(
    () => getTrendSummaryLabel(trendLogs, range, 'breakdown'),
    [range, trendLogs],
  );
  const sharedRangeSpanLabel = useMemo(
    () => getSharedRangeSpanLabel(range),
    [range],
  );
  const vitalityScoreTrend = useMemo(
    () => buildVitalityScoreTrendData(trendLogs, range),
    [range, trendLogs],
  );
  const vitalityScoreHasData = useMemo(
    () => getTrendEntryDayCount([vitalityScoreTrend.series]) > 0,
    [vitalityScoreTrend.series],
  );
  const vitalityScoreFilledBucketCount = useMemo(
    () =>
      vitalityScoreTrend.series.points.filter((point) => typeof point.value === 'number')
        .length,
    [vitalityScoreTrend.series.points],
  );

  const vitalityAssessments = useMemo(
    () => sortedLogs.filter((log) => log.logType === 'vitality'),
    [sortedLogs],
  );
  const rangeFilteredVitalityAssessments = useMemo(() => {
    if (assessmentFilter === 'all') {
      return vitalityAssessments;
    }

    const { start, end } = getSharedRangeBounds(assessmentFilter);
    return vitalityAssessments.filter((log) => {
      const takenAt = dayjs(log.dateTaken);
      return (
        takenAt.isAfter(start.subtract(1, 'minute')) &&
        takenAt.isBefore(end.add(1, 'minute'))
      );
    });
  }, [assessmentFilter, vitalityAssessments]);
  const assessmentMonthOptions = useMemo(
    () =>
      [...new Set(rangeFilteredVitalityAssessments.map((log) => dayjs(log.dateTaken).month()))]
        .sort((a, b) => a - b)
        .map((month) => ({
          value: month,
          label: dayjs().month(month).format('MMM'),
        })),
    [rangeFilteredVitalityAssessments],
  );
  const assessmentDayOptions = useMemo(
    () =>
      [...new Set(rangeFilteredVitalityAssessments.map((log) => dayjs(log.dateTaken).date()))]
        .sort((a, b) => a - b)
        .map((day) => ({
          value: day,
          label: String(day),
        })),
    [rangeFilteredVitalityAssessments],
  );
  const assessmentYearOptions = useMemo(
    () =>
      [...new Set(rangeFilteredVitalityAssessments.map((log) => dayjs(log.dateTaken).year()))]
        .sort((a, b) => b - a)
        .map((year) => ({
          value: year,
          label: String(year),
        })),
    [rangeFilteredVitalityAssessments],
  );
  const filteredVitalityAssessments = useMemo(
    () =>
      rangeFilteredVitalityAssessments.filter((log) => {
        const takenAt = dayjs(log.dateTaken);
        return (
          (assessmentDateFilter.month === null ||
            takenAt.month() === assessmentDateFilter.month) &&
          (assessmentDateFilter.day === null ||
            takenAt.date() === assessmentDateFilter.day) &&
          (assessmentDateFilter.year === null ||
            takenAt.year() === assessmentDateFilter.year)
        );
      }),
    [assessmentDateFilter, rangeFilteredVitalityAssessments],
  );
  const selectedAssessment =
    vitalityAssessments.find((log) => log.id === selectedAssessmentId) ??
    vitalityAssessments[0] ??
    null;
  const selectedAssessmentCategories = useMemo(
    () =>
      selectedAssessment
        ? summarizeVitalityCategoryScores(buildEnergyScoresFromLog(selectedAssessment))
        : [],
    [selectedAssessment],
  );
  const selectedAssessmentIndex = useMemo(
    () =>
      selectedAssessment
        ? vitalityAssessments.findIndex((log) => log.id === selectedAssessment.id)
        : -1,
    [selectedAssessment, vitalityAssessments],
  );
  const previousAssessment = useMemo(
    () =>
      selectedAssessmentIndex >= 0
        ? vitalityAssessments[selectedAssessmentIndex + 1] ?? null
        : null,
    [selectedAssessmentIndex, vitalityAssessments],
  );
  const previousAssessmentCategories = useMemo(
    () =>
      previousAssessment
        ? summarizeVitalityCategoryScores(buildEnergyScoresFromLog(previousAssessment))
        : [],
    [previousAssessment],
  );
  const selectedAssessmentTrendIndicators = useMemo(
    () =>
      selectedAssessmentCategories.reduce<
        Partial<Record<VitalityTrendCategoryKey, AssessmentTrendIndicator>>
      >((indicators, category) => {
        const previousCategory = previousAssessmentCategories.find(
          (entry) => entry.key === category.key,
        );
        const deltaIndicator = buildAssessmentTrendIndicator(
          category.value,
          previousCategory?.value ?? null,
        );

        if (deltaIndicator) {
          indicators[category.key] = deltaIndicator;
        }

        return indicators;
      }, {}),
    [previousAssessmentCategories, selectedAssessmentCategories],
  );
  const isLatestAssessment =
    selectedAssessment !== null && selectedAssessment.id === vitalityAssessments[0]?.id;

  const selectedActivityLog = selectedActivity
    ? sortedLogs.find((log) => log.id === selectedActivity.log.id) ??
      selectedActivity.log
    : null;
  const selectedActivitySource = selectedActivity?.source ?? 'recent';
  const selectedActivitySummary = selectedActivityLog
    ? getActivitySummary(selectedActivityLog, selectedActivitySource)
    : '';
  const selectedActivityMetrics = selectedActivityLog
    ? buildActivityDetailMetrics(selectedActivityLog, selectedActivitySource)
    : [];
  const selectedVitalityScore =
    selectedActivityLog?.logType === 'vitality'
      ? getCompletedVitalityScore(selectedActivityLog)
      : null;
  const selectedVitalityBand =
    selectedVitalityScore !== null ? getVitalityBand(selectedVitalityScore) : null;
  const selectedVitalityCategories =
    selectedActivityLog?.logType === 'vitality'
      ? summarizeVitalityCategoryScores(buildEnergyScoresFromLog(selectedActivityLog))
      : [];
  const selectedActivityCanEditDose = selectedActivityLog
    ? selectedActivitySource !== 'hormone' && canEditDoseLog(selectedActivityLog)
    : false;
  const selectedAssessmentMonthLabel =
    assessmentMonthOptions.find((option) => option.value === assessmentDateFilter.month)
      ?.label ?? 'Month';
  const selectedAssessmentDayLabel =
    assessmentDayOptions.find((option) => option.value === assessmentDateFilter.day)
      ?.label ?? 'Day';
  const selectedAssessmentYearLabel =
    assessmentYearOptions.find((option) => option.value === assessmentDateFilter.year)
      ?.label ?? 'Year';

  useEffect(() => {
    setAssessmentDateFilter((current) => {
      const next = {
        month: assessmentMonthOptions.some((option) => option.value === current.month)
          ? current.month
          : null,
        day: assessmentDayOptions.some((option) => option.value === current.day)
          ? current.day
          : null,
        year: assessmentYearOptions.some((option) => option.value === current.year)
          ? current.year
          : null,
      };

      return current.month === next.month &&
        current.day === next.day &&
        current.year === next.year
        ? current
        : next;
    });
  }, [assessmentDayOptions, assessmentMonthOptions, assessmentYearOptions]);

  return (
    <>
      <View style={styles.screen}>
        {showLogSections ? (
          <View style={styles.header}>
            <Text style={styles.screenTitle}>Tracking</Text>
          </View>
        ) : null}

        {showLogSections ? (
          <View style={styles.todayGroup}>
            {todayLifestyle ? (
              <TodayLifestyleTiles
                goals={goals}
                onPressMetric={onOpenDailyCheckIn}
                values={todayLifestyle}
              />
            ) : null}
            <QuickCheckInRow
              onDosePress={onOpenFullDoseFlow}
              onVitalityPress={onOpenFullVitalityFlow}
            />
          </View>
        ) : null}

        {showTrendSections ? (
          <>
            <View style={styles.trendSectionCard}>
              <View style={styles.trendCardHeaderRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Select trend view (currently ${
                    trendViewOptions.find((option) => option.key === trendView)?.label ?? trendView
                  })`}
                  onPress={() => setTrendViewMenuOpen(true)}
                  style={styles.trendViewTrigger}
                  testID="trends-view-dropdown"
                >
                  <Text style={[styles.sectionTitle, styles.sectionTitleCentered]}>
                    {trendViewOptions.find((option) => option.key === trendView)?.label ?? trendView}
                  </Text>
                  <ChevronDown color={palette.text} size={18} />
                </Pressable>
                <View style={styles.trendRangeStack}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Select range (currently ${
                      rangeTabs.find((tab) => tab.key === range)?.label ?? range
                    })`}
                    onPress={() => setRangeMenuOpen(true)}
                    style={[styles.levelMetricDropdown, styles.trendRangeDropdown]}
                    testID="trends-range-dropdown"
                  >
                    <Text style={styles.levelMetricDropdownLabel}>
                      {rangeTabs.find((tab) => tab.key === range)?.label ?? range}
                    </Text>
                    <ChevronDown color="#2E5530" size={14} />
                  </Pressable>
                  <Text
                    style={styles.trendRangeSpanLabel}
                    testID="trends-range-span-label"
                  >
                    {sharedRangeSpanLabel}
                  </Text>
                </View>
              </View>

              {trendView === 'breakdown' ? (
                <>
                  <View style={styles.breakdownLegendRow}>
                    {breakdownSeries.map((series) => (
                      <View key={series.key} style={styles.trendLegendItem}>
                        <View
                          style={[
                            styles.trendLegendSwatch,
                            { backgroundColor: series.color },
                          ]}
                        />
                        <Text style={styles.trendLegendLabel}>
                          {series.key in vitalityTrendCategoryConfig
                            ? vitalityTrendCategoryConfig[
                                series.key as VitalityTrendCategoryKey
                              ].shortLabel
                            : series.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <LineChart
                    key={`tracking-line-chart-breakdown-${range}`}
                    testID="tracking-line-chart-breakdown"
                    areaChart={false}
                    dataSet={breakdownSeries.map((series) => ({
                      data: series.points.map((point) => ({
                        value: point.value,
                        label: point.label,
                      })),
                      color: series.color,
                      thickness: 3,
                      hideDataPoints: false,
                      dataPointsColor: series.color,
                      dataPointsRadius: 4,
                      curved: true,
                    }))}
                    disableScroll
                    height={200}
                    hideRules
                    initialSpacing={chartSideInset}
                    maxValue={10}
                    mostNegativeValue={0}
                    noOfSections={5}
                    endSpacing={chartSideInset}
                    spacing={Math.max(
                      20,
                      chartWidth / Math.max(breakdownSeries[0]?.points.length ?? 1, 1),
                    )}
                    width={chartWidth}
                    xAxisLabelTextStyle={xAxisLabelTextStyle}
                    xAxisThickness={0}
                    yAxisTextStyle={styles.axisLabel}
                    yAxisThickness={0}
                    {...({ 'aria-label': breakdownSummary } as any)}
                  />
                  {!trendHasData ? (
                    <Text style={styles.inlineNote}>
                      No vitality breakdown entries yet for this range.
                    </Text>
                  ) : !trendHasMultipleBuckets ? (
                    <Text style={styles.inlineNote}>
                      Your latest vitality check-in is saved. Add another entry to start seeing a clearer category breakdown trend.
                    </Text>
                  ) : null}
                </>
              ) : (
                <>
                  <View style={styles.vitalityTrendSummaryStack}>
                    <View style={styles.vitalityTrendSummaryCard}>
                      <Text style={styles.vitalityTrendEyebrow}>Assessments</Text>
                      <Text
                        style={styles.vitalityTrendValue}
                        testID="trends-vitality-assessment-count"
                      >
                        {vitalityScoreTrend.assessmentCount}
                      </Text>
                      <Text style={styles.vitalityTrendMeta}>
                        {formatAssessmentCountLabel(vitalityScoreTrend.assessmentCount)}
                        {vitalityScoreTrend.rangeLabel}
                      </Text>
                      <Text
                        style={styles.vitalityTrendSpanLabel}
                        testID="trends-vitality-span-label"
                      >
                        {vitalityScoreTrend.spanLabel}
                      </Text>
                    </View>
                    <View style={styles.vitalityTrendSummaryCard}>
                      <Text style={styles.vitalityTrendEyebrow}>90-day change</Text>
                      <Text
                        style={[
                          styles.vitalityTrendDeltaValue,
                          getScoreDeltaToneStyle(vitalityScoreTrend.delta90Days),
                        ]}
                        testID="trends-vitality-90d-delta"
                      >
                        {formatScoreDelta(vitalityScoreTrend.delta90Days)}
                      </Text>
                      <Text style={styles.vitalityTrendMeta}>
                        Latest completed assessment versus the closest score from 90 days earlier.
                      </Text>
                    </View>
                  </View>
                  <LineChart
                    key={`tracking-area-chart-vitality-${range}`}
                    {...({ testID: 'tracking-area-chart-vitality' } as any)}
                    areaChart
                    color="#16A34A"
                    curved={false}
                    data={vitalityScoreTrend.series.points.map((point) => ({
                      value: point.value,
                      label: point.label,
                    }))}
                    dataPointsColor="#16A34A"
                    dataPointsRadius={4}
                    disableScroll
                    endFillColor="#DCFCE7"
                    endOpacity={0.03}
                    endSpacing={chartSideInset}
                    height={220}
                    hideDataPoints={false}
                    hideRules
                    initialSpacing={chartSideInset}
                    maxValue={100}
                    mostNegativeValue={0}
                    noOfSections={5}
                    spacing={Math.max(
                      20,
                      chartWidth /
                        Math.max(vitalityScoreTrend.series.points.length, 1),
                    )}
                    startFillColor="#BBF7D0"
                    startOpacity={0.28}
                    thickness={3}
                    width={chartWidth}
                    xAxisLabelTextStyle={xAxisLabelTextStyle}
                    xAxisThickness={0}
                    yAxisTextStyle={styles.axisLabel}
                    yAxisThickness={0}
                  />
                  {!vitalityScoreHasData ? (
                    <Text style={styles.inlineNote}>
                      No completed vitality assessments yet for this range.
                    </Text>
                  ) : vitalityScoreFilledBucketCount < 2 ? (
                    <Text style={styles.inlineNote}>
                      Your latest vitality assessment is saved. Add another to start seeing a clearer score trend.
                    </Text>
                  ) : null}
                  <Pressable
                    accessibilityRole="button"
                    disabled={vitalityAssessments.length === 0}
                    onPress={() => onOpenAssessmentSummary(range)}
                    style={[
                      styles.timelineToggleButton,
                      vitalityAssessments.length === 0
                        ? styles.timelineToggleButtonDisabled
                        : null,
                    ]}
                    testID="trends-vitality-summary-button"
                  >
                    <Text style={styles.timelineToggleLabel}>
                      View Assessment Summary
                    </Text>
                    <ChevronRight color="#2E5530" size={16} />
                  </Pressable>
                </>
              )}
            </View>

            {trendView === 'breakdown' ? (
              <View style={styles.trendSectionCard}>
                <Pressable
                  accessibilityRole="button"
                  disabled={vitalityAssessments.length === 0}
                  onPress={() => setAssessmentPickerOpen(true)}
                  style={styles.assessmentHeaderRow}
                  testID="trends-assessment-picker"
                >
                  <Text style={styles.sectionTitle}>
                    {!selectedAssessment || isLatestAssessment
                      ? 'Latest Assessment'
                      : 'Assessment'}
                  </Text>
                  <View style={styles.assessmentDateRow}>
                    <Text style={styles.assessmentDateLabel}>
                      {selectedAssessment
                        ? dayjs(selectedAssessment.dateTaken).format('MMM D, YYYY')
                        : 'No check-ins yet'}
                    </Text>
                    <ChevronRight color="#2E5530" size={16} />
                  </View>
                </Pressable>
                {selectedAssessment ? (
                  <VitalityOverviewBars
                    categories={selectedAssessmentCategories}
                    rowDeltaIndicators={selectedAssessmentTrendIndicators}
                    score={null}
                    showTotal={false}
                    testIDPrefix="trends-assessment"
                  />
                ) : (
                  <Text style={styles.inlineNote}>
                    Complete a vitality check-in to see your domain scores here.
                  </Text>
                )}
              </View>
            ) : null}
          </>
        ) : null}

        {showLogSections ? (
        <>
        <WeeklyAveragesRow cards={weeklyCards} />

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent activity</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedDayLogs(sortedLogs)}
              style={styles.inlineLinkButton}
            >
              <Text style={styles.inlineLinkLabel}>See all</Text>
            </Pressable>
          </View>
          {recentActivity.length ? (
            <View style={styles.activityList}>
              {recentActivity.map((item) => (
                <Pressable
                  accessibilityRole="button"
                  key={item.id}
                  onPress={() => {
                    const targetLog =
                      sortedLogs.find((log) => log.id === item.id) ?? null;
                    setSelectedActivity(
                      targetLog
                        ? {
                            log: targetLog,
                            source: 'recent',
                          }
                        : null,
                    );
                  }}
                  style={styles.activityRow}
                  testID={`recent-activity-row-${item.id}`}
                >
                  <View style={styles.activityCopy}>
                    <Text style={styles.activityTitle}>{item.summary}</Text>
                    <Text style={styles.activityMeta}>{item.timestampLabel}</Text>
                  </View>
                  <View style={styles.activityIconCircle}>
                    {getActivityIcon(item.icon)}
                  </View>
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.placeholderCard}>
              <Text style={styles.placeholderTitle}>Nothing logged yet</Text>
              <Text style={styles.placeholderBody}>
                Use the quick add buttons above to create your first entry.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{calendarMonth.format('MMMM YYYY')}</Text>
            <View style={styles.calendarNavRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCalendarMonth((current) => current.subtract(1, 'month'))}
                style={styles.iconButton}
              >
                <ChevronLeft color={palette.text} size={18} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCalendarMonth((current) => current.add(1, 'month'))}
                style={styles.iconButton}
              >
                <ChevronRight color={palette.text} size={18} />
              </Pressable>
            </View>
          </View>
          <View style={styles.weekdayRow}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
              <View key={`${day}-${index}`} style={styles.weekdayCell}>
                <Text style={styles.weekdayLabel}>{day}</Text>
              </View>
            ))}
          </View>
          <View style={styles.calendarGrid}>
            {calendarCells.map((cell) => {
              const hasDose = cell.logs.some((log) => log.logType !== 'vitality');
              const hasVitality = cell.logs.some((log) => log.logType === 'vitality');
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${cell.date.format('MMMM D')}, ${cell.isToday ? 'today, ' : ''}${cell.hasEntries ? 'has entries' : 'no entries'}`}
                  disabled={!cell.hasEntries}
                  key={cell.dateKey}
                  onPress={() => {
                    if (cell.hasEntries) {
                      setSelectedDayLogs(cell.logs);
                    }
                  }}
                  style={[
                    styles.calendarCell,
                    !cell.inMonth && styles.calendarCellOutside,
                    cell.hasEntries && styles.calendarCellLogged,
                    cell.isToday && styles.calendarCellToday,
                  ]}
                >
                  <View style={styles.calendarCellContent}>
                    <Text
                      style={[
                        styles.calendarCellLabel,
                        !cell.inMonth && styles.calendarCellLabelOutside,
                        cell.hasEntries && styles.calendarCellLabelLogged,
                      ]}
                    >
                      {cell.date.date()}
                    </Text>
                    <View style={styles.calendarCellIndicatorRow}>
                      {hasDose ? (
                        <View
                          style={[
                            styles.calendarCellIndicator,
                            styles.calendarCellIndicatorDose,
                          ]}
                        />
                      ) : null}
                      {hasVitality ? (
                        <View
                          style={[
                            styles.calendarCellIndicator,
                            styles.calendarCellIndicatorVitality,
                          ]}
                        />
                      ) : null}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.calendarLegendRow}>
            <View style={styles.calendarLegendItem}>
              <View
                style={[
                  styles.calendarLegendDot,
                  styles.calendarCellIndicatorDose,
                ]}
              />
              <Text style={styles.calendarLegendLabel}>Dose log</Text>
            </View>
            <View style={styles.calendarLegendItem}>
              <View
                style={[
                  styles.calendarLegendDot,
                  styles.calendarCellIndicatorVitality,
                ]}
              />
              <Text style={styles.calendarLegendLabel}>{`${VITALITY_WORD} log`}</Text>
            </View>
          </View>
        </View>
        </>
        ) : null}
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setTrendViewMenuOpen(false)}
        transparent
        visible={trendViewMenuOpen}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setTrendViewMenuOpen(false)}
          />
          <View style={styles.dropdownMenuCard}>
            {trendViewOptions.map((option) => {
              const selected = trendView === option.key;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={option.key}
                  onPress={() => {
                    setTrendView(option.key);
                    setTrendViewMenuOpen(false);
                  }}
                  style={[
                    styles.dropdownMenuItem,
                    selected && styles.dropdownMenuItemSelected,
                  ]}
                  testID={`trends-view-${option.key}`}
                >
                  <Text
                    style={[
                      styles.dropdownMenuItemLabel,
                      selected && styles.dropdownMenuItemLabelSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {selected ? <Check color="#2E5530" size={16} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setRangeMenuOpen(false)}
        transparent
        visible={rangeMenuOpen}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setRangeMenuOpen(false)}
          />
          <View style={styles.dropdownMenuCard}>
            {rangeTabs.map((tab) => {
              const selected = range === tab.key;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={tab.key}
                  onPress={() => {
                    setRange(tab.key);
                    setRangeMenuOpen(false);
                  }}
                  style={[
                    styles.dropdownMenuItem,
                    selected && styles.dropdownMenuItemSelected,
                  ]}
                  testID={`trends-range-${tab.key}`}
                >
                  <Text
                    style={[
                      styles.dropdownMenuItemLabel,
                      selected && styles.dropdownMenuItemLabelSelected,
                    ]}
                  >
                    {tab.label}
                  </Text>
                  {selected ? <Check color="#2E5530" size={16} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setAssessmentPickerOpen(false)}
        transparent
        visible={assessmentPickerOpen}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setAssessmentPickerOpen(false)}
          />
          <View style={[styles.modalCard, styles.dayLogsCard]}>
            <Text style={styles.modalTitle}>Choose assessment</Text>
            <View style={styles.assessmentFilterRow}>
              {assessmentFilterTabs.map((tab) => {
                const selected = assessmentFilter === tab.key;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={tab.key}
                    onPress={() => setAssessmentFilter(tab.key)}
                    style={[
                      styles.assessmentFilterChip,
                      selected && styles.assessmentFilterChipSelected,
                    ]}
                    testID={`trends-assessment-filter-${tab.key}`}
                  >
                    <Text
                      style={[
                        styles.assessmentFilterChipLabel,
                        selected && styles.assessmentFilterChipLabelSelected,
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.assessmentDateFilterRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Filter by month${
                  assessmentDateFilter.month !== null
                    ? ` (currently ${selectedAssessmentMonthLabel})`
                    : ''
                }`}
                onPress={() => setAssessmentDateFilterMenu('month')}
                style={styles.assessmentDateFilterDropdown}
                testID="trends-assessment-date-filter-month"
              >
                <Text style={styles.assessmentDateFilterDropdownLabel}>
                  {selectedAssessmentMonthLabel}
                </Text>
                <ChevronDown color="#2E5530" size={14} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Filter by day${
                  assessmentDateFilter.day !== null
                    ? ` (currently ${selectedAssessmentDayLabel})`
                    : ''
                }`}
                onPress={() => setAssessmentDateFilterMenu('day')}
                style={styles.assessmentDateFilterDropdown}
                testID="trends-assessment-date-filter-day"
              >
                <Text style={styles.assessmentDateFilterDropdownLabel}>
                  {selectedAssessmentDayLabel}
                </Text>
                <ChevronDown color="#2E5530" size={14} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Filter by year${
                  assessmentDateFilter.year !== null
                    ? ` (currently ${selectedAssessmentYearLabel})`
                    : ''
                }`}
                onPress={() => setAssessmentDateFilterMenu('year')}
                style={styles.assessmentDateFilterDropdown}
                testID="trends-assessment-date-filter-year"
              >
                <Text style={styles.assessmentDateFilterDropdownLabel}>
                  {selectedAssessmentYearLabel}
                </Text>
                <ChevronDown color="#2E5530" size={14} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.dayLogList}>
              {filteredVitalityAssessments.length ? (
                filteredVitalityAssessments.slice(0, 30).map((log) => {
                  const selected = log.id === selectedAssessment?.id;
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={log.id}
                      onPress={() => {
                        setSelectedAssessmentId(log.id);
                        setAssessmentPickerOpen(false);
                      }}
                      style={[
                        styles.dropdownMenuItem,
                        selected && styles.dropdownMenuItemSelected,
                      ]}
                      testID={`trends-assessment-option-${log.id}`}
                    >
                      <Text
                        style={[
                          styles.dropdownMenuItemLabel,
                          selected && styles.dropdownMenuItemLabelSelected,
                        ]}
                      >
                        {formatDateTimeContext(log.dateTaken)}
                      </Text>
                      {selected ? <Check color="#2E5530" size={16} /> : null}
                    </Pressable>
                  );
                })
              ) : (
                <Text style={styles.inlineNote}>No assessments in this range yet.</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setAssessmentDateFilterMenu(null)}
        transparent
        visible={assessmentDateFilterMenu !== null}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setAssessmentDateFilterMenu(null)}
          />
          <View style={styles.dropdownMenuCard}>
            {(
              assessmentDateFilterMenu === 'month'
                ? [
                    { value: null, label: 'Any month' },
                    ...assessmentMonthOptions,
                  ]
                : assessmentDateFilterMenu === 'day'
                  ? [
                      { value: null, label: 'Any day' },
                      ...assessmentDayOptions,
                    ]
                  : assessmentDateFilterMenu === 'year'
                    ? [
                        { value: null, label: 'Any year' },
                        ...assessmentYearOptions,
                      ]
                    : []
            ).map((option) => {
              const selected =
                assessmentDateFilterMenu !== null &&
                assessmentDateFilter[assessmentDateFilterMenu] === option.value;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={`${assessmentDateFilterMenu ?? 'date'}-${String(option.value)}`}
                  onPress={() => {
                    if (assessmentDateFilterMenu === 'month') {
                      setAssessmentDateFilter((current) => ({
                        ...current,
                        month: option.value as number | null,
                      }));
                    } else if (assessmentDateFilterMenu === 'day') {
                      setAssessmentDateFilter((current) => ({
                        ...current,
                        day: option.value as number | null,
                      }));
                    } else if (assessmentDateFilterMenu === 'year') {
                      setAssessmentDateFilter((current) => ({
                        ...current,
                        year: option.value as number | null,
                      }));
                    }
                    setAssessmentDateFilterMenu(null);
                  }}
                  style={[
                    styles.dropdownMenuItem,
                    selected && styles.dropdownMenuItemSelected,
                  ]}
                  testID={`trends-assessment-date-option-${assessmentDateFilterMenu ?? 'unknown'}-${option.value === null ? 'any' : option.value}`}
                >
                  <Text
                    style={[
                      styles.dropdownMenuItemLabel,
                      selected && styles.dropdownMenuItemLabelSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                  {selected ? <Check color="#2E5530" size={16} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setSelectedActivity(null)}
        transparent
        visible={Boolean(selectedActivityLog)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setSelectedActivity(null)}
          />
          <View style={styles.modalCard}>
            <ScrollView
              contentContainerStyle={styles.modalScrollContent}
              showsVerticalScrollIndicator={false}
            >
              {selectedActivityLog ? (
                <>
                  <View style={styles.modalHeaderRow}>
                    <View style={styles.modalHeaderCopy}>
                      <Text style={styles.modalTitle}>
                        {getActivityDetailTitle(
                          selectedActivityLog,
                          selectedActivitySource,
                        )}
                      </Text>
                      <Text style={styles.modalSubtitle}>
                        {formatDateTimeContext(selectedActivityLog.dateTaken)}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityLabel="Close"
                      accessibilityRole="button"
                      onPress={() => setSelectedActivity(null)}
                      style={styles.modalHeaderCloseButton}
                    >
                      <X color={palette.text} size={16} strokeWidth={2.4} />
                    </Pressable>
                  </View>
                  {selectedActivityLog.logType !== 'vitality' ? (
                    <View style={styles.detailSummaryCard}>
                      <Text style={styles.detailSummaryEyebrow}>Summary</Text>
                      <Text style={styles.detailBody}>{selectedActivitySummary}</Text>
                    </View>
                  ) : null}
                  {selectedActivityLog.logType === 'vitality' ? (
                    <VitalityScoreHero
                      authenticated
                      band={selectedVitalityBand}
                      categories={selectedVitalityCategories}
                      energyScores={buildEnergyScoresFromLog(selectedActivityLog)}
                      onStartTracking={onOpenFullVitalityFlow}
                      savedAtLabel={formatDateTimeContext(selectedActivityLog.dateTaken)}
                      score={selectedVitalityScore}
                      showEmptyDescription={false}
                      showHeaderRow={false}
                    />
                  ) : selectedActivityMetrics.length ? (
                    <View style={styles.detailMetricGrid}>
                      {selectedActivityMetrics.map((metric) => (
                        <View key={metric.label} style={styles.detailMetricCard}>
                          <Text style={styles.detailMetricLabel}>{metric.label}</Text>
                          <Text style={styles.detailMetricValue}>{metric.value}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {selectedActivityLog.moodNotes ? (
                    <View style={styles.detailNoteCard}>
                      <Text style={styles.detailNoteLabel}>Notes</Text>
                      <Text style={styles.detailMeta}>{selectedActivityLog.moodNotes}</Text>
                    </View>
                  ) : null}
                  {selectedActivityCanEditDose ? (
                    <View style={styles.modalActionRow}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          setSelectedActivity(null);
                          onEditDoseLog(selectedActivityLog);
                        }}
                        style={[styles.modalActionButton, styles.modalActionPrimary]}
                        testID="activity-detail-edit-dose"
                      >
                        <Text style={styles.modalActionPrimaryLabel}>Edit dose</Text>
                      </Pressable>
                    </View>
                  ) : null}
                </>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        animationType="fade"
        onRequestClose={() => setSelectedDayLogs(null)}
        transparent
        visible={Boolean(selectedDayLogs)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setSelectedDayLogs(null)}
          />
          <View style={[styles.modalCard, styles.dayLogsCard]}>
            <Text style={styles.modalTitle}>Entries</Text>
            <ScrollView contentContainerStyle={styles.dayLogList}>
              {(selectedDayLogs ?? []).map((log) => (
                <Pressable
                  accessibilityRole="button"
                  key={log.id}
                  onPress={() => {
                    setSelectedActivity({
                      log,
                      source: 'day',
                    });
                    setSelectedDayLogs(null);
                  }}
                  style={styles.activityRow}
                >
                  <View style={styles.activityCopy}>
                    <Text style={styles.activityTitle}>{getActivitySummary(log)}</Text>
                    <Text style={styles.activityMeta}>
                      {formatDateTimeContext(log.dateTaken)}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const createStyles = (palette: AppPalette) =>
  StyleSheet.create({
  screen: {
    gap: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  todayGroup: {
    gap: 16,
  },
  headerCopy: {
    gap: 2,
  },
  brandEyebrow: {
    color: '#5F695C',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  screenTitle: {
    color: palette.text,
    fontSize: 28,
    fontWeight: '900',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.surface,
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tabChipSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  tabLabel: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  tabLabelSelected: {
    color: '#2E5530',
  },
  section: {
    gap: 12,
  },
  sectionCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    padding: 16,
    gap: 14,
  },
  trendSectionCard: {
    backgroundColor: 'transparent',
    padding: 0,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  trendCardHeaderRow: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    color: palette.text,
    fontSize: 19,
    fontWeight: '800',
  },
  placeholderCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    padding: 16,
    gap: 6,
  },
  placeholderTitle: {
    color: palette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  placeholderBody: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  trendViewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  trendViewChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trendViewChipSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  trendViewLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  trendViewLabelSelected: {
    color: '#2E5530',
  },
  levelMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  levelMetricDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  levelMetricDropdownLabel: {
    color: '#2E5530',
    fontSize: 13,
    fontWeight: '700',
  },
  dropdownMenuCard: {
    width: '80%',
    maxWidth: 280,
    borderRadius: 18,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    paddingVertical: 6,
    shadowColor: '#0F140E',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  dropdownMenuItemSelected: {
    backgroundColor: '#EEF3E6',
  },
  dropdownMenuItemLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  dropdownMenuItemLabelSelected: {
    color: '#2E5530',
  },
  trendLegendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  sectionTitleCentered: {
    textAlign: 'center',
  },
  trendViewTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  trendRangeDropdown: {
    alignSelf: 'center',
  },
  trendRangeStack: {
    alignItems: 'center',
    gap: 4,
  },
  trendRangeSpanLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  breakdownLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  vitalityTrendSummaryStack: {
    gap: 10,
  },
  vitalityTrendSummaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    backgroundColor: '#F6FFF8',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4,
  },
  vitalityTrendEyebrow: {
    color: '#166534',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  vitalityTrendValue: {
    color: '#14532D',
    fontSize: 30,
    fontWeight: '900',
  },
  vitalityTrendDeltaValue: {
    color: '#14532D',
    fontSize: 26,
    fontWeight: '900',
  },
  vitalityTrendMeta: {
    color: '#4B5563',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  vitalityTrendSpanLabel: {
    color: '#166534',
    fontSize: 13,
    fontWeight: '700',
  },
  timelineToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  timelineToggleButtonDisabled: {
    opacity: 0.45,
  },
  timelineToggleLabel: {
    color: '#2E5530',
    fontSize: 14,
    fontWeight: '700',
  },
  assessmentFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  assessmentDateFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  assessmentDateFilterDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  assessmentDateFilterDropdownLabel: {
    color: '#2E5530',
    fontSize: 13,
    fontWeight: '700',
  },
  assessmentFilterChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  assessmentFilterChipSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  assessmentFilterChipLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  assessmentFilterChipLabelSelected: {
    color: '#2E5530',
  },
  assessmentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  assessmentDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  assessmentDateLabel: {
    color: '#2E5530',
    fontSize: 14,
    fontWeight: '700',
  },
  trendLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trendLegendSwatch: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  trendLegendLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  inlineNote: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  levelChartShell: {
    width: '100%',
    alignItems: 'center',
    gap: 12,
  },
  axisLabel: {
    color: '#5F695C',
    fontSize: 12,
    fontWeight: '700',
  },
  chartXAxisLabel: {
    color: '#5F695C',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    width: 36,
  },
  chartXAxisLabelWide: {
    color: '#5F695C',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
    width: 46,
  },
  activityList: {
    gap: 10,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  activityCopy: {
    flex: 1,
    gap: 4,
  },
  activityTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  activityMeta: {
    color: palette.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  activityIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: palette.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineLinkButton: {
    paddingVertical: 4,
  },
  inlineLinkLabel: {
    color: palette.accent,
    fontSize: 14,
    fontWeight: '700',
  },
  calendarNavRow: {
    flexDirection: 'row',
    gap: 8,
  },
  weekdayRow: {
    flexDirection: 'row',
    borderRadius: 16,
    backgroundColor: palette.surfaceInset,
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
    includeFontPadding: false,
    lineHeight: 14,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  calendarCell: {
    width: '12.8%',
    aspectRatio: 1,
    borderRadius: 16,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
  },
  calendarCellOutside: {
    opacity: 0.45,
  },
  calendarCellLogged: {
    backgroundColor: '#EEF3E6',
    borderColor: '#C7D8AF',
  },
  calendarCellToday: {
    borderColor: palette.accent,
  },
  calendarCellContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  calendarCellLabel: {
    color: palette.textMuted,
    fontSize: 13,
    fontWeight: '700',
    includeFontPadding: false,
    lineHeight: 15,
  },
  calendarCellLabelOutside: {
    // Fade relative to in-month labels in both themes (a fixed light gray
    // reads *brighter* than textMuted on the dark palette).
    color: palette.textMuted,
    opacity: 0.55,
  },
  calendarCellLabelLogged: {
    color: '#2E5530',
  },
  calendarCellIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 6,
  },
  calendarCellIndicator: {
    width: 6,
    height: 6,
    borderRadius: 999,
  },
  calendarCellIndicatorDose: {
    backgroundColor: '#447744',
  },
  calendarCellIndicatorVitality: {
    backgroundColor: '#5E9E5E',
  },
  calendarLegendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingTop: 4,
  },
  calendarLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calendarLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  calendarLegendLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 20, 14, 0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '82%',
    borderRadius: 24,
    backgroundColor: palette.surface,
    padding: 18,
    gap: 12,
  },
  modalScrollContent: {
    gap: 12,
    paddingBottom: 4,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalHeaderCopy: {
    flex: 1,
    gap: 4,
  },
  modalTitle: {
    color: palette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: palette.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  modalHeaderCloseButton: {
    width: 36,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailBody: {
    color: palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  detailSummaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceInset,
    padding: 14,
    gap: 6,
  },
  detailSummaryEyebrow: {
    color: '#2E5530',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  detailMetricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  detailMetricCard: {
    minWidth: '47%',
    flexGrow: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  detailMetricLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  detailMetricValue: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  detailNoteCard: {
    borderRadius: 16,
    backgroundColor: palette.surfaceInset,
    padding: 14,
    gap: 6,
  },
  detailNoteLabel: {
    color: palette.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  detailMeta: {
    color: palette.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  modalActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalActionButton: {
    minHeight: 42,
    borderRadius: 999,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalActionPrimary: {
    backgroundColor: palette.accent,
  },
  modalActionSecondary: {
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
  },
  modalActionPrimaryLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  dayLogsCard: {
    maxHeight: '70%',
  },
  dayLogList: {
    gap: 10,
  },
});

const themedStyles = {
  light: createStyles(lightPalette),
  dark: createStyles(darkPalette),
} as const;

// Module-private helpers render only beneath the default export, which
// subscribes to the theme and syncs these bindings at render time.
// eslint-disable-next-line prefer-const
let palette: AppPalette = darkPalette;
// eslint-disable-next-line prefer-const
let styles = themedStyles.dark;
