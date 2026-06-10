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

import { brandPalette } from '@tshots/design-system';
import { formFactorLabels, formFactorUnitLabels } from '@/components/dose-log/constants';
import { findMetricDescriptor, vitalityCategories } from '@/components/vitality/config';
import VitalityRingSummary from '@/components/vitality/VitalityRingSummary';

import HormoneLevelsSection from '@/components/tracking/HormoneLevelsSection';
import QuickCheckInRow from '@/components/tracking/QuickCheckInRow';
import WeeklyAveragesRow from '@/components/tracking/WeeklyAveragesRow';
import type { HormoneReadingKey } from '@/lib/hormoneReadings';
import type { VitalityTrackingPreferences } from '@/lib/api/customers';
import type { HormoneLog } from '@/lib/api/hormoneLogs';
import {
  buildCalendarMonthCells,
  buildHormoneLevelRows,
  buildRecentActivityItems,
  buildTrendSeries,
  buildWeeklyAverageCards,
  formatDateTimeContext,
  getCompletedVitalityScore,
  getDoseSummary,
  getLabSummary,
  getTrendEntryDayCount,
  getTrendSummaryLabel,
  getVitalitySummary,
  type RecentActivityItem,
  type TrackingRangeKey,
  type TrendSeries,
  type TrendViewKey,
} from '@/lib/trackingOverview';
import {
  buildEnergyScoresFromLog,
  getVitalityBand,
  type EnergyScoreKey,
  summarizeVitalityCategoryScores,
} from '@/lib/vitality';

type TrackingOverviewProps = {
  onEditDoseLog: (log: HormoneLog) => void;
  logs: HormoneLog[];
  onOpenFullDoseFlow: () => void;
  onOpenFullVitalityFlow: () => void;
  preferences: VitalityTrackingPreferences;
};

type ActivityDetailSource = 'day' | 'hormone' | 'recent';

type SelectedActivityState = {
  log: HormoneLog;
  source: ActivityDetailSource;
};

type VitalityDetailRow = {
  descriptor: string;
  key: EnergyScoreKey;
  label: string;
  score: number;
};

type VitalityDetailSection = {
  accentTint: string;
  averageLabel: string;
  id: string;
  rows: VitalityDetailRow[];
  title: string;
};

const rangeTabs: { key: TrackingRangeKey; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: '3m', label: '3M' },
  { key: 'year', label: 'Year' },
];

const trendViewTabs: { key: TrendViewKey; label: string }[] = [
  { key: 'vitality', label: 'Vitality Score' },
  { key: 'breakdown', label: 'Breakdown' },
  { key: 'levels', label: 'Levels' },
];

type LevelMetricKey = 'testosteroneLevel' | 'estradiolLevel';

const levelMetricTabs: { key: LevelMetricKey; label: string }[] = [
  { key: 'testosteroneLevel', label: 'Testosterone' },
  { key: 'estradiolLevel', label: 'Estradiol' },
];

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

const flattenDetailText = (value: string) => value.replace(/\n/g, ' ');

const vitalitySectionTitleMap: Record<string, string> = {
  'sexual-health': 'Sexual Score',
  'mental-vitality': 'Mental Score',
  'physical-vitality': 'Physical Score',
};

const buildVitalityDetailSections = (log: HormoneLog): VitalityDetailSection[] => {
  const scores = buildEnergyScoresFromLog(log);

  return vitalityCategories
    .map((category) => {
      const rows = category.metricOrder.reduce<VitalityDetailRow[]>((acc, metricKey) => {
        const value = scores[metricKey];
        if (typeof value !== 'number') return acc;

        const descriptor = findMetricDescriptor(metricKey);
        const choice =
          value === 0
            ? descriptor.low.anchor
            : value === 10
              ? descriptor.high.anchor
              : descriptor.selectedDescriptors?.[value] ?? `${value} / 10`;

        acc.push({
          key: metricKey,
          label: flattenDetailText(descriptor.label),
          score: value,
          descriptor: flattenDetailText(choice),
        });
        return acc;
      }, []);

      return {
        id: category.id,
        title: vitalitySectionTitleMap[category.id] ?? category.label,
        accentTint: category.accentTint,
        averageLabel: `Avg ${(
          rows.reduce((sum, row) => sum + row.score, 0) / rows.length
        ).toFixed(1)}/10`,
        rows,
      } satisfies VitalityDetailSection;
    })
    .filter((section) => section.rows.length > 0);
};

const getTrendMaxValue = (series: TrendSeries) => {
  if (series.unitLabel === '/10') return 10;
  if (series.unitLabel === '/100') return 100;
  const values = series.points
    .map((point) => point.value)
    .filter((value): value is number => typeof value === 'number');
  if (!values.length) {
    return series.key === 'testosteroneLevel' ? 1000 : 100;
  }
  const highestValue = Math.max(...values);
  return Math.max(10, Math.ceil(highestValue * 1.15));
};

const getFilledTrendPointCount = (series: TrendSeries) =>
  series.points.filter((point) => typeof point.value === 'number').length;

const getTrendLegendLabel = (series: TrendSeries, includeUnit = false) =>
  includeUnit ? `${series.label} (${series.unitLabel})` : series.label;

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
  if (log.logType === 'vitality') return 'Vitality check-in';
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

const deriveEnabledHormones = (
  logs: HormoneLog[],
  preferences: VitalityTrackingPreferences,
): HormoneReadingKey[] => {
  const keys: HormoneReadingKey[] = [];
  const hasTestosterone = logs.some(
    (log) => typeof log.testosteroneLevel === 'number',
  );
  const hasEstradiol = logs.some(
    (log) => typeof log.estradiolLevel === 'number',
  );

  if (preferences.includeTestosterone || hasTestosterone) {
    keys.push('testosterone');
  }
  if (hasEstradiol) {
    keys.push('estradiol');
  }
  return keys;
};

export default function TrackingOverview({
  onEditDoseLog,
  logs,
  onOpenFullDoseFlow,
  onOpenFullVitalityFlow,
  preferences,
}: TrackingOverviewProps) {
  const { width } = useWindowDimensions();
  const chartWidth = Math.max(Math.min(width - 76, 628), 244);
  const chartSideInset = 10;
  const [range, setRange] = useState<TrackingRangeKey>('week');
  const [calendarMonth, setCalendarMonth] = useState(() => dayjs().startOf('month'));
  const [trendView, setTrendView] = useState<TrendViewKey>('vitality');
  const [levelMetric, setLevelMetric] = useState<LevelMetricKey>('testosteroneLevel');
  const [levelMetricMenuOpen, setLevelMetricMenuOpen] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<SelectedActivityState | null>(
    null,
  );
  const [selectedDayLogs, setSelectedDayLogs] = useState<HormoneLog[] | null>(null);
  const [selectedVitalitySection, setSelectedVitalitySection] =
    useState<VitalityDetailSection | null>(null);

  const sortedLogs = useMemo(
    () =>
      [...logs].sort(
        (a, b) => new Date(b.dateTaken).getTime() - new Date(a.dateTaken).getTime(),
      ),
    [logs],
  );
  const chartSeries = useMemo(
    () => buildTrendSeries(sortedLogs, range, trendView),
    [range, sortedLogs, trendView],
  );
  const trendHasData = useMemo(
    () => getTrendEntryDayCount(chartSeries) > 0,
    [chartSeries],
  );
  const trendHasMultipleBuckets = useMemo(
    () => getTrendEntryDayCount(chartSeries) > 1,
    [chartSeries],
  );
  const weeklyCards = useMemo(
    () => buildWeeklyAverageCards(sortedLogs),
    [sortedLogs],
  );
  const enabledHormones = useMemo(
    () => deriveEnabledHormones(sortedLogs, preferences),
    [preferences, sortedLogs],
  );
  const hormoneRows = useMemo(
    () =>
      buildHormoneLevelRows(sortedLogs).filter((row) =>
        enabledHormones.includes(row.hormoneKey),
      ),
    [enabledHormones, sortedLogs],
  );
  const recentActivity = useMemo(
    () => buildRecentActivityItems(sortedLogs, 4),
    [sortedLogs],
  );
  const calendarCells = useMemo(
    () => buildCalendarMonthCells(sortedLogs, calendarMonth),
    [calendarMonth, sortedLogs],
  );
  const trendSummary = useMemo(
    () => getTrendSummaryLabel(sortedLogs, range, trendView),
    [range, sortedLogs, trendView],
  );
  const testosteroneSeries = useMemo(
    () => chartSeries.find((series) => series.key === 'testosteroneLevel') ?? null,
    [chartSeries],
  );
  const estradiolSeries = useMemo(
    () => chartSeries.find((series) => series.key === 'estradiolLevel') ?? null,
    [chartSeries],
  );
  const activeLevelSeries =
    levelMetric === 'testosteroneLevel' ? testosteroneSeries : estradiolSeries;
  const levelChartWidth = Math.max(chartWidth - 44, 210);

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
  const selectedVitalitySections =
    selectedActivityLog?.logType === 'vitality'
      ? buildVitalityDetailSections(selectedActivityLog)
      : [];
  const selectedActivityCanEditDose = selectedActivityLog
    ? selectedActivitySource !== 'hormone' && canEditDoseLog(selectedActivityLog)
    : false;

  useEffect(() => {
    setSelectedVitalitySection(null);
  }, [selectedActivity?.log.id, selectedActivity?.source]);

  return (
    <>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Tracking</Text>
        </View>

        <View style={styles.tabRow} {...({ role: 'tablist' } as any)}>
          {rangeTabs.map((tab) => {
            const selected = range === tab.key;
            return (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                key={tab.key}
                onPress={() => setRange(tab.key)}
                style={[styles.tabChip, selected && styles.tabChipSelected]}
              >
                <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <QuickCheckInRow
          onDosePress={onOpenFullDoseFlow}
          onVitalityPress={onOpenFullVitalityFlow}
        />

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Trends</Text>
          <View style={styles.trendViewRow}>
            {trendViewTabs.map((tab) => {
              const selected = trendView === tab.key;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={tab.key}
                  onPress={() => setTrendView(tab.key)}
                  style={[styles.trendViewChip, selected && styles.trendViewChipSelected]}
                  testID={`tracking-trend-view-${tab.key}`}
                >
                  <Text
                    style={[
                      styles.trendViewLabel,
                      selected && styles.trendViewLabelSelected,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {trendView === 'levels' ? (
            <View style={styles.levelMetricRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Select hormone (currently ${
                  levelMetric === 'testosteroneLevel' ? 'Testosterone' : 'Estradiol'
                })`}
                onPress={() => setLevelMetricMenuOpen(true)}
                style={styles.levelMetricDropdown}
                testID="tracking-level-metric-dropdown"
              >
                <Text style={styles.levelMetricDropdownLabel}>
                  {levelMetric === 'testosteroneLevel' ? 'Testosterone' : 'Estradiol'}
                </Text>
                <ChevronDown color="#2E5530" size={14} />
              </Pressable>
            </View>
          ) : null}
          {trendView === 'vitality' ? (
            <>
              <LineChart
                key={`tracking-line-chart-vitality-${range}`}
                testID="tracking-line-chart-vitality"
                areaChart={false}
                data={chartSeries[0]?.points.map((point) => ({
                  value: point.value,
                  label: point.label,
                })) ?? []}
                color={chartSeries[0]?.color ?? '#447744'}
                thickness={3}
                hideDataPoints={false}
                dataPointsColor={chartSeries[0]?.color ?? '#447744'}
                dataPointsRadius={4}
                curved
                disableScroll
                height={200}
                hideRules
                initialSpacing={chartSideInset}
                maxValue={100}
                mostNegativeValue={0}
                noOfSections={5}
                endSpacing={chartSideInset}
                spacing={Math.max(20, chartWidth / Math.max(chartSeries[0]?.points.length ?? 1, 1))}
                width={chartWidth}
                xAxisThickness={0}
                yAxisTextStyle={styles.axisLabel}
                yAxisThickness={0}
                {...({ 'aria-label': trendSummary } as any)}
              />
              {chartSeries[0] ? (
                <View style={styles.trendLegendRow}>
                  <View style={styles.trendLegendItem}>
                    <View
                      style={[
                        styles.trendLegendSwatch,
                        { backgroundColor: chartSeries[0].color },
                      ]}
                    />
                    <Text style={styles.trendLegendLabel}>{chartSeries[0].label}</Text>
                  </View>
                </View>
              ) : null}
              {!trendHasData ? (
                <Text style={styles.inlineNote}>
                  No vitality score entries yet for this range.
                </Text>
              ) : !trendHasMultipleBuckets ? (
                <Text style={styles.inlineNote}>
                  Your latest vitality check-in is saved. Add another entry to start seeing a clearer total score trend.
                </Text>
              ) : null}
            </>
          ) : trendView === 'breakdown' ? (
            <>
              <LineChart
                key={`tracking-line-chart-breakdown-${range}`}
                testID="tracking-line-chart-breakdown"
                areaChart={false}
                dataSet={chartSeries.map((series) => ({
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
                spacing={Math.max(20, chartWidth / Math.max(chartSeries[0]?.points.length ?? 1, 1))}
                width={chartWidth}
                xAxisThickness={0}
                yAxisTextStyle={styles.axisLabel}
                yAxisThickness={0}
                {...({ 'aria-label': trendSummary } as any)}
              />
              {chartSeries.length ? (
                <View style={styles.trendLegendRow}>
                  {chartSeries.map((series) => (
                    <View key={series.key} style={styles.trendLegendItem}>
                      <View
                        style={[
                          styles.trendLegendSwatch,
                          { backgroundColor: series.color },
                        ]}
                      />
                      <Text style={styles.trendLegendLabel}>{series.label}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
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
              {activeLevelSeries && getFilledTrendPointCount(activeLevelSeries) > 0 ? (
                <View style={styles.levelChartShell}>
                  <LineChart
                    key={`tracking-line-chart-levels-${range}-${levelMetric}`}
                    testID="tracking-line-chart-levels"
                    areaChart={false}
                    data={activeLevelSeries.points.map((point) => ({
                      value: point.value,
                      label: point.label,
                    }))}
                    color={activeLevelSeries.color}
                    thickness={3}
                    hideDataPoints={false}
                    dataPointsColor={activeLevelSeries.color}
                    dataPointsRadius={4}
                    curved
                    disableScroll
                    height={180}
                    hideRules
                    initialSpacing={chartSideInset}
                    maxValue={getTrendMaxValue(activeLevelSeries)}
                    mostNegativeValue={0}
                    noOfSections={5}
                    endSpacing={chartSideInset}
                    spacing={Math.max(
                      20,
                      levelChartWidth /
                        Math.max(activeLevelSeries.points.length, 1),
                    )}
                    width={levelChartWidth}
                    xAxisThickness={0}
                    yAxisLabelWidth={36}
                    yAxisTextStyle={styles.axisLabel}
                    yAxisThickness={0}
                    {...({ 'aria-label': trendSummary } as any)}
                  />
                  <View style={styles.trendLegendRow}>
                    <View style={styles.trendLegendItem}>
                      <View
                        style={[
                          styles.trendLegendSwatch,
                          { backgroundColor: activeLevelSeries.color },
                        ]}
                      />
                      <Text style={styles.trendLegendLabel}>
                        {getTrendLegendLabel(activeLevelSeries, true)}
                      </Text>
                    </View>
                  </View>
                </View>
              ) : (
                <Text style={styles.inlineNote}>
                  No {levelMetric === 'testosteroneLevel' ? 'testosterone' : 'estradiol'} readings yet for this range.
                </Text>
              )}
            </>
          )}
        </View>

        <WeeklyAveragesRow cards={weeklyCards} />

        {hormoneRows.length ? (
          <HormoneLevelsSection
            onRowPress={(row) => {
              const targetLog = sortedLogs.find((log) => log.id === row.id) ?? null;
              setSelectedActivity(
                targetLog
                  ? {
                      log: targetLog,
                      source: 'hormone',
                    }
                  : null,
              );
            }}
            rows={hormoneRows}
          />
        ) : null}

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
                <ChevronLeft color={brandPalette.text} size={18} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setCalendarMonth((current) => current.add(1, 'month'))}
                style={styles.iconButton}
              >
                <ChevronRight color={brandPalette.text} size={18} />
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
              <Text style={styles.calendarLegendLabel}>Vitality log</Text>
            </View>
          </View>
        </View>
      </View>

      <Modal
        animationType="fade"
        onRequestClose={() => setLevelMetricMenuOpen(false)}
        transparent
        visible={levelMetricMenuOpen}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setLevelMetricMenuOpen(false)}
          />
          <View style={styles.dropdownMenuCard}>
            {levelMetricTabs.map((tab) => {
              const selected = levelMetric === tab.key;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  key={tab.key}
                  onPress={() => {
                    setLevelMetric(tab.key);
                    setLevelMetricMenuOpen(false);
                  }}
                  style={[
                    styles.dropdownMenuItem,
                    selected && styles.dropdownMenuItemSelected,
                  ]}
                  testID={`tracking-level-metric-${tab.key}`}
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
                      <X color={brandPalette.text} size={16} strokeWidth={2.4} />
                    </Pressable>
                  </View>
                  {selectedActivityLog.logType !== 'vitality' ? (
                    <View style={styles.detailSummaryCard}>
                      <Text style={styles.detailSummaryEyebrow}>Summary</Text>
                      <Text style={styles.detailBody}>{selectedActivitySummary}</Text>
                    </View>
                  ) : null}
                  {selectedActivityLog.logType === 'vitality' ? (
                    <View style={styles.detailRingsCard}>
                      <VitalityRingSummary
                        caption={selectedVitalityBand?.label ?? 'Category recap'}
                        categories={selectedVitalityCategories}
                        score={selectedVitalityScore}
                        size={188}
                        testID="activity-detail-vitality-rings"
                      />
                    </View>
                  ) : null}
                  {selectedActivityMetrics.length ? (
                    <View style={styles.detailMetricGrid}>
                      {selectedActivityMetrics.map((metric) => (
                        <View key={metric.label} style={styles.detailMetricCard}>
                          <Text style={styles.detailMetricLabel}>{metric.label}</Text>
                          <Text style={styles.detailMetricValue}>{metric.value}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {selectedActivityLog.logType === 'vitality' &&
                  selectedVitalitySections.length ? (
                    <View style={styles.detailAccordionCard}>
                      <View style={styles.detailAccordionSections}>
                        {selectedVitalitySections.map((section) => {
                          return (
                            <View
                              key={section.id}
                              style={[
                                styles.detailSectionAccordion,
                                { backgroundColor: section.accentTint },
                              ]}
                            >
                              <Pressable
                                accessibilityRole="button"
                                onPress={() => setSelectedVitalitySection(section)}
                                style={styles.detailAccordionToggle}
                                testID={`activity-detail-vitality-section-${section.id}`}
                              >
                                <View style={styles.detailAccordionCopy}>
                                  <Text style={styles.detailAccordionTitle}>
                                    {section.title}
                                  </Text>
                                  <Text style={styles.detailAccordionMeta}>
                                    {section.averageLabel} · {section.rows.length} metrics
                                  </Text>
                                </View>
                                <Text style={styles.detailAccordionAction}>
                                  Show
                                </Text>
                              </Pressable>
                            </View>
                          );
                        })}
                      </View>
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
        onRequestClose={() => setSelectedVitalitySection(null)}
        transparent
        visible={Boolean(selectedVitalitySection)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFillObject}
            onPress={() => setSelectedVitalitySection(null)}
          />
          <View style={[styles.modalCard, styles.vitalitySectionModalCard]}>
            {selectedVitalitySection ? (
              <>
                <View style={styles.modalHeaderRow}>
                  <View style={styles.modalHeaderCopy}>
                    <Text style={styles.modalTitle}>{selectedVitalitySection.title}</Text>
                    <Text style={styles.modalSubtitle}>
                      {selectedVitalitySection.averageLabel} ·{' '}
                      {selectedVitalitySection.rows.length} metrics
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel="Close"
                    accessibilityRole="button"
                    onPress={() => setSelectedVitalitySection(null)}
                    style={styles.modalHeaderCloseButton}
                  >
                    <X color={brandPalette.text} size={16} strokeWidth={2.4} />
                  </Pressable>
                </View>
                <View
                  style={[
                    styles.vitalitySectionModalAccent,
                    { backgroundColor: selectedVitalitySection.accentTint },
                  ]}
                >
                  <ScrollView
                    contentContainerStyle={styles.vitalitySectionModalBody}
                    showsVerticalScrollIndicator={false}
                  >
                    {selectedVitalitySection.rows.map((item) => (
                      <View
                        key={item.key}
                        style={styles.detailAccordionRow}
                        testID={`activity-detail-vitality-row-${item.key}`}
                      >
                        <View style={styles.detailAccordionRowCopy}>
                          <Text style={styles.detailAccordionRowTitle}>{item.label}</Text>
                          <Text style={styles.detailAccordionRowDescriptor}>
                            {item.descriptor}
                          </Text>
                        </View>
                        <View style={styles.detailAccordionScorePill}>
                          <Text style={styles.detailAccordionScoreLabel}>
                            {item.score}/10
                          </Text>
                        </View>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              </>
            ) : null}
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

const styles = StyleSheet.create({
  screen: {
    gap: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  screenTitle: {
    color: brandPalette.text,
    fontSize: 28,
    fontWeight: '900',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: brandPalette.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: brandPalette.surface,
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tabChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  tabChipSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  tabLabel: {
    color: brandPalette.textMuted,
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
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    padding: 16,
    gap: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    color: brandPalette.text,
    fontSize: 19,
    fontWeight: '800',
  },
  placeholderCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: '#F2EEE3',
    padding: 16,
    gap: 6,
  },
  placeholderTitle: {
    color: brandPalette.text,
    fontSize: 16,
    fontWeight: '800',
  },
  placeholderBody: {
    color: brandPalette.textMuted,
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
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trendViewChipSelected: {
    borderColor: '#D5E4C0',
    backgroundColor: '#EEF3E6',
  },
  trendViewLabel: {
    color: brandPalette.textMuted,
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
    backgroundColor: brandPalette.surface,
    borderWidth: 1,
    borderColor: brandPalette.border,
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
    color: brandPalette.text,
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
    color: brandPalette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  inlineNote: {
    color: brandPalette.textMuted,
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
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  activityCopy: {
    flex: 1,
    gap: 4,
  },
  activityTitle: {
    color: brandPalette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  activityMeta: {
    color: brandPalette.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  activityIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F2EEE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineLinkButton: {
    paddingVertical: 4,
  },
  inlineLinkLabel: {
    color: brandPalette.accent,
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
    backgroundColor: '#F2EEE3',
    paddingHorizontal: 4,
    paddingVertical: 8,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayLabel: {
    color: brandPalette.textMuted,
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
    backgroundColor: brandPalette.surface,
    borderWidth: 1,
    borderColor: brandPalette.border,
  },
  calendarCellOutside: {
    opacity: 0.45,
  },
  calendarCellLogged: {
    backgroundColor: '#EEF3E6',
    borderColor: '#C7D8AF',
  },
  calendarCellToday: {
    borderColor: brandPalette.accent,
  },
  calendarCellContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  calendarCellLabel: {
    color: brandPalette.textMuted,
    fontSize: 13,
    fontWeight: '700',
    includeFontPadding: false,
    lineHeight: 15,
  },
  calendarCellLabelOutside: {
    color: '#C9C2B1',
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
    color: brandPalette.textMuted,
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
    backgroundColor: brandPalette.surface,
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
    color: brandPalette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: brandPalette.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  modalHeaderCloseButton: {
    width: 36,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: '#F2EEE3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailBody: {
    color: brandPalette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  detailSummaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: '#F2EEE3',
    padding: 14,
    gap: 6,
  },
  detailRingsCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 12,
    paddingVertical: 14,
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
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  detailMetricLabel: {
    color: brandPalette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  detailMetricValue: {
    color: brandPalette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  detailNoteCard: {
    borderRadius: 16,
    backgroundColor: '#F2EEE3',
    padding: 14,
    gap: 6,
  },
  detailNoteLabel: {
    color: brandPalette.textMuted,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  detailMeta: {
    color: brandPalette.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  detailAccordionCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
    overflow: 'hidden',
  },
  detailAccordionHeader: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 2,
  },
  detailAccordionSections: {
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  detailSectionAccordion: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  detailAccordionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  detailAccordionCopy: {
    flex: 1,
    gap: 2,
  },
  detailAccordionTitle: {
    color: brandPalette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  detailAccordionMeta: {
    color: brandPalette.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  detailAccordionAction: {
    color: brandPalette.accent,
    fontSize: 13,
    fontWeight: '800',
  },
  detailAccordionBody: {
    borderTopWidth: 1,
    borderTopColor: brandPalette.border,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  detailAccordionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  detailAccordionRowCopy: {
    flex: 1,
    gap: 4,
  },
  detailAccordionRowTitle: {
    color: brandPalette.text,
    fontSize: 13,
    fontWeight: '800',
  },
  detailAccordionRowDescriptor: {
    color: brandPalette.textMuted,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  detailAccordionScorePill: {
    minWidth: 54,
    borderRadius: 999,
    backgroundColor: '#EEF3E6',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  detailAccordionScoreLabel: {
    color: '#2E5530',
    fontSize: 12,
    fontWeight: '800',
  },
  vitalitySectionModalCard: {
    maxWidth: 400,
    gap: 14,
  },
  vitalitySectionModalAccent: {
    borderRadius: 18,
    padding: 12,
  },
  vitalitySectionModalBody: {
    gap: 10,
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
    backgroundColor: brandPalette.accent,
  },
  modalActionSecondary: {
    borderWidth: 1,
    borderColor: brandPalette.border,
    backgroundColor: brandPalette.surface,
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
